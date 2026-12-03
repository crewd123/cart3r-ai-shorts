import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import {
  validateTopic, makeFallbackScript, toSrt, isAllowedVideoUrl, safeFilename
} from "./lib/helpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || "./media");
const jobs = new Map();

await fsp.mkdir(MEDIA_DIR, { recursive: true });

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/media", express.static(MEDIA_DIR, { maxAge: "1h", dotfiles: "deny" }));
app.use(express.static(path.join(__dirname, "public")));

function requireReplicate(res) {
  if (!process.env.REPLICATE_API_TOKEN) {
    res.status(503).json({ error: "Add REPLICATE_API_TOKEN to your .env file, then restart the server." });
    return false;
  }
  return true;
}

async function openAiChat(messages) {
  if (!process.env.OPENAI_API_KEY) return null;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_TEXT_MODEL || "gpt-4o-mini",
      temperature: 0.8,
      response_format: { type: "json_object" },
      messages
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Script generation failed.");
  return JSON.parse(data.choices?.[0]?.message?.content || "{}");
}

app.get("/api/config", (_req, res) => {
  res.json({
    videoConfigured: Boolean(process.env.REPLICATE_API_TOKEN),
    scriptAiConfigured: Boolean(process.env.OPENAI_API_KEY),
    voiceConfigured: Boolean(process.env.OPENAI_API_KEY),
    videoModel: process.env.REPLICATE_MODEL || "minimax/video-01"
  });
});

app.post("/api/script", async (req, res) => {
  const topicError = validateTopic(req.body?.topic);
  if (topicError) return res.status(400).json({ error: topicError });

  try {
    const fallback = makeFallbackScript(req.body.topic);
    const ai = await openAiChat([
      {
        role: "system",
        content: "You write original, engaging, advertiser-friendly faceless YouTube Shorts scripts. Return JSON only with keys title, hook, narration, scenes (array of 4 concise visual prompts), hashtags (array). Narration should be 65-100 words, conversational, accurate, no unsupported claims, no copyrighted characters or quoted lyrics. Avoid asking viewers to do dangerous things."
      },
      {
        role: "user",
        content: `Create a short about: ${req.body.topic}. Make the first sentence a strong hook.`
      }
    ]);
    const script = ai ? {
      title: String(ai.title || fallback.title).slice(0, 100),
      hook: String(ai.hook || fallback.hook).slice(0, 220),
      narration: String(ai.narration || fallback.narration).slice(0, 1800),
      scenes: Array.isArray(ai.scenes) ? ai.scenes.slice(0, 5).map(String) : fallback.scenes,
      hashtags: Array.isArray(ai.hashtags) ? ai.hashtags.slice(0, 8).map(String) : fallback.hashtags
    } : fallback;
    res.json({ script, mode: ai ? "ai" : "template" });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not generate script." });
  }
});

app.post("/api/video", async (req, res) => {
  if (!requireReplicate(res)) return;
  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  if (prompt.length < 10 || prompt.length > 1800) {
    return res.status(400).json({ error: "Video prompt must be between 10 and 1,800 characters." });
  }

  try {
    const model = process.env.REPLICATE_MODEL || "minimax/video-01";
    const response = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        Prefer: "wait=1"
      },
      body: JSON.stringify({
        input: {
          prompt: `${prompt}. Vertical 9:16 composition for a faceless social video, visually clear subject, cinematic movement, no captions, no subtitles, no watermark, no logos.`
        }
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.detail || data.title || "Replicate rejected the request." });
    jobs.set(data.id, { id: data.id, status: data.status, output: data.output || null, error: data.error || null });
    res.status(202).json({ id: data.id, status: data.status, output: data.output || null });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not start video generation." });
  }
});

app.get("/api/video/:id", async (req, res) => {
  if (!requireReplicate(res)) return;
  if (!/^[a-zA-Z0-9_-]{5,100}$/.test(req.params.id)) return res.status(400).json({ error: "Invalid job ID." });

  try {
    const response = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(req.params.id)}`, {
      headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` }
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.detail || "Could not check video status." });
    jobs.set(data.id, { id: data.id, status: data.status, output: data.output || null, error: data.error || null });
    res.json({ id: data.id, status: data.status, output: data.output || null, error: data.error || null });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not check video status." });
  }
});

app.post("/api/voice", async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: "Add OPENAI_API_KEY to .env to create AI narration. You can still generate and download the silent video." });
  }
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (text.length < 10 || text.length > 4000) return res.status(400).json({ error: "Narration must be between 10 and 4,000 characters." });

  try {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL || "tts-1",
        voice: process.env.OPENAI_TTS_VOICE || "alloy",
        input: text,
        response_format: "mp3"
      })
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return res.status(response.status).json({ error: err.error?.message || "Narration generation failed." });
    }
    const id = randomUUID();
    const filename = `${id}.mp3`;
    await fsp.writeFile(path.join(MEDIA_DIR, filename), Buffer.from(await response.arrayBuffer()));
    const srtName = `${id}.srt`;
    await fsp.writeFile(path.join(MEDIA_DIR, srtName), toSrt(text), "utf8");
    res.json({ audioUrl: `/media/${filename}`, captionsUrl: `/media/${srtName}` });
  } catch (error) {
    res.status(502).json({ error: error.message || "Could not generate narration." });
  }
});

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", chunk => { stderr += chunk.toString(); });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error(stderr.slice(-1800) || `FFmpeg exited with code ${code}`)));
  });
}

app.post("/api/assemble", async (req, res) => {
  const { videoUrl, audioUrl, title } = req.body || {};
  if (!isAllowedVideoUrl(videoUrl)) return res.status(400).json({ error: "Video URL must be an HTTPS Replicate delivery URL." });
  if (typeof audioUrl !== "string" || !/^\/media\/[a-f0-9-]+\.mp3$/i.test(audioUrl)) {
    return res.status(400).json({ error: "Choose narration generated by this app first." });
  }

  const audioPath = path.join(MEDIA_DIR, path.basename(audioUrl));
  if (!fs.existsSync(audioPath)) return res.status(404).json({ error: "Narration file was not found. Generate it again." });

  const id = randomUUID();
  const safeTitle = safeFilename(title || "cart3r-short");
  const inputPath = path.join(os.tmpdir(), `${id}-input.mp4`);
  const outputName = `${safeTitle}-${id.slice(0, 8)}.mp4`;
  const outputPath = path.join(MEDIA_DIR, outputName);

  try {
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) throw new Error("Could not download the generated video from Replicate.");
    const bytes = Buffer.from(await videoResponse.arrayBuffer());
    if (bytes.length > 250 * 1024 * 1024) throw new Error("Generated video is larger than the 250 MB processing limit.");
    await fsp.writeFile(inputPath, bytes);

    await runFfmpeg([
      "-y", "-stream_loop", "-1", "-i", inputPath, "-i", audioPath,
      "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
      "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
      outputPath
    ]);
    res.json({ videoUrl: `/media/${outputName}` });
  } catch (error) {
    res.status(500).json({ error: `Could not assemble MP4: ${error.message}` });
  } finally {
    await fsp.rm(inputPath, { force: true }).catch(() => {});
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "CART3R AI SHORTS" }));

app.listen(PORT, () => {
  console.log(`CART3R AI SHORTS running at http://localhost:${PORT}`);
});

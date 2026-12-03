"use strict";
require("dotenv").config();

const express = require("express");
const path = require("path");
const {
  validateTopic,
  makeFallbackScript,
  isAllowedVideoUrl,
  safeFilename
} = require("./lib/helpers");

const app = express();
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use(express.static(publicDir, { extensions: ["html"] }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "CART3R AI SHORTS",
    replicateConfigured: Boolean(process.env.REPLICATE_API_TOKEN)
  });
});

app.post("/api/script", (req, res) => {
  const topic = req.body && req.body.topic;
  const error = validateTopic(topic);
  if (error) return res.status(400).json({ error });
  return res.json({ script: makeFallbackScript(topic) });
});

// Starts a Replicate prediction. The selected model's input schema may vary.
// This route intentionally returns the provider response instead of pretending
// that every Replicate model accepts the same fields.
app.post("/api/video", async (req, res) => {
  const topic = req.body && req.body.topic;
  const error = validateTopic(topic);
  if (error) return res.status(400).json({ error });
  if (!process.env.REPLICATE_API_TOKEN) {
    return res.status(503).json({
      error: "Video generation is not configured yet. Add REPLICATE_API_TOKEN in Render Environment."
    });
  }

  const model = process.env.REPLICATE_MODEL || "minimax/video-01";
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(model)) {
    return res.status(500).json({ error: "REPLICATE_MODEL must use the format owner/model." });
  }

  try {
    const response = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        "Prefer": "wait=1"
      },
      body: JSON.stringify({
        input: {
          prompt: `Create a vertical 9:16 short-form video about: ${topic}. Visually engaging, cinematic, no text or logos.`
        }
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.detail || data.title || "Replicate could not start the video. Check the model and its input requirements.",
        provider: data
      });
    }

    const outputUrl = typeof data.output === "string"
      ? data.output
      : Array.isArray(data.output) ? data.output.find((item) => typeof item === "string") : null;

    return res.json({
      id: data.id,
      status: data.status,
      output: outputUrl && isAllowedVideoUrl(outputUrl) ? outputUrl : null,
      urls: data.urls || null,
      message: outputUrl ? "Video generation returned an output." : "Prediction started. Check its status URL for completion."
    });
  } catch (err) {
    return res.status(502).json({ error: "Could not reach Replicate.", detail: err.message });
  }
});

app.get("/api/predictions/:id", async (req, res) => {
  if (!process.env.REPLICATE_API_TOKEN) {
    return res.status(503).json({ error: "REPLICATE_API_TOKEN is not configured." });
  }
  const id = String(req.params.id || "");
  if (!/^[a-zA-Z0-9_-]{5,100}$/.test(id)) {
    return res.status(400).json({ error: "Invalid prediction ID." });
  }
  try {
    const response = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(id)}`, {
      headers: { "Authorization": `Bearer ${process.env.REPLICATE_API_TOKEN}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json({ error: data.detail || "Could not retrieve prediction." });
    const outputUrl = typeof data.output === "string"
      ? data.output
      : Array.isArray(data.output) ? data.output.find((item) => typeof item === "string") : null;
    res.json({
      id: data.id,
      status: data.status,
      output: outputUrl && isAllowedVideoUrl(outputUrl) ? outputUrl : null,
      error: data.error || null
    });
  } catch (err) {
    res.status(502).json({ error: "Could not reach Replicate.", detail: err.message });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`CART3R AI SHORTS listening on ${PORT}`);
});

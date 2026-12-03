const $ = (id) => document.getElementById(id);
const state = { script: null, videoUrl: null, audioUrl: null, captionsUrl: null, predictionId: null, busy: false };

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
function showError(message) {
  $("error-box").textContent = message;
  $("error-box").classList.remove("hidden");
}
function clearError() { $("error-box").classList.add("hidden"); $("error-box").textContent = ""; }
function setBusy(value) {
  state.busy = value;
  $("script-btn").disabled = value;
  $("video-btn").disabled = value || !state.script;
  $("voice-btn").disabled = value || !state.script;
}
function progress(label, percent, detail = "") {
  $("progress-wrap").classList.remove("hidden");
  $("progress-label").textContent = label;
  $("progress-percent").textContent = `${percent}%`;
  $("progress-bar").style.width = `${percent}%`;
  $("progress-detail").textContent = detail;
}
function enableDownload(id, url, filename) {
  const link = $(id);
  link.href = url;
  link.download = filename;
  link.classList.remove("disabled-link");
  link.removeAttribute("aria-disabled");
}
function renderScript(script) {
  state.script = script;
  $("script-empty").classList.add("hidden");
  $("script-editor").classList.remove("hidden");
  $("video-title").value = script.title || "";
  $("narration").value = script.narration || "";
  $("scene-list").innerHTML = "";
  (script.scenes || []).forEach((scene, i) => {
    const item = document.createElement("div");
    item.className = "scene-item";
    const num = document.createElement("b");
    num.textContent = String(i + 1).padStart(2, "0");
    const text = document.createElement("span");
    text.textContent = scene;
    item.append(num, text);
    $("scene-list").append(item);
  });
  $("video-btn").disabled = false;
  $("voice-btn").disabled = false;
}
function currentNarration() { return $("narration").value.trim(); }
function updateAssembleButton() { $("assemble-btn").disabled = !(state.videoUrl && state.audioUrl); }
function currentVideoPrompt() {
  const scenes = state.script?.scenes || [];
  return `${$("video-title").value}. Create a single coherent faceless cinematic sequence about ${$("topic").value.trim()}. Visual direction: ${scenes.join("; ")}. No visible speaking person, no text, no captions, no logos.`;
}
function downloadText(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

$("topic").addEventListener("input", () => $("topic-count").textContent = `${$("topic").value.length} / 240`);
document.querySelectorAll(".idea").forEach(button => button.addEventListener("click", () => {
  $("topic").value = button.dataset.topic;
  $("topic").dispatchEvent(new Event("input"));
}));

$("script-btn").addEventListener("click", async () => {
  clearError();
  const topic = $("topic").value.trim();
  if (topic.length < 3) return showError("Enter a topic with at least 3 characters.");
  setBusy(true);
  try {
    progress("Writing your script…", 15, "Creating a hook, narration and scene prompts.");
    const data = await api("/api/script", { method: "POST", body: JSON.stringify({ topic }) });
    renderScript(data.script);
    $("script-hint").textContent = data.mode === "ai"
      ? "AI-written script generated. Edit the narration or scene prompts before creating your video."
      : "Template script generated. Add an OpenAI API key in .env for AI-written scripts and narration.";
    progress("Script ready", 100, "Review and edit the script below.");
  } catch (error) { showError(error.message); }
  finally { setBusy(false); }
});

$("copy-script").addEventListener("click", async () => {
  const text = `${$("video-title").value}\n\n${currentNarration()}`;
  try { await navigator.clipboard.writeText(text); $("copy-script").textContent = "Copied!"; }
  catch { downloadText("short-script.txt", text); }
});
$("caption-download").addEventListener("click", () => {
  if (!currentNarration()) return;
  downloadText("captions.srt", awaitableSrt(currentNarration()), "text/plain");
});
function awaitableSrt(text) {
  const lines = text.match(/[^.!?]+[.!?]?/g)?.map(s => s.trim()).filter(Boolean) ?? [text];
  const fmt = (n) => {
    const whole = Math.floor(n), ms = Math.round((n % 1) * 1000);
    return `00:${String(Math.floor(whole / 60)).padStart(2,"0")}:${String(whole % 60).padStart(2,"0")},${String(ms).padStart(3,"0")}`;
  };
  return lines.map((line, i) => `${i+1}\n${fmt(i*3.5)} --> ${fmt((i+1)*3.5)}\n${line}`).join("\n\n");
}

$("voice-btn").addEventListener("click", async () => {
  clearError();
  if (currentNarration().length < 10) return showError("Write at least 10 characters of narration.");
  setBusy(true);
  try {
    progress("Creating voiceover…", 30, "Generating AI narration and subtitle file.");
    const data = await api("/api/voice", { method: "POST", body: JSON.stringify({ text: currentNarration() }) });
    state.audioUrl = data.audioUrl;
    state.captionsUrl = data.captionsUrl;
    $("assemble-btn").disabled = !(state.videoUrl && state.audioUrl);
    updateAssembleButton();
    enableDownload("download-audio", data.audioUrl, "cart3r-voiceover.mp3");
    enableDownload("download-srt", data.captionsUrl, "cart3r-captions.srt");
    progress("Voiceover ready", 100, "MP3 and SRT files are ready to download.");
  } catch (error) { showError(error.message); }
  finally { setBusy(false); }
});

$("video-btn").addEventListener("click", async () => {
  clearError();
  if (!state.script) return showError("Generate a script first.");
  setBusy(true);
  $("video-btn").textContent = "Generating…";
  try {
    progress("Starting video generation…", 8, "Sending your scene prompt to the video model.");
    const started = await api("/api/video", { method: "POST", body: JSON.stringify({ prompt: currentVideoPrompt() }) });
    state.predictionId = started.id;
    let result = started;
    let attempt = 0;
    while (!["succeeded", "failed", "canceled"].includes(result.status) && attempt < 90) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      result = await api(`/api/video/${encodeURIComponent(state.predictionId)}`);
      attempt++;
      progress("Generating your AI scene…", Math.min(90, 10 + attempt), `Video model status: ${result.status}. This may take a few minutes.`);
    }
    if (result.status !== "succeeded") throw new Error(result.error || `Video generation ended with status: ${result.status}`);
    const output = Array.isArray(result.output) ? result.output[0] : result.output;
    if (typeof output !== "string") throw new Error("The video model did not return a downloadable video URL.");
    state.videoUrl = output;
    updateAssembleButton();
    showVideo(output);
    enableDownload("download-video", output, "cart3r-ai-scene.mp4");
    progress("AI scene ready", 100, "Download the silent scene or combine it with your voiceover.");
  } catch (error) { showError(error.message); }
  finally { setBusy(false); $("video-btn").textContent = "Generate AI video →"; }
});

function showVideo(url) {
  const video = document.createElement("video");
  video.src = url;
  video.controls = true;
  video.playsInline = true;
  video.preload = "metadata";
  $("preview-wrap").replaceChildren(video);
}

$("assemble-btn").addEventListener("click", async () => {
  clearError();
  if (!state.videoUrl || !state.audioUrl) return showError("Generate both the AI video and voiceover first.");
  $("assemble-btn").disabled = true;
  try {
    progress("Combining video and narration…", 60, "Formatting the result as a vertical MP4.");
    const data = await api("/api/assemble", {
      method: "POST",
      body: JSON.stringify({ videoUrl: state.videoUrl, audioUrl: state.audioUrl, title: $("video-title").value })
    });
    const fullUrl = data.videoUrl;
    showVideo(fullUrl);
    enableDownload("download-video", fullUrl, "cart3r-youtube-short.mp4");
    progress("Your Short is ready", 100, "Download the MP4, review it, then upload it to YouTube yourself.");
  } catch (error) { showError(error.message); }
  finally { $("assemble-btn").disabled = false; }
});

async function init() {
  updateAssembleButton();
  try {
    const config = await api("/api/config");
    $("connection-status").textContent = config.videoConfigured ? `Video API ready · ${config.videoModel}` : "Add Replicate API key";
    if (!config.voiceConfigured) {
      $("voice-btn").title = "Add OPENAI_API_KEY in .env to enable voiceover.";
    }
  } catch {
    $("connection-status").textContent = "Server not connected";
  }
}
init();


// PWA support: install prompt where supported; iPhone users install from Safari's Share menu.
let deferredInstallPrompt = null;
const installButton = document.getElementById("install-btn");

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installButton) installButton.hidden = false;
});

if (installButton) {
  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      alert('On iPhone: open this site in Safari, tap Share, then "Add to Home Screen".');
      return;
    }
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.hidden = true;
  });
}

window.addEventListener("appinstalled", () => {
  if (installButton) installButton.hidden = true;
});

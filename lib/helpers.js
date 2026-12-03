
export function validateTopic(topic) {
  if (typeof topic !== "string" || !topic.trim()) {
    return "Please enter a video topic.";
  }

  if (topic.trim().length < 3) {
    return "Topic must be at least 3 characters.";
  }

  if (topic.trim().length > 300) {
    return "Topic must be 300 characters or fewer.";
  }

  return null;
}

export function makeFallbackScript(topic) {
  const cleanTopic = String(topic).trim();

  return {
    title: cleanTopic.slice(0, 90),
    hook: `Here's something interesting about ${cleanTopic}.`,
    narration:
      `Did you know there's more to ${cleanTopic} than most people realize? ` +
      `Let's break down some fascinating details and explain why they matter. ` +
      `The more you look into this subject, the more interesting it becomes. ` +
      `Follow along for more surprising facts and discoveries.`,
    scenes: [
      `Cinematic opening shot introducing ${cleanTopic}`,
      `Detailed visual exploration of ${cleanTopic}`,
      `Interesting close-up related to ${cleanTopic}`,
      `Cinematic ending scene about ${cleanTopic}`
    ],
    hashtags: ["#shorts", "#facts", "#viral"]
  };
}

export function toSrt(text) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const duration = 0.4;

  return words.map((word, index) => {
    const start = index * duration;
    const end = start + duration;

    function timestamp(seconds) {
      const ms = Math.round(seconds * 1000);
      const hours = Math.floor(ms / 3600000);
      const minutes = Math.floor((ms % 3600000) / 60000);
      const secs = Math.floor((ms % 60000) / 1000);
      const millis = ms % 1000;

      return [
        String(hours).padStart(2, "0"),
        String(minutes).padStart(2, "0"),
        String(secs).padStart(2, "0")
      ].join(":") + "," + String(millis).padStart(3, "0");
    }

    return `${index + 1}\n${timestamp(start)} --> ${timestamp(end)}\n${word}\n`;
  }).join("\n");
}

export function isAllowedVideoUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      (url.hostname === "replicate.delivery" ||
       url.hostname.endsWith(".replicate.delivery"))
    );
  } catch {
    return false;
  }
}

export function safeFilename(value) {
  return String(value || "cart3r-short")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "cart3r-short";
}

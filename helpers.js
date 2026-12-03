export function validateTopic(topic) {
  if (typeof topic !== "string") return "Enter a topic.";
  const clean = topic.trim();
  if (clean.length < 3) return "Topic must be at least 3 characters.";
  if (clean.length > 240) return "Topic must be 240 characters or fewer.";
  return null;
}

export function makeFallbackScript(topic) {
  const subject = topic.trim().replace(/[.!?]+$/, "");
  return {
    title: `${subject}: the surprising truth`,
    hook: `Most people don't know this about ${subject}.`,
    narration: [
      `Most people don't know this about ${subject}.`,
      `Here's the part that makes it so interesting.`,
      `When you look closer, the details tell a completely different story.`,
      `And that's why this is worth remembering.`,
      `Follow for more quick facts and stories.`
    ].join(" "),
    scenes: [
      `Cinematic establishing shot representing ${subject}, no text, no logos`,
      `Detailed close-up visual metaphor for ${subject}, cinematic lighting`,
      `A dramatic sequence illustrating an interesting detail about ${subject}`,
      `Wide cinematic ending shot related to ${subject}, no text, no logos`
    ],
    hashtags: ["#shorts", "#facts", "#learnsomething"]
  };
}

export function toSrt(text) {
  const sentences = text.match(/[^.!?]+[.!?]?/g)?.map(s => s.trim()).filter(Boolean) ?? [text.trim()];
  const duration = 3.5;
  const stamp = (seconds) => {
    const ms = Math.round((seconds % 1) * 1000);
    const total = Math.floor(seconds);
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s},${String(ms).padStart(3, "0")}`;
  };
  return sentences.map((line, i) => {
    const start = i * duration;
    return `${i + 1}\n${stamp(start)} --> ${stamp(start + duration)}\n${line}`;
  }).join("\n\n");
}

export function isAllowedVideoUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" &&
      (url.hostname === "replicate.delivery" || url.hostname.endsWith(".replicate.delivery"));
  } catch {
    return false;
  }
}

export function safeFilename(name) {
  return String(name).replace(/[^a-z0-9_-]/gi, "-").slice(0, 70) || "short";
}

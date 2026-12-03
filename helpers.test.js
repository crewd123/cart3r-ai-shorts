import test from "node:test";
import assert from "node:assert/strict";
import { validateTopic, makeFallbackScript, toSrt, isAllowedVideoUrl, safeFilename } from "../lib/helpers.js";

test("topic validation rejects empty and short values", () => {
  assert.equal(validateTopic(""), "Topic must be at least 3 characters.");
  assert.equal(validateTopic("  "), "Topic must be at least 3 characters.");
  assert.equal(validateTopic("ok"), "Topic must be at least 3 characters.");
  assert.equal(validateTopic("The ocean"), null);
});

test("topic validation enforces maximum length", () => {
  assert.match(validateTopic("x".repeat(241)), /240 characters/);
});

test("fallback script contains narration and scene prompts", () => {
  const script = makeFallbackScript("Amazing space facts!");
  assert.match(script.title, /Amazing space facts/);
  assert.ok(script.narration.length > 10);
  assert.equal(script.scenes.length, 4);
  assert.ok(Array.isArray(script.hashtags));
});

test("SRT output has numbered caption entries and timestamps", () => {
  const srt = toSrt("First sentence. Second sentence!");
  assert.match(srt, /1\n00:00:00,000 --> 00:00:03,500/);
  assert.match(srt, /2\n00:00:03,500 --> 00:00:07,000/);
});

test("only HTTPS Replicate delivery URLs are accepted", () => {
  assert.equal(isAllowedVideoUrl("https://replicate.delivery/example.mp4"), true);
  assert.equal(isAllowedVideoUrl("https://abc.replicate.delivery/example.mp4"), true);
  assert.equal(isAllowedVideoUrl("http://replicate.delivery/example.mp4"), false);
  assert.equal(isAllowedVideoUrl("https://example.com/video.mp4"), false);
  assert.equal(isAllowedVideoUrl("file:///etc/passwd"), false);
});

test("filename sanitizer removes unsafe characters", () => {
  assert.equal(safeFilename("My Short! #1"), "My-Short---1");
});

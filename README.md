# CART3R AI SHORTS

A Render-deployable, iPhone-installable PWA and faceless-video creation studio for preparing YouTube Shorts. It creates a script, generates an AI visual clip, optionally creates AI narration and captions, and can combine the visual and narration into a vertical MP4.

**Publishing mode:** download only. This project does not connect to or automatically publish to a YouTube channel.

## Features

- Dark crimson responsive creator dashboard
- Topic-to-script generation (OpenAI optional; local template fallback included)
- Four scene prompts for visual direction
- AI video generation through Replicate
- AI narration through OpenAI text-to-speech (optional)
- Downloadable SRT captions
- MP4 assembly with FFmpeg at 1080 × 1920
- MP4, MP3 and SRT downloads
- Basic API rate limiting and video URL validation
- Automated unit tests

## Requirements

- Node.js 20 or newer
- npm
- A Replicate API token for AI video generation
- An OpenAI API key for AI-written scripts and voice narration (optional)
- Internet connection for the external AI services

The application uses a Replicate model endpoint. Model availability, input schema, generation time and pricing are controlled by Replicate and the selected model. The default is `minimax/video-01`; if that model is unavailable in your account, change `REPLICATE_MODEL` to a currently available Replicate model that accepts a `prompt` input and returns a video URL.

## Project structure

```text
cart3r-ai-shorts/
├── lib/
│   └── helpers.js
├── media/
│   └── .gitkeep
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── test/
│   └── helpers.test.js
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```

## Setup

1. Install Node.js 20+.
2. Open a terminal in this project folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env`.
5. Add your Replicate token to `REPLICATE_API_TOKEN`.
6. Optional: add your OpenAI key to `OPENAI_API_KEY` to enable AI script writing and voiceover. Without it, the app still creates a starter script from a local template, but narration generation is disabled.
7. Start the app:

   ```bash
   npm start
   ```

8. Open `http://localhost:3000`.

For automatic restart during development:

```bash
npm run dev
```

## How to create a Short

1. Enter a topic or choose a quick idea.
2. Select **Generate script & scene prompts**.
3. Review and edit the title, narration and prompts.
4. Select **Generate AI video** and wait for Replicate to finish.
5. Select **Generate voiceover + captions** if your OpenAI key is configured.
6. When both assets are ready, select **Combine video + voice**.
7. Download the MP4. You can also download the MP3 and SRT separately.
8. Watch the exported file from beginning to end before uploading it to YouTube.

The app generates one AI visual clip per run. It does not currently create a multi-scene timeline, add background music, burn captions into the video, or automatically publish to YouTube. The SRT file is separate and can be imported into a video editor or caption workflow.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | Local server port (default 3000) |
| `REPLICATE_API_TOKEN` | For video | Replicate API authentication |
| `REPLICATE_MODEL` | No | Replicate model slug |
| `OPENAI_API_KEY` | No | AI script writing and voiceover |
| `OPENAI_TEXT_MODEL` | No | Script model (default `gpt-4o-mini`) |
| `OPENAI_TTS_MODEL` | No | Speech model (default `tts-1`) |
| `OPENAI_TTS_VOICE` | No | Speech voice (default `alloy`) |
| `MEDIA_DIR` | No | Output folder (default `./media`) |

Keep `.env` private. Never paste API keys into frontend JavaScript, commit them to Git, or share screenshots that expose them. API usage may incur charges; check provider pricing and set usage limits where available.

## Testing

Run unit tests:

```bash
npm test
```

Check the health endpoint after starting the server:

```bash
curl http://localhost:3000/api/health
```

Expected:

```json
{"ok":true,"service":"CART3R AI SHORTS"}
```

Check configuration:

```bash
curl http://localhost:3000/api/config
```

Test script generation:

```bash
curl -X POST http://localhost:3000/api/script \
  -H "Content-Type: application/json" \
  -d '{"topic":"Five surprising facts about the ocean"}'
```

Test video generation (requires a valid Replicate token):

```bash
curl -X POST http://localhost:3000/api/video \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Cinematic underwater scene with a glowing jellyfish, vertical composition"}'
```

## Troubleshooting

- **Video API not configured:** add `REPLICATE_API_TOKEN` to `.env`, then restart the server.
- **Replicate model error:** verify the model slug and input schema on Replicate. Set `REPLICATE_MODEL` to a supported prompt-to-video model.
- **OpenAI narration unavailable:** add a valid `OPENAI_API_KEY`. Script templates still work without it.
- **MP4 assembly fails:** confirm the generated output is a Replicate delivery URL and that the downloaded video is playable. Check the server terminal for FFmpeg details.
- **Port in use:** set a different `PORT` in `.env`.
- **Video takes a long time:** generation time varies by provider/model. Keep the browser tab open while this simple starter UI polls for completion.

## Safety and usage notes

Use topics, images, voices and other assets that you have rights to use. Avoid impersonating real people or creating deceptive synthetic media. Review factual claims and platform policies before posting. Clearly disclose realistic altered or synthetic content when required by YouTube's rules. This application does not provide legal advice.

## Current limitations

This is a functional starter project, not a fully managed cloud service. Jobs are polled in the browser and are not persisted across server restarts. Generated files are stored locally in `media/`; clean that folder periodically. Do not expose this development server directly to the public internet without adding authentication, durable job storage, stronger quotas, and production deployment hardening.


## Deploy to Render and install on iPhone

See [`DEPLOY_RENDER_IPHONE.md`](DEPLOY_RENDER_IPHONE.md) for the complete Render deployment and iPhone Home Screen installation steps. The app includes a web manifest, service worker, and iOS touch icon.

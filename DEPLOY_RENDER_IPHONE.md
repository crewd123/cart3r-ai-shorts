# Deploy CART3R AI SHORTS to Render + install on iPhone

## 1. Prepare the project

- Extract the ZIP.
- Make sure `render.yaml` is in the project root.
- Create a GitHub repository and upload the project files.
- Do not upload `.env`, API tokens, generated media, or `node_modules`.

## 2. Deploy on Render

1. Sign in at https://render.com.
2. Choose **New → Blueprint**.
3. Connect the GitHub repository containing this project.
4. Render detects `render.yaml`; review the service named `cart3r-ai-shorts`.
5. Click **Apply**.
6. Open the service's **Environment** page and add:
   - `REPLICATE_API_TOKEN` — required for video generation.
   - `OPENAI_API_KEY` — optional, but needed for AI-written scripts and AI narration.
7. Save changes and wait for the deploy to finish.
8. Open the Render URL, for example `https://cart3r-ai-shorts.onrender.com`.
9. Confirm `https://YOUR-SERVICE.onrender.com/api/health` returns `{"ok":true,...}`.

Keep API keys in Render's environment settings. Never put them in `public/app.js`, HTML, CSS, GitHub, or a screenshot.

## 3. Install on iPhone

1. Open the deployed HTTPS URL in **Safari** on your iPhone.
2. Tap the iOS **Share** button (square with an upward arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Keep the suggested name **CART3R Shorts**, then tap **Add**.
5. Launch CART3R AI SHORTS from the new Home Screen icon.

Important: on iPhone, use Safari's Share → Add to Home Screen flow. The in-page install prompt is primarily for browsers that expose the web install prompt; iOS Safari does not reliably expose that event.

## 4. Render hosting notes

- The included Blueprint uses Render's free web-service plan where available. Free instances may sleep after inactivity and the first request after sleep can take longer.
- Files stored in `./media` on a free instance are ephemeral. Generated MP3/MP4/SRT files should be downloaded promptly; they may disappear after a restart or redeploy.
- If you need durable server-side media storage, use a paid persistent disk or object storage (for example, an S3-compatible bucket) and update `MEDIA_DIR`/storage logic accordingly. A persistent disk is not included in the free plan.
- AI provider usage is billed separately by the provider. Check Replicate and OpenAI pricing before generating.
- For production use with multiple users, add authentication, per-user quotas, durable job storage, and stricter upload/download controls before sharing the URL publicly.

## 5. Updating the app

Push changes to the connected GitHub branch. Render redeploys automatically when auto-deploy is enabled. The service worker caches the app shell; when you change cached frontend assets, increment `CACHE_NAME` in `public/service-worker.js` (for example `cart3r-ai-shorts-shell-v2`) so installed clients refresh to the new version.

## 6. Quick checks

- `npm test` — run project unit tests.
- `npm start` — run locally.
- `curl http://localhost:3000/api/health` — check server health.
- On the deployed site, open `/manifest.webmanifest` and `/service-worker.js` to verify they are served.

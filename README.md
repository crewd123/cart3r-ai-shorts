# CART3R AI SHORTS

A mobile-friendly Express app with a PWA shell, topic-to-script drafting, and an optional Replicate video-generation endpoint.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your Replicate token to `.env` if you want video generation.
5. Run `npm start`.
6. Open `http://localhost:3000`.

## Deploy on Render
- Create a **Web Service** connected to this repository.
- Build command: `npm install`
- Start command: `npm start`
- Add `REPLICATE_API_TOKEN` in Render's Environment settings.
- Optional: set `REPLICATE_MODEL` to a Replicate model that accepts a `prompt` input.

## Important about Replicate models
Replicate models have different input schemas. This project sends a `prompt` field to the configured model. If your selected model requires other fields, update the `input` object in `server.js` to match that model's documentation. API usage may cost money.

## PWA installation on iPhone
Open the deployed site in Safari, tap Share, choose Add to Home Screen, then Add. The PWA manifest and service worker are included. iOS installation and offline caching should be tested on the deployed HTTPS URL.

## API
- `GET /api/health`
- `POST /api/script` with `{ "topic": "..." }`
- `POST /api/video` with `{ "topic": "..." }`
- `GET /api/predictions/:id`

## Tests
Run `npm test`.

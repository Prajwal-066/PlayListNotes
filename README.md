# PlaylistNotes Frontend

A React + Vite frontend for **PlaylistNotes**. Paste a YouTube playlist URL, track background note generation per video, retry failed videos, read formatted markdown study notes, and download individual or combined `.md` files.

## Running in Mock Mode (no backend required)

Mock mode simulates the Spring Boot backend in memory—videos progress from `QUEUED` -> `RUNNING` -> `DONE`, and one video fails so you can test the **Retry** button.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file (or copy `.env.example`):
   ```env
   VITE_USE_MOCK=true
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Pointing at Your Spring Boot Backend

1. Start your Spring Boot backend on `http://localhost:8080`.
2. Update `.env` so mock mode is turned off:
   ```env
   VITE_USE_MOCK=false
   # Optional: leave blank in local dev to use Vite's "/api" proxy,
   # or set an explicit URL (e.g. http://localhost:8080)
   VITE_API_BASE_URL=
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```

> **Note on CORS:** `vite.config.js` proxies `/api` requests to `http://localhost:8080` during `npm run dev`. Leaving `VITE_API_BASE_URL` blank in `.env` uses that proxy automatically so you avoid CORS issues while developing.

## API Contract

Status values are always one of: `QUEUED`, `RUNNING`, `DONE`, `FAILED`.
Error responses use the shape: `{ "message": "human readable text" }`.

| Method & Path | Request / Notes | Response |
| :--- | :--- | :--- |
| `POST /api/playlists` | Body: `{ "url": "https://youtube.com/playlist?list=..." }` | `201` Playlist object |
| `GET /api/playlists` | Lists playlists, newest first | `200` Array of playlist objects |
| `GET /api/playlists/{id}` | Fetches playlist details and ordered `videos` array | `200` Playlist object with `videos` |
| `GET /api/videos/{id}/note` | Fetches generated markdown for a completed video | `200` Note object (`404` if not ready) |
| `POST /api/videos/{id}/retry` | Re-queues a `FAILED` video | `202` Updated video object |
| `DELETE /api/playlists/{id}` | Deletes a playlist and its notes | `204` No content |

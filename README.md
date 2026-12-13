# 1712 — AYUSH × DIKSHA

A responsive, full-stack anniversary website with a private entry screen, media gallery, anniversary video, cake interaction, photo puzzle, scratch reveal, feedback form and a separate admin dashboard.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

1. Extract the ZIP.
2. Open the `ayush-diksha-1712` folder in VS Code.
3. Open the terminal in that folder.
4. Install dependencies:

   ```bash
   npm install
   ```

5. Copy `.env.example` to `.env`.
6. Change `ADMIN_PASSWORD` and `SESSION_SECRET` in `.env`.
7. Start the website:

   ```bash
   npm run dev
   ```

8. Open:
   - Website: http://localhost:3000
   - Admin dashboard: http://localhost:3000/admin.html

## Default settings

- Website password: `1712`
- Admin username: `ayush`
- Admin password: set your own value in `.env`

The public password is intentionally checked on the server. The admin dashboard uses a separate server-side session login. Do not share the `.env` file or upload it to GitHub.

## Add your content

Sign in to `/admin.html`, then:

- Upload background music in the Background music panel.
- Upload the greeting video in Anniversary video.
- Upload a landscape 16:9 video in Cinema video.
- Add photos and videos in Add a memory.
- Edit the final letter and scratch-card message in Personalise the experience.
- Review and delete feedback in Diksha's feedback.

The website's music button lets the visitor start or pause the looping track. Browsers generally block audio autoplay until a visitor interacts with the page.

## Storage and deployment

Uploads are saved in `uploads/`; site text, memories and feedback are saved in `data/site-data.json`. Back up both folders.

This starter uses Express's in-memory session store, which is suitable for local testing but not production. Before public deployment, replace it with a persistent session store (for example, Redis or a database-backed session store), use HTTPS, set a strong random `SESSION_SECRET`, set a strong `ADMIN_PASSWORD`, and deploy to a host with persistent disk storage. Do not use ephemeral serverless storage for uploaded media unless you connect persistent object storage.

The site password `1712` is a shared surprise gate, not strong account security. Avoid putting private or sensitive files on a public internet deployment.

## Upload limits

Maximum file size is 100 MB per upload. Supported uploads:
- Images: JPEG, PNG, WebP, GIF
- Video: MP4, WebM
- Audio: MP3, M4A, OGG

## Notes

- The puzzle lets the visitor choose a photo locally and then solve a 3×3 tile shuffle. No image is uploaded from that game control.
- Music is looped and starts after the visitor taps the music control because browsers restrict autoplay.
- The admin dashboard is intentionally separate from the public website.


LOCAL ADMIN MODE
----------------
This build opens the admin panel without a password only from this computer at http://localhost:3000/admin.html. The server binds to 127.0.0.1, so other devices and public tunnel links cannot access this server. Do not change the bind address if you want to keep password-free admin local-only.

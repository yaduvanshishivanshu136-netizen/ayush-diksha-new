# AYUSH × DIKSHA — Vercel deployment build

This build keeps the existing frontend, animations, flowers, and layout. Saved memories start empty. The admin dashboard can add them again after deployment.

## What changed

- Express app is exposed as a Vercel Function through `api/index.js`.
- Local development still uses `data/site-data.json` and `uploads/`.
- On Vercel, settings, memories, and feedback are stored in Neon Postgres.
- On Vercel, photos/videos/audio upload directly from the browser to Vercel Blob (so the file does not pass through the Function request-size limit).
- Admin access on Vercel requires the separate admin login. The local-only admin shortcut remains available only on localhost.
- The website entry password remains `1712` by default; set `SITE_PASSWORD` in Vercel if you want to change it.

## 1. Install and test locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Local admin remains password-free on the same computer. Local uploads and settings use the local `uploads/` and `data/` folders.

## 2. Create persistent services in Vercel

In your Vercel project, open **Storage**:

1. Create a **Postgres** database using Neon integration. Copy its connection string into the environment variable `DATABASE_URL`.
2. Create a **Blob** store with **Public** access for the uploaded website media. Connect it to this Vercel project so Vercel adds `BLOB_READ_WRITE_TOKEN`.

The Blob store must be public because the anniversary site displays uploaded images, videos, and audio to visitors after they unlock the site. Do not upload private or sensitive media.

## 3. Add environment variables

In Vercel → Project → Settings → Environment Variables, add:

- `SITE_PASSWORD` = `1712`
- `ADMIN_USERNAME` = `ayush` (or another username you choose)
- `ADMIN_PASSWORD` = a strong, unique admin password
- `SESSION_SECRET` = a random secret of at least 32 characters
- `DATABASE_URL` = Neon connection string
- `BLOB_READ_WRITE_TOKEN` = supplied by the connected Blob store

Do not put real secrets in GitHub, this ZIP, or browser code. Add variables to Production (and Preview if you use preview deployments), then redeploy.

## 4. Deploy

Push the contents of this folder to the GitHub repository root, excluding `.env` and `node_modules`. In Vercel, import the repository. Set the Root Directory to the folder containing this `package.json` (normally `.` if these files are at repository root). Build command can be left empty; install command is `npm install`.

After deployment:

- Main site: your Vercel project URL
- Admin: `https://YOUR-DOMAIN/admin.html`
- Unlock password: `1712` (unless changed in `SITE_PASSWORD`)
- Admin username/password: the values configured in Vercel environment variables

## Important notes

- The first request initializes the Neon table automatically. No manual SQL migration is required.
- Memories are intentionally empty in the initial database. Upload them through the admin dashboard.
- Uploads use Vercel Blob and are limited to 100 MB each in this build. Supported formats: JPEG, PNG, WebP, GIF, MP4, WebM, MP3, M4A, OGG.
- Uploaded media is stored in a public Blob store. Anyone with a media URL may be able to access that file, so only upload content you are comfortable sharing.
- The local `.env` file is not included. Never upload `.env` or `node_modules` to GitHub.

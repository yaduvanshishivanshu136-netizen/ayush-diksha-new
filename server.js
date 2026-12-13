import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { del } from "@vercel/blob";
import { handleUpload } from "@vercel/blob/client";

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT || 3000);
const IS_VERCEL = Boolean(process.env.VERCEL);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!IS_VERCEL) for (const dir of [DATA_DIR, UPLOAD_DIR]) fs.mkdirSync(dir, { recursive: true });

const defaultData = {
  settings: {
    title: "AYUSH × DIKSHA", subtitle: "A Little World of Love",
    welcomeMessage: "Happy Anniversary, Dikshu!",
    finalLetter: "Every little moment with you becomes a favourite memory. Here's our tiny world, made with lots of love. ❤️",
    scratchMessage: "I LOVE YOU DIKSHU ❤️", music: null, anniversaryVideo: null, cinemaVideo: null
  }, memories: [], feedback: []
};
const dataFile = path.join(DATA_DIR, "site-data.json");
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
if (IS_VERCEL && (!sql || !process.env.BLOB_READ_WRITE_TOKEN)) {
  console.error("Missing DATABASE_URL or BLOB_READ_WRITE_TOKEN environment variable.");
}

async function ensureDb() {
  if (!sql) throw new Error("Database is not configured. Set DATABASE_URL.");
  await sql`CREATE TABLE IF NOT EXISTS ayush_diksha_site_state (id INTEGER PRIMARY KEY CHECK (id = 1), data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
}
async function readData() {
  if (IS_VERCEL) {
    await ensureDb();
    const rows = await sql`SELECT data FROM ayush_diksha_site_state WHERE id = 1`;
    if (!rows.length) {
      await sql`INSERT INTO ayush_diksha_site_state (id, data) VALUES (1, ${JSON.stringify(defaultData)}::jsonb) ON CONFLICT (id) DO NOTHING`;
      return structuredClone(defaultData);
    }
    return { ...structuredClone(defaultData), ...rows[0].data };
  }
  try {
    if (!fs.existsSync(dataFile)) {
      fs.writeFileSync(dataFile, JSON.stringify(defaultData, null, 2));
      return structuredClone(defaultData);
    }
    return { ...structuredClone(defaultData), ...JSON.parse(fs.readFileSync(dataFile, "utf8")) };
  } catch (err) { console.error("Could not read site data:", err); return structuredClone(defaultData); }
}
async function saveData(data) {
  if (IS_VERCEL) {
    await ensureDb();
    await sql`INSERT INTO ayush_diksha_site_state (id, data, updated_at) VALUES (1, ${JSON.stringify(data)}::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`;
    return;
  }
  const temp = `${dataFile}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, dataFile);
}

const sitePassword = process.env.SITE_PASSWORD || "1712";
const adminUsername = process.env.ADMIN_USERNAME || "ayush";
const adminPassword = process.env.ADMIN_PASSWORD;
const authSecret = process.env.SESSION_SECRET || "local-development-secret-change-before-deploy";
if (IS_VERCEL && (!adminPassword || authSecret.length < 32 || !process.env.DATABASE_URL || !process.env.BLOB_READ_WRITE_TOKEN)) {
  console.error("Configure ADMIN_PASSWORD, SESSION_SECRET (32+ chars), DATABASE_URL and BLOB_READ_WRITE_TOKEN in Vercel.");
}

function sign(value) {
  const payload = Buffer.from(JSON.stringify({ ...value, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString("base64url");
  const signature = crypto.createHmac("sha256", authSecret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}
function readAuth(req) {
  const raw = req.headers.cookie || "";
  const item = raw.split(";").map(v => v.trim()).find(v => v.startsWith("1712.auth="));
  if (!item) return {};
  try {
    const token = decodeURIComponent(item.slice("1712.auth=".length));
    const [payload, signature] = token.split(".");
    const expected = crypto.createHmac("sha256", authSecret).update(payload).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return {};
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.exp > Date.now() ? data : {};
  } catch { return {}; }
}
function setAuth(res, claims) {
  const secure = IS_VERCEL || process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `1712.auth=${encodeURIComponent(sign(claims))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800${secure}`);
}
function clearAuth(res) {
  const secure = IS_VERCEL || process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `1712.auth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
function requireSite(req, res, next) {
  if (readAuth(req).siteUnlocked) return next();
  return res.status(401).json({ error: "Unlock the surprise first." });
}
function isLocalRequest(req) { const a = String(req.socket?.remoteAddress || "").replace(/^::ffff:/, ""); return !IS_VERCEL && (a === "127.0.0.1" || a === "::1"); }
function requireAdmin(req, res, next) {
  if (isLocalRequest(req) || readAuth(req).isAdmin) return next();
  return res.status(401).json({ error: "Admin login required." });
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'", "https://esm.sh"],
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
  imgSrc: ["'self'", "data:", "blob:", "https://*.public.blob.vercel-storage.com"],
  mediaSrc: ["'self'", "blob:", "https://*.public.blob.vercel-storage.com"],
  connectSrc: ["'self'", "https://*.blob.vercel-storage.com", "https://*.public.blob.vercel-storage.com"],
  objectSrc: ["'none'"], upgradeInsecureRequests: null
} } }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: "draft-7", legacyHeaders: false });

app.post("/api/unlock", loginLimiter, (req, res) => {
  if (String(req.body.password || "") !== sitePassword) return res.status(401).json({ error: "That isn't the secret password. Try again 💗" });
  const old = readAuth(req); setAuth(res, { ...old, siteUnlocked: true }); res.json({ ok: true });
});
app.get("/api/status", (req, res) => { const auth = readAuth(req); res.json({ unlocked: Boolean(auth.siteUnlocked), admin: isLocalRequest(req) || Boolean(auth.isAdmin) }); });
app.get("/api/public", requireSite, async (_req, res, next) => {
  try {
    const data = await readData();
    const publicMemories = data.memories.map(({ id, title, caption, type, url, createdAt }) => ({ id, title, caption, type, url, createdAt }));
    res.json({ settings: { title: data.settings.title, subtitle: data.settings.subtitle, welcomeMessage: data.settings.welcomeMessage, finalLetter: data.settings.finalLetter, scratchMessage: data.settings.scratchMessage, music: data.settings.music, anniversaryVideo: { url: "/media/anniversary-video.mp4", name: "Anniversary video.mp4", mime: "video/mp4" }, cinemaVideo: { url: "/media/first-video.mp4", name: "First video.mp4", mime: "video/mp4" } }, memories: publicMemories });
  } catch (e) { next(e); }
});
app.post("/api/feedback", requireSite, async (req, res, next) => {
  try {
    const data = await readData(); const { rating, favourite, message } = req.body || {};
    const safeRating = Math.max(1, Math.min(5, Number(rating) || 5)); const clean = (v, max) => String(v || "").trim().slice(0, max);
    data.feedback.push({ id: crypto.randomUUID(), rating: safeRating, favourite: clean(favourite, 300), message: clean(message, 1500), createdAt: new Date().toISOString() });
    await saveData(data); res.json({ ok: true, message: "Your little note has been saved 💗" });
  } catch (e) { next(e); }
});
app.post("/api/admin/login", loginLimiter, (req, res) => {
  if (!adminPassword) return res.status(503).json({ error: "Admin login is not configured." });
  if (String(req.body.username || "") !== adminUsername || String(req.body.password || "") !== adminPassword) return res.status(401).json({ error: "Incorrect admin username or password." });
  setAuth(res, { isAdmin: true }); res.json({ ok: true });
});
app.post("/api/admin/logout", requireAdmin, (_req, res) => { clearAuth(res); res.json({ ok: true }); });
app.get("/api/admin/data", requireAdmin, async (_req, res, next) => { try { res.json(await readData()); } catch (e) { next(e); } });
app.put("/api/admin/settings", requireAdmin, async (req, res, next) => {
  try {
    const data = await readData(); const allowed = ["title", "subtitle", "welcomeMessage", "finalLetter", "scratchMessage"];
    for (const key of allowed) if (typeof req.body[key] === "string") data.settings[key] = req.body[key].slice(0, 3000);
    await saveData(data); res.json({ ok: true, settings: data.settings });
  } catch (e) { next(e); }
});

const allowedMimes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm", "audio/mpeg", "audio/mp4", "audio/ogg"];
// Local uploads keep the existing local workflow. Vercel uploads go directly from the browser to Blob.
const localUpload = multer({ storage: multer.diskStorage({ destination: (_r, _f, cb) => cb(null, UPLOAD_DIR), filename: (_r, f, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${path.extname(f.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "")}`) }), limits: { fileSize: 100 * 1024 * 1024, files: 1 }, fileFilter: (_r, f, cb) => cb(null, allowedMimes.includes(f.mimetype)) });

function applyUploadedBlob(data, blob, payload) {
  const { kind, title, caption, mimeType, originalName } = payload;
  if (["music", "anniversaryVideo", "cinemaVideo"].includes(kind)) {
    const expected = kind === "music" ? "audio/" : "video/";
    if (!String(blob.contentType || mimeType || "").startsWith(expected)) throw new Error(`Please upload a ${expected.replace("/", "")} file for this slot.`);
    data.settings[kind] = { url: blob.url, name: String(originalName || blob.pathname).slice(0, 180), mime: blob.contentType || mimeType };
  } else if (kind === "memory") {
    const type = String(blob.contentType || mimeType || "");
    if (!type.startsWith("image/") && !type.startsWith("video/")) throw new Error("Memories must be images or videos.");
    data.memories.unshift({ id: crypto.randomUUID(), title: String(title || "A little memory").slice(0, 100), caption: String(caption || "").slice(0, 500), type: type.startsWith("image/") ? "image" : "video", url: blob.url, createdAt: new Date().toISOString() });
  } else throw new Error("Unknown upload destination.");
}

app.post("/api/admin/upload", requireAdmin, uploadLimiter, async (req, res, next) => {
  if (!IS_VERCEL) {
    return localUpload.single("file")(req, res, async err => {
      if (err) return res.status(400).json({ error: err.message });
      try {
        if (!req.file) return res.status(400).json({ error: "Choose a supported file first." });
        const kind = String(req.body.kind || ""); const type = req.file.mimetype;
        if (["music", "anniversaryVideo", "cinemaVideo"].includes(kind) && !(kind === "music" ? type.startsWith("audio/") : type.startsWith("video/"))) throw new Error("Choose the correct media type for this upload slot.");
        if (kind === "memory" && !type.startsWith("image/") && !type.startsWith("video/")) throw new Error("Memories must be images or videos.");
        const data = await readData(); const url = `/uploads/${req.file.filename}`;
        if (["music", "anniversaryVideo", "cinemaVideo"].includes(kind)) data.settings[kind] = { url, name: req.file.originalname, mime: type };
        else if (kind === "memory") data.memories.unshift({ id: crypto.randomUUID(), title: String(req.body.title || "A little memory").slice(0, 100), caption: String(req.body.caption || "").slice(0, 500), type: type.startsWith("image/") ? "image" : "video", url, createdAt: new Date().toISOString() });
        else throw new Error("Unknown upload destination.");
        await saveData(data); res.json({ ok: true, url });
      } catch (e) { next(e); }
    });
  }
  return res.status(400).json({ error: "Use the secure Blob upload flow on Vercel." });
});

// Client upload token endpoint: file bytes travel browser -> Blob, not through the Function body.
app.post("/api/admin/blob-upload", async (req, res) => {
  if (!readAuth(req).isAdmin) return res.status(401).json({ error: "Admin login required." });
  try {
    const body = req.body;
    const request = new Request(`${req.protocol}://${req.get("host")}${req.originalUrl}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        const p = JSON.parse(clientPayload || "{}");
        if (!["music", "anniversaryVideo", "cinemaVideo", "memory"].includes(p.kind)) throw new Error("Unknown upload destination.");
        const allowedContentTypes = p.kind === "music" ? ["audio/mpeg", "audio/mp4", "audio/ogg"] : p.kind === "anniversaryVideo" || p.kind === "cinemaVideo" ? ["video/mp4", "video/webm"] : ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
        return { allowedContentTypes, maximumSizeInBytes: 100 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ kind: p.kind, title: String(p.title || "").slice(0, 100), caption: String(p.caption || "").slice(0, 500), mimeType: p.mimeType, originalName: String(p.originalName || "").slice(0, 180) }) };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const data = await readData(); applyUploadedBlob(data, blob, JSON.parse(tokenPayload || "{}")); await saveData(data);
      }
    });
    res.status(200).json(result);
  } catch (e) { console.error("Blob upload error:", e); res.status(400).json({ error: e.message || "Upload failed." }); }
});

app.delete("/api/admin/memories/:id", requireAdmin, async (req, res, next) => {
  try {
    const data = await readData(); const index = data.memories.findIndex(m => m.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: "Memory not found." });
    const [item] = data.memories.splice(index, 1);
    if (IS_VERCEL && item.url?.includes(".blob.vercel-storage.com")) await del(item.url);
    else if (!IS_VERCEL && item.url?.startsWith("/uploads/")) { const p = path.join(UPLOAD_DIR, path.basename(item.url)); if (fs.existsSync(p)) fs.unlinkSync(p); }
    await saveData(data); res.json({ ok: true });
  } catch (e) { next(e); }
});
app.delete("/api/admin/feedback/:id", requireAdmin, async (req, res, next) => { try { const data = await readData(); data.feedback = data.feedback.filter(f => f.id !== req.params.id); await saveData(data); res.json({ ok: true }); } catch (e) { next(e); } });

if (!IS_VERCEL) app.use("/uploads", express.static(UPLOAD_DIR, { dotfiles: "deny", index: false, setHeaders: res => res.setHeader("X-Content-Type-Options", "nosniff") }));
app.use(express.static(PUBLIC_DIR));
app.get("*", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));
app.use((err, _req, res, _next) => { console.error(err); if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message }); res.status(400).json({ error: err.message || "Something went wrong." }); });

export default app;
if (!IS_VERCEL && process.env.NODE_ENV !== "test") app.listen(PORT, "127.0.0.1", () => console.log(`AYUSH × DIKSHA running at http://localhost:${PORT}`));

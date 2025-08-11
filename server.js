require("dotenv").config();
const express = require("express");
const path = require("path");
const cors = require("cors");
// Live reload in development
let connectLivereload, livereload;
const IS_PROD = process.env.NODE_ENV === "production";
if (!IS_PROD) {
  try {
    connectLivereload = require("connect-livereload");
    livereload = require("livereload");
  } catch (e) {
    // optional in dev; ignore if not installed
  }
}

const app = express();
const PORT = process.env.PORT || 3000;

// Read required envs
const IG_USER_ID = process.env.IG_USER_ID; // e.g., 1784...
const PAGE_ID = process.env.PAGE_ID; // e.g., 123456789012345
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN; // long-lived page token

function assertEnv() {
  const missing = [];
  if (!IG_USER_ID) missing.push("IG_USER_ID");
  if (!PAGE_ID) missing.push("PAGE_ID");
  if (!PAGE_ACCESS_TOKEN) missing.push("PAGE_ACCESS_TOKEN");
  if (missing.length) {
    console.error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
    console.error(
      "Create a .env file based on .env.example and restart the server."
    );
    process.exit(1);
  }
}
assertEnv();

app.use(cors());
app.use(express.json());

// Live reload server and middleware (dev only)
if (!IS_PROD && livereload && connectLivereload) {
  const lrserver = livereload.createServer();
  lrserver.watch(path.join(__dirname, "public"));
  app.use(connectLivereload());
}

// Serve static files
app.use(express.static(path.join(__dirname, "public")));

// Basic health endpoint
app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Helper to call Graph API
async function graphGet(relativePath, params = {}) {
  const base = "https://graph.facebook.com/v23.0";
  const url = new URL(base + relativePath);
  const search = new URLSearchParams({
    access_token: PAGE_ACCESS_TOKEN,
    ...params,
  });
  url.search = search.toString();

  const r = await fetch(url, { method: "GET" });
  const data = await r.json();
  if (!r.ok) {
    const msg =
      data && data.error
        ? data.error
        : { message: "Graph API error", status: r.status };
    const err = new Error(typeof msg === "string" ? msg : msg.message);
    err.status = r.status;
    err.graph = data;
    throw err;
  }
  return data;
}

// GET /api/ig/profile -> basic IG profile info
app.get("/api/ig/profile", async (req, res) => {
  try {
    const fields = "username,followers_count,media_count";
    const data = await graphGet(`/${IG_USER_ID}`, { fields });
    res.json(data);
  } catch (e) {
    console.error("profile error", e.graph || e);
    res
      .status(e.status || 500)
      .json({ error: true, details: e.graph || e.message });
  }
});

// GET /api/ig/media?limit=25&after=... -> list IG media
app.get("/api/ig/media", async (req, res) => {
  try {
    const { limit = "25", after, before } = req.query;
    const fields = [
      "id",
      "caption",
      "media_type",
      "media_url",
      "permalink",
      "thumbnail_url",
      "timestamp",
      "comments_count",
      "like_count",
    ].join(",");

    const params = { fields, limit: String(limit) };
    if (after) params.after = String(after);
    if (before) params.before = String(before);

    const data = await graphGet(`/${IG_USER_ID}/media`, params);
    res.json(data);
  } catch (e) {
    console.error("media error", e.graph || e);
    res
      .status(e.status || 500)
      .json({ error: true, details: e.graph || e.message });
  }
});

// GET /api/ig/media/:id -> single media details
app.get("/api/ig/media/:id", async (req, res) => {
  try {
    const mediaId = req.params.id;
    const fields = [
      "id",
      "caption",
      "media_type",
      "media_url",
      "permalink",
      "thumbnail_url",
      "timestamp",
      "comments_count",
      "like_count",
    ].join(",");
    const data = await graphGet(`/${mediaId}`, { fields });
    res.json(data);
  } catch (e) {
    console.error("media item error", e.graph || e);
    res
      .status(e.status || 500)
      .json({ error: true, details: e.graph || e.message });
  }
});

// Fallback to index.html for root
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

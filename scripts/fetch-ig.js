#!/usr/bin/env node
/**
 * Fetch Instagram Graph API data and write static JSON files for GitHub Pages.
 * Reads environment variables:
 *   IG_USER_ID, PAGE_ACCESS_TOKEN, LIMIT(optional)
 * Outputs:
 *   public/profile.json
 *   public/feed.json
 */

const fs = require('fs');
const path = require('path');

const IG_USER_ID = process.env.IG_USER_ID;
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const LIMIT = process.env.LIMIT || '25';

if (!IG_USER_ID || !PAGE_ACCESS_TOKEN) {
  console.error('Missing IG_USER_ID or PAGE_ACCESS_TOKEN in env');
  process.exit(1);
}

const BASE = 'https://graph.facebook.com/v23.0';

async function graphGet(relativePath, params = {}) {
  const url = new URL(BASE + relativePath);
  const qs = new URLSearchParams({ access_token: PAGE_ACCESS_TOKEN, ...params });
  url.search = qs.toString();
  const r = await fetch(url, { method: 'GET' });
  const j = await r.json();
  if (!r.ok) {
    const msg = j && j.error ? j.error.message : `status ${r.status}`;
    throw new Error(`Graph error: ${msg}`);
  }
  return j;
}

async function main() {
  // Ensure public dir
  const pubDir = path.join(__dirname, '..', 'public');
  fs.mkdirSync(pubDir, { recursive: true });

  // Profile
  const profile = await graphGet(`/${IG_USER_ID}`, {
    fields: 'username,followers_count,media_count'
  });
  fs.writeFileSync(path.join(pubDir, 'profile.json'), JSON.stringify(profile, null, 2));

  // Feed (first page only; can be extended to paginate if needed)
  const feed = await graphGet(`/${IG_USER_ID}/media`, {
    fields: [
      'id',
      'caption',
      'media_type',
      'media_url',
      'permalink',
      'thumbnail_url',
      'timestamp',
      'comments_count',
      'like_count'
    ].join(','),
    limit: String(LIMIT)
  });
  fs.writeFileSync(path.join(pubDir, 'feed.json'), JSON.stringify(feed, null, 2));

  console.log('Wrote public/profile.json and public/feed.json');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

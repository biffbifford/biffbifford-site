// scripts/fetch-shorts.mjs
// Writes the latest YouTube Shorts from the @biffbifford channel to data/shorts.json.
// Plan A: the YouTube API (YOUTUBE_API_KEY secret). Plan B, if the API refuses (for example
// its daily limit is used up): the channel's public feed, which needs no key and has no limit.
// Never put the key in this file.
import { writeFile, mkdir } from "fs/promises";

const HANDLE = "biffbifford";
const KEEP = 6;
const OUTPUT_PATH = "data/shorts.json";
const apiKey = process.env.YOUTUBE_API_KEY;
const UA = { "User-Agent": "Mozilla/5.0 (compatible; BiffBiffordSiteBot/1.0)", "Accept-Language": "en-US,en;q=0.9" };

const decode = (s) => String(s || "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const secs = (iso) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };

async function viaApi() {
  if (!apiKey) throw new Error("Missing YOUTUBE_API_KEY");
  const api = async (path, params) => {
    const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
    for (const [k, v] of Object.entries({ ...params, key: apiKey })) u.searchParams.set(k, v);
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${path} failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  const ch = await api("channels", { part: "contentDetails", forHandle: HANDLE });
  const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) throw new Error("Could not find the uploads playlist for @" + HANDLE);
  const pl = await api("playlistItems", { part: "contentDetails,snippet", playlistId: uploads, maxResults: 50 });
  const ids = (pl.items || []).map((i) => i.contentDetails.videoId);
  const vids = ids.length ? await api("videos", { part: "contentDetails,snippet,status", id: ids.join(",") }) : { items: [] };
  const byId = new Map((vids.items || []).map((v) => [v.id, v]));
  const out = [];
  for (const id of ids) {
    const v = byId.get(id);
    if (!v || v.status?.privacyStatus !== "public") continue;
    if (secs(v.contentDetails.duration) > 180) continue; // Shorts are up to 3 minutes
    out.push({ id, title: decode(v.snippet.title), published: v.snippet.publishedAt });
    if (out.length >= KEEP) break;
  }
  return out;
}

async function viaFeed() {
  const page = await fetch(`https://www.youtube.com/@${HANDLE}`, { headers: UA });
  if (!page.ok) throw new Error("Channel page failed: " + page.status);
  const html = await page.text();
  const cid = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{20,})"/.exec(html)?.[1]
    || /"(?:externalId|channelId)":"(UC[\w-]{20,})"/.exec(html)?.[1];
  if (!cid) throw new Error("Could not find the channel id");
  const feed = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${cid}`, { headers: UA });
  if (!feed.ok) throw new Error("Feed failed: " + feed.status);
  const xml = await feed.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => ({
    id: /<yt:videoId>([^<]+)</.exec(m[1])?.[1],
    title: decode(/<title>([^<]*)</.exec(m[1])?.[1]),
    published: /<published>([^<]+)</.exec(m[1])?.[1],
  })).filter((e) => e.id);
  const out = [];
  for (const e of entries.slice(0, 20)) {
    // A Short's /shorts/ page loads directly (200). A regular video redirects away from it.
    const r = await fetch(`https://www.youtube.com/shorts/${e.id}`, { method: "HEAD", redirect: "manual", headers: UA });
    if (r.status === 200) out.push(e);
    if (out.length >= KEEP) break;
  }
  return out;
}

async function viaShortsTab() {
  // Plan C: the channel's own Shorts tab lists only Shorts. Titles come from YouTube's public oEmbed.
  const page = await fetch(`https://www.youtube.com/@${HANDLE}/shorts`, { headers: UA });
  if (!page.ok) throw new Error("Shorts tab failed: " + page.status);
  const html = await page.text();
  const ids = [...new Set([...html.matchAll(/"videoId":"([\w-]{11})"/g)].map((m) => m[1]))].slice(0, KEEP);
  const out = [];
  for (const id of ids) {
    let title = "";
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/${id}&format=json`, { headers: UA });
      if (r.ok) title = decode((await r.json()).title);
    } catch {}
    if (title) out.push({ id, title, published: "" });
  }
  return out;
}

const retry = async (fn, tries = 3) => {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) { if (i >= tries) throw e; await new Promise((r) => setTimeout(r, 4000 * i)); }
  }
};

let shorts;
try {
  shorts = await viaApi();
  console.log("Used the YouTube API.");
} catch (err) {
  console.warn("API route failed:", String(err.message || err).slice(0, 200));
  try {
    shorts = await retry(viaFeed);
    console.log("Used the public feed.");
  } catch (err2) {
    console.warn("Public feed failed:", String(err2.message || err2).slice(0, 200));
    shorts = await retry(viaShortsTab);
    console.log("Used the Shorts tab.");
  }
}
if (!shorts.length) { console.log("No Shorts found; leaving the file as it was."); process.exit(0); }
await mkdir("data", { recursive: true });
await writeFile(OUTPUT_PATH, JSON.stringify({ updated: new Date().toISOString(), shorts }, null, 2) + "\n");
console.log("Saved", shorts.length, "Shorts.");

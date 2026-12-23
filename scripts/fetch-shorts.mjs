// scripts/fetch-shorts.mjs
// Writes the latest YouTube Shorts from the @biffbifford channel to data/shorts.json.
// Runs in GitHub Actions with YOUTUBE_API_KEY as a secret. Never put the key in this file.
import { writeFile, mkdir } from "fs/promises";

const HANDLE = "biffbifford";
const KEEP = 6;
const OUTPUT_PATH = "data/shorts.json";
const apiKey = process.env.YOUTUBE_API_KEY;
if (!apiKey) { console.error("Missing YOUTUBE_API_KEY environment variable."); process.exit(1); }

const api = async (path, params) => {
  const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
  for (const [k, v] of Object.entries({ ...params, key: apiKey })) u.searchParams.set(k, v);
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${path} failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
const decode = (s) => String(s || "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const secs = (iso) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || []; return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };

const ch = await api("channels", { part: "contentDetails", forHandle: HANDLE });
const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
if (!uploads) throw new Error("Could not find the uploads playlist for @" + HANDLE);
const pl = await api("playlistItems", { part: "contentDetails,snippet", playlistId: uploads, maxResults: 50 });
const ids = (pl.items || []).map((i) => i.contentDetails.videoId);
const vids = ids.length ? await api("videos", { part: "contentDetails,snippet,status", id: ids.join(",") }) : { items: [] };
const byId = new Map((vids.items || []).map((v) => [v.id, v]));
const shorts = [];
for (const id of ids) {
  const v = byId.get(id);
  if (!v || v.status?.privacyStatus !== "public") continue;
  if (secs(v.contentDetails.duration) > 180) continue; // Shorts are up to 3 minutes
  shorts.push({ id, title: decode(v.snippet.title), published: v.snippet.publishedAt });
  if (shorts.length >= KEEP) break;
}
if (!shorts.length) { console.log("No Shorts found; leaving the file as it was."); process.exit(0); }
await mkdir("data", { recursive: true });
await writeFile(OUTPUT_PATH, JSON.stringify({ updated: new Date().toISOString(), shorts }, null, 2) + "\n");
console.log("Saved", shorts.length, "Shorts.");

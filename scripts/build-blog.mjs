// scripts/build-blog.mjs
//
// Turns the markdown files in blog/posts/ into web pages.
//   node scripts/build-blog.mjs
// Writes: blog/index.html, blog/<slug>.html, data/blog.json, and sitemap.xml.
// No dependencies.

import { readFile, writeFile, readdir, mkdir } from "fs/promises";

const SITE = "https://biffbifford.com";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(t) {
  t = esc(t).replace(/M\*A\*S\*H/g, "M&#42;A&#42;S&#42;H");
  t = t.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (m, a, u) => `<a href="${u}" target="_blank" rel="noopener">${a}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  return t;
}

const QUIZJS = `<script>document.querySelectorAll("[data-quiz]").forEach(function(z){var qs=z.querySelectorAll(".qq"),done=0,right=0;qs.forEach(function(q){q.querySelectorAll(".opt").forEach(function(b){b.addEventListener("click",function(){if(q.dataset.done)return;q.dataset.done="1";var ok=b.dataset.ok==="1";b.classList.add(ok?"right":"wrong");if(!ok)q.querySelector('.opt[data-ok="1"]').classList.add("right");q.querySelectorAll(".opt").forEach(function(x){x.disabled=true});var w=q.querySelector(".why");w.hidden=false;w.querySelector("b").textContent=ok?"Right. ":"Not quite. ";done++;if(ok)right++;if(done===qs.length){var s=z.querySelector(".score");s.textContent="You got "+right+" of "+qs.length+".";var sh=z.querySelector(".qshare");if(sh){sh.hidden=false;sh.href="https://twitter.com/intent/tweet?text="+encodeURIComponent("I got "+right+" of "+qs.length+" on this BiffBifford quiz: "+z.dataset.title)+"&url="+encodeURIComponent(location.href.split("#")[0]);}}})})})});</script>`;

function renderQuiz(z) {
  const qs = z.q.map((q, i) => `<fieldset class="qq"><legend>${i + 1}. ${inline(q.t)}</legend><div class="opts">${q.o.map((o) => `<button type="button" class="opt" data-ok="${o.ok ? 1 : 0}">${inline(o.t)}</button>`).join("")}</div><p class="why" hidden><b></b>${inline(q.e)}</p></fieldset>`).join("");
  return `<section class="quiz" data-quiz data-title="${esc(z.title)}" aria-label="${esc(z.title)}"><h2>${inline(z.title)}</h2>${qs}<p class="score" role="status" aria-live="polite"></p>${z.share ? `<p><a class="btn qshare" hidden target="_blank" rel="noopener">Share your score on X</a></p>` : ""}</section>`;
}

function md(src) {
  const lines = src.split("\n"), out = [];
  let para = [], list = [], qf = [], qz = null;
  const flushP = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const flushL = () => { if (list.length) { out.push("<ul>" + list.map((i) => `<li>${inline(i)}</li>`).join("") + "</ul>"); list = []; } };
  const flushQ = () => { if (qf.length) { const [t, ...r] = qf; out.push(`<aside class="facts"><h2>${inline(t)}</h2><ul>${r.map((i) => `<li>${inline(i)}</li>`).join("")}</ul></aside>`); qf = []; } };
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (qz) {
      const t = l.trim();
      if (t === "::end") { out.push(renderQuiz(qz)); qz = null; continue; }
      if (!t) continue;
      const c = t[0], rest = t.slice(1).trim(), cur = qz.q[qz.q.length - 1];
      if (c === "?") qz.q.push({ t: rest, o: [], e: "" });
      else if ((c === "+" || c === "-") && cur) cur.o.push({ t: rest, ok: c === "+" });
      else if (c === "=" && cur) cur.e = rest;
      continue;
    }
    let qm;
    if ((qm = l.match(/^::quiz(\s+share)?\s*(.*)$/))) { flushP(); flushL(); flushQ(); qz = { share: !!qm[1], title: qm[2] || "Test yourself", q: [] }; continue; }
    if (!l.trim()) { flushP(); flushL(); flushQ(); continue; }
    let m;
    if ((m = l.match(/^>\s?(.*)/))) { flushP(); flushL(); qf.push(m[1].replace(/^-\s+/, "")); continue; }
    if ((m = l.match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/))) { flushP(); flushL(); out.push(`<figure class="pic"><img src="${esc(m[2])}" alt="${esc(m[1])}" loading="lazy">${m[3] ? `<figcaption>${inline(m[3])}</figcaption>` : ""}</figure>`); }
    else if ((m = l.match(/^##\s+(.*)/))) { flushP(); flushL(); out.push(`<h2>${inline(m[1])}</h2>`); }
    else if ((m = l.match(/^-\s+(.*)/))) { flushP(); list.push(m[1]); }
    else { flushL(); para.push(l.trim()); }
  }
  flushP(); flushL(); flushQ();
  return out.join("\n");
}

function parse(file, text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of m[1].split("\n")) { const i = line.indexOf(":"); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  for (const k of ["title", "slug", "date", "summary"]) if (!meta[k]) throw new Error(`${file}: missing ${k}`);
  return { ...meta, body: m[2].trim() };
}

const prettyDate = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Space+Mono:wght@400;700&family=Work+Sans:wght@400;500;600&display=swap" rel="stylesheet">`;

const CSS = `:root{--ink:#15120D;--soft:#1D1811;--cream:#EDE3CC;--gold:#C9A036;--gold-dim:#8A6F27;--steel:#cfc6af;--line:rgba(237,227,204,.16)}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 50% 0,#2a2116 0,var(--ink) 65%);color:var(--cream);font-family:"Work Sans",system-ui,sans-serif;font-size:20px;line-height:1.75;min-height:100vh}
a{color:var(--gold)}
a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.wrap{max-width:42rem;margin:0 auto;padding:0 20px 64px}
.top{display:flex;flex-direction:column;padding:10px 0 0}
.top a{color:var(--cream);text-decoration:none;font-family:"Fraunces",Georgia,serif;font-weight:700;font-size:1.35rem;padding:10px 0;display:inline-block}
.top nav{display:flex;overflow-x:auto;gap:2px;margin:2px -20px 0;padding:0 14px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);scrollbar-width:none;-webkit-overflow-scrolling:touch}
.top nav::-webkit-scrollbar{display:none}
.top nav a{flex:0 0 auto;display:inline-flex;align-items:center;min-height:50px;padding:0 14px;font-family:"Work Sans",sans-serif;font-weight:500;font-size:1.05rem;color:var(--steel)}
.top nav a:hover{color:var(--gold)}
.kicker{font-family:"Space Mono",monospace;font-size:1rem;color:var(--gold);margin:26px 0 0}
h1{font-family:"Fraunces",Georgia,serif;font-size:clamp(2.1rem,6.5vw,3.2rem);line-height:1.1;margin:8px 0 12px}
article h2{font-family:"Fraunces",Georgia,serif;font-size:1.7rem;line-height:1.2;margin:2.2em 0 .4em;color:var(--gold)}
article p{margin:0 0 1.1em}
section.sharebox{margin:2.2em 0 0;padding:20px 22px;background:var(--soft);border:1px solid var(--gold-dim);border-top:4px solid var(--gold)}section.sharebox h2{font-family:Fraunces,Georgia,serif;font-size:1.4rem;margin:0 0 12px}section.sharebox h2:not(:first-child){margin-top:1.4em}section.sharebox .row{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 10px}section.sharebox .btn{font-size:1rem;padding:10px 18px;cursor:pointer}section.sharebox .copied{min-height:1.4em;margin:4px 0 0;font-size:.95rem;color:var(--gold)}aside.facts{margin:1.6em 0;padding:16px 20px;background:var(--soft);border:1px solid var(--gold-dim);border-left:4px solid var(--gold)}aside.facts h2{margin:0 0 6px;font-size:1.25rem}aside.facts ul{margin:0;padding-left:1.2em}aside.facts li{margin:.35em 0}figure.pic{margin:1.6em 0}figure.pic img{display:block;width:100%;height:auto;border:1px solid var(--gold-dim)}figure.pic figcaption{font-size:.95rem;color:var(--gold-dim);margin-top:8px;line-height:1.4}
article ul{padding-left:1.2em;margin:0 0 1.2em}
article li{margin-bottom:.8em}
.meta{color:var(--steel);font-size:1rem;margin-bottom:28px}
.lede{font-size:1.25rem;color:var(--steel)}
.btn{display:inline-flex;align-items:center;font:inherit;font-weight:600;font-size:1.1rem;color:var(--ink);background:var(--gold);border:0;border-radius:4px;padding:14px 26px;min-height:54px;text-decoration:none}
.btn:hover{background:#dcb64a}
.btn.alt{background:transparent;color:var(--cream);border:1px solid var(--gold-dim)}
.row{display:flex;flex-wrap:wrap;gap:12px;margin:28px 0}
.card{position:relative;display:block;background:linear-gradient(180deg,#241d13,#1b1610);border:1px solid var(--gold-dim);border-radius:6px;padding:22px 26px;margin:0 0 18px;text-decoration:none;color:var(--cream);overflow:hidden;transition:transform .15s,border-color .15s}
.card:hover{border-color:var(--gold);transform:translateY(-2px)}
.card:before,.card:after{content:"";position:absolute;top:50%;width:20px;height:20px;margin-top:-10px;border-radius:50%;background:var(--ink);border:1px solid var(--gold-dim)}
.card:before{left:-11px}.card:after{right:-11px}
.card h2{font-family:"Fraunces",Georgia,serif;font-size:1.6rem;line-height:1.2;margin:4px 0 8px;color:var(--cream)}
.card p{margin:0;color:var(--steel);font-size:1.05rem;line-height:1.55}
.card .meta{margin:0}
.memorial{margin:22px 0 0;padding:12px 16px;border:1px solid var(--gold-dim);border-left:6px solid #000;background:#0b0907;color:var(--cream);font-family:"Space Mono",monospace;font-size:1rem;letter-spacing:.04em}
.foot{border-top:1px solid var(--line);margin-top:48px;padding-top:20px;color:var(--steel);font-size:1rem}
.foot a{display:inline-block;padding:8px 4px}
.quiz{margin:2.2em 0 0;padding:20px 22px;background:var(--soft);border:1px solid var(--gold-dim);border-top:4px solid var(--gold)}
.quiz h2{font-family:"Fraunces",Georgia,serif;font-size:1.4rem;margin:0 0 4px;color:var(--cream)}
.quiz fieldset{border:0;padding:0;margin:20px 0 0;min-width:0}
.quiz legend{font-weight:600;padding:0;margin-bottom:10px;line-height:1.4;font-size:1.1rem}
.quiz .opts{display:grid;gap:10px}
.quiz .opt{font:inherit;font-size:1.05rem;line-height:1.35;text-align:left;color:var(--cream);background:#241d13;border:1px solid var(--gold-dim);border-radius:6px;min-height:52px;padding:10px 16px;cursor:pointer}
.quiz .opt:hover:not(:disabled){border-color:var(--gold)}
.quiz .opt:disabled{cursor:default}
.quiz .opt.right{background:#1f3a24;border-color:#6fbf73;color:#E8F5E9}
.quiz .opt.wrong{background:#43211c;border-color:#e07a6b;color:#FDE9E5}
.quiz .opt.right:before{content:"\\2713  "}.quiz .opt.wrong:before{content:"\\2717  "}
.quiz .why{margin:10px 0 0;font-size:1rem;line-height:1.55;color:var(--steel)}
.quiz .score{font-weight:600;font-size:1.25rem;margin:20px 0 0;color:var(--gold)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 24px}.chips a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--gold-dim);border-radius:22px;color:var(--cream);text-decoration:none;font-size:1.05rem}.chips a:hover{border-color:var(--gold);color:var(--gold)}
.kicker a{color:var(--gold);text-decoration:underline;text-underline-offset:3px}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}`;

const HEAD = (title, desc, url, extra = "", ogimg = `${SITE}/og-image.png`) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${ogimg}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@TBifford"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${ogimg}">
<link rel="alternate" type="application/rss+xml" title="BiffBifford stories" href="${SITE}/feed.xml">
${FONTS}
<style>${CSS}</style><script src="/alert.js" defer></script><script src="/theme.js" defer></script><script src="/menu.js" defer></script><script src="/newsletter.js" defer></script><script src="/morenav.js" defer></script>${extra}
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7809888324609473" crossorigin="anonymous"></script><script async src="https://www.googletagmanager.com/gtag/js?id=G-C83YWVSKPR"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-C83YWVSKPR");</script></head><body><div class="wrap">
<div class="top"><a href="/index.html">BiffBifford</a><nav><a href="/blog/">Blog</a><a href="/topics/">Topics</a><a href="/quizzes/">Quizzes</a><a href="/memoriam.html">In Memoriam</a><a href="/puzzle.html">Movie Puzzle</a><a href="/challenge.html">Daily Challenge</a><a href="/wheel.html">Wheel</a><a href="/quiz.html">Quiz</a></nav></div>`;

const FOOT = `<div class="foot"><a href="/about.html">About</a> · <a href="/contact.html">Contact</a> · <a href="/privacy.html">Privacy</a> · <a href="/photo-credits/">Photo Credits</a><br>Follow along: <a href="https://x.com/TBifford" target="_blank" rel="noopener">@TBifford on X</a> · <a href="https://www.tiktok.com/@biffbifford" target="_blank" rel="noopener">TikTok</a> · <a href="https://t.me/biffbifford" target="_blank" rel="noopener">Telegram</a> · <a href="/index.html">Home</a></div>
</div></body></html>`;

const files = (await readdir("blog/posts")).filter((f) => f.endsWith(".md")).sort().reverse();
const posts = [];
for (const f of files) posts.push(parse(f, await readFile(`blog/posts/${f}`, "utf8")));
// Newest first. For stories on the same day, a higher "order:" in the front matter goes first.
posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (Number(b.order) || 0) - (Number(a.order) || 0)));


// ---- Topics (browse by tag) ----
const TOPIC_DEFS = {
  holidays: { name: "Holiday movies, specials and songs", intro: "The stories behind the holiday movies, cartoons and songs that come back every December: who made them, what went wrong, and how some of them became traditions only years later." },
  movies: { name: "Classic movies", intro: "True stories from the sets of classic films: the casting surprises, the box-office flops that became favorites, and the people on screen and behind the camera." },
  television: { name: "Classic television", intro: "The stories behind the shows we grew up with, the stars who made them, and the behind-the-scenes decisions that nearly changed everything." },
  animation: { name: "Animated specials and cartoons", intro: "How the classic cartoon specials were drawn, voiced and scored, from stop-motion puppets to hand-painted backgrounds." },
  westerns: { name: "Westerns", intro: "Gunsmoke, The Big Valley and the actors who rode through the golden age of the television Western." },
  recipes: { name: "Depression-era recipes", intro: "Recipes from Grandmother's Thrift Kitchen, a cookbook of 23 Depression-era dishes, each paired with a movie to watch with the meal." },
  "30s": { name: "1930s Hollywood Stories", intro: "Hollywood and the world in the 1930s: the films, the flights and the stars of the Depression years." },
  "40s": { name: "1940s Wartime and Postwar Hollywood Stories", intro: "Wartime and postwar Hollywood: the movies, songs and stars of the 1940s." },
  "60s": { name: "1960s Television and Movie Stories", intro: "The shows, specials and stars of the 1960s, when television became the family's main entertainment." },
  "50s": { name: "1950s Television and Movie Stories", intro: "The golden age of early television and the last great studio-era films: Lucy, Westerns, romances and the stars of the 1950s." },
  "70s": { name: "1970s Television and Movie Stories", intro: "From M*A*S*H to Sanford and Son: the shows, songs and stars of the 1970s." },
  "80s": { name: "1980s Movie and TV Stories", intro: "Movies and television from the 1980s, from holiday comedies to action stars." }
};
const TOPIC_ALIAS = { tv: "television", cookbook: "recipes" };
const tagKey = (t) => { const k = t.trim().toLowerCase(); return TOPIC_ALIAS[k] || k; };
const topicPosts = (k) => posts.filter((p) => (p.tags || "").split(",").some((t) => tagKey(t) === k));
const topicKeys = Object.keys(TOPIC_DEFS).filter((k) => topicPosts(k).length >= 3);
const tagLinks = (tags) => (tags || "The Blog").split(",").map((t) => { const k = tagKey(t); return topicKeys.includes(k) ? `<a href="/topics/${k}.html">${esc(t.trim())}</a>` : k === "tributes" ? `<a href="/memoriam.html">${esc(t.trim())}</a>` : esc(t.trim()); }).join(", ");


function share(p, url, tweet) {
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const tg = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(p.title)}`;
  return `<section class="sharebox" aria-label="Share this story"><h2>Enjoyed this story? Share it.</h2>
<div class="row"><a class="btn" href="${tweet}" target="_blank" rel="noopener">Share on X</a><a class="btn alt" href="${fb}" target="_blank" rel="noopener">Facebook</a><a class="btn alt" href="${tg}" target="_blank" rel="noopener">Telegram</a><button class="btn alt" type="button" data-copy="${url}">Copy link</button></div>
<p class="copied" role="status"></p>
<h2>Follow BiffBifford</h2>
<div class="row"><a class="btn alt" href="https://x.com/TBifford" target="_blank" rel="noopener">X</a><a class="btn alt" href="https://www.tiktok.com/@biffbifford" target="_blank" rel="noopener">TikTok</a><a class="btn alt" href="https://www.youtube.com/@biffbifford" target="_blank" rel="noopener">YouTube</a><a class="btn alt" href="https://t.me/biffbifford" target="_blank" rel="noopener">Telegram channel</a></div>
<div class="row"><a class="btn alt" href="/challenge.html">Play the Daily Challenge</a><a class="btn alt" href="/contact.html">Send a message</a></div></section>
<script>document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){var m=b.closest(".sharebox").querySelector(".copied");function ok(){m.textContent="Link copied."}function no(){m.textContent="Could not copy. Press and hold the page address to copy it."}if(navigator.clipboard){navigator.clipboard.writeText(b.dataset.copy).then(ok,no)}else{no()}})})</script>`;
}

for (const p of posts) {
  const url = `${SITE}/blog/${p.slug}.html`;
  const ogimg = p.image ? `${SITE}${p.image}` : `${SITE}/og-image.png`;
  const ld = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.date, description: p.summary, author: { "@type": "Person", name: "Biff Bifford" }, mainEntityOfPage: url, image: `${ogimg}` })}</script>`;
  const tweet = `https://twitter.com/intent/tweet?text=${encodeURIComponent(p.title)}&url=${encodeURIComponent(url)}`;
  const tagSet = (x) => new Set((x.tags || "").split(",").map((t) => t.trim().toLowerCase()).filter((t) => t && t !== "tributes"));
  const mine = tagSet(p);
  const score = (o) => [...tagSet(o)].filter((t) => mine.has(t)).length;
  const others = posts.filter((o) => o.slug !== p.slug).map((o, i) => ({ o, i, sc: score(o) })).sort((a, b) => b.sc - a.sc || a.i - b.i).slice(0, 3).map((x) => x.o);
  const more = others.length ? `<h2 style="font-family:Fraunces,Georgia,serif;font-size:1.5rem;margin-top:2em">Keep reading</h2>` + others.map((o) => `<a class="card" href="/blog/${o.slug}.html"><p class="meta">${prettyDate(o.date)}</p><h2>${esc(o.title)}</h2><p>${esc(o.summary)}</p></a>`).join("") : "";
  const html = HEAD(`${p.title} | BiffBifford`, p.summary, url, ld, ogimg) +
    `${p.memorial ? `<p class="memorial">In memoriam · ${esc(p.memorial)}</p>` : ""}<p class="kicker">${tagLinks(p.tags)}</p><article><h1>${esc(p.title)}</h1><p class="meta">By Biff Bifford · ${prettyDate(p.date)}</p>\n${md(p.body)}</article>${/^::quiz/m.test(p.body) ? QUIZJS : ""}
${share(p, url, tweet)}${more}` + FOOT;
  await writeFile(`blog/${p.slug}.html`, html);
}

const idx = HEAD("Classic Movie and TV Stories | BiffBifford", "Longer stories behind the classic TV, movies and music on @TBifford.", `${SITE}/blog/`) +
  `<p class="kicker">The Blog</p><h1>The longer story</h1><p class="lede">The posts on X are short. These are the full stories behind them.</p>` +
  (posts.length ? posts.map((p) => `<a class="card" href="/blog/${p.slug}.html"><p class="meta">${p.memorial ? "In memoriam · " : ""}${prettyDate(p.date)}${p.tags ? " · " + esc(p.tags) : ""}</p><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></a>`).join("") : `<p>The first story is on its way.</p>`) + FOOT;
await writeFile("blog/index.html", idx);

// In Memoriam page: every blog story marked with "memorial:" in its front matter.
const mem = posts.filter((p) => p.memorial);
const memHtml = HEAD("In Memoriam | BiffBifford", "Tributes to the performers who made classic film, television and music.", `${SITE}/memoriam.html`) +
  `<p class="kicker">In Memoriam</p><h1>Remembering them</h1><p class="lede">Tributes to the performers who brought us the movies, shows and music we grew up with.</p>` +
  (mem.length ? mem.map((p) => `<a class="card" href="/blog/${p.slug}.html"><p class="meta">${esc(p.memorial)}</p><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></a>`).join("") : `<p>No tributes yet.</p>`) + FOOT;
await writeFile("memoriam.html", memHtml);

await writeFile("data/blog.json", JSON.stringify({ posts: posts.map((p) => ({ title: p.title, slug: p.slug, date: p.date, summary: p.summary, tags: p.tags || "", memorial: p.memorial || "" })) }, null, 1) + "\n");


// ---- Topic pages ----
await mkdir("topics", { recursive: true });
const topicCard = (p) => `<a class="card" href="/blog/${p.slug}.html"><p class="meta">${prettyDate(p.date)}</p><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></a>`;
const chips = (cur) => `<div class="chips" aria-label="Topics">${topicKeys.map((k) => `<a href="/topics/${k}.html"${k === cur ? ' aria-current="page"' : ""}>${esc(TOPIC_DEFS[k].name)}</a>`).join("")}</div>`;
for (const k of topicKeys) {
  const d = TOPIC_DEFS[k], list = topicPosts(k);
  const html = HEAD(`${d.name} | BiffBifford`, `${d.intro} ${list.length} stories.`, `${SITE}/topics/${k}.html`) +
    `<p class="kicker"><a href="/topics/">Topics</a></p><h1>${esc(d.name)}</h1><p class="lede">${esc(d.intro)}</p><p class="meta">${list.length} stories</p>` +
    list.map(topicCard).join("") + `<h2 style="font-family:Fraunces,Georgia,serif;font-size:1.5rem;margin-top:2em">More topics</h2>` + chips(k) +
    `<div class="row"><a class="btn alt" href="/quizzes/">Take a quiz</a><a class="btn alt" href="/blog/">All stories</a></div>` + FOOT;
  await writeFile(`topics/${k}.html`, html);
}
await writeFile("topics/index.html", HEAD("Browse by topic | BiffBifford", "Browse BiffBifford stories by topic: holiday movies, classic television, animation, Westerns, recipes and more.", `${SITE}/topics/`) +
  `<p class="kicker">Topics</p><h1>Browse by topic</h1><p class="lede">Pick a subject and read everything we have on it.</p>` +
  topicKeys.map((k) => `<a class="card" href="/topics/${k}.html"><p class="meta">${topicPosts(k).length} stories</p><h2>${esc(TOPIC_DEFS[k].name)}</h2><p>${esc(TOPIC_DEFS[k].intro)}</p></a>`).join("") +
  `<a class="card" href="/memoriam.html"><p class="meta">${posts.filter((x) => x.memorial).length} stories</p><h2>In Memoriam</h2><p>Tributes to the performers who made classic film, television and music.</p></a>` + FOOT);

// ---- Quizzes (source: quizzes/src/*.md) ----
await mkdir("quizzes/src", { recursive: true });
const qfiles = (await readdir("quizzes/src")).filter((f) => f.endsWith(".md")).sort();
const quizzes = [];
for (const f of qfiles) quizzes.push(parse(f, await readFile(`quizzes/src/${f}`, "utf8")));
quizzes.sort((a, b) => (a.date < b.date ? 1 : -1));
for (const q of quizzes) {
  const url = `${SITE}/quizzes/${q.slug}.html`;
  const ld = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Quiz", name: q.title, description: q.summary, datePublished: q.date, author: { "@type": "Person", name: "Biff Bifford" }, mainEntityOfPage: url })}</script>`;
  const related = posts.filter((p) => (p.tags || "").toLowerCase().includes((q.tags || "").split(",")[0].trim().toLowerCase())).slice(0, 3);
  const html = HEAD(`${q.title} | BiffBifford`, q.summary, url, ld) +
    `<p class="kicker"><a href="/quizzes/">Quizzes</a></p><article><h1>${esc(q.title)}</h1><p class="meta">By Biff Bifford · ${prettyDate(q.date)}</p>\n${md(q.body)}</article>${QUIZJS}` +
    (related.length ? `<h2 style="font-family:Fraunces,Georgia,serif;font-size:1.5rem;margin-top:2em">Read the stories behind the questions</h2>${related.map(topicCard).join("")}` : "") +
    `<div class="row"><a class="btn alt" href="/quizzes/">More quizzes and games</a><a class="btn alt" href="/challenge.html">Daily Challenge</a></div>` + FOOT;
  await writeFile(`quizzes/${q.slug}.html`, html);
}
const GAME_CARDS = [["/challenge.html", "Daily Challenge", "Five new questions every day. Build a streak."], ["/quiz.html", "The Gen-X Hollywood and TV Quiz", "Ten questions that get harder as you go."], ["/arcade.html", "The Arcade", "Speed Round and Sudden Death."], ["/wheel.html", "The Wheel", "Spin for trivia, or for tonight's movie."], ["/puzzle.html", "Movie Puzzle", "Spin the wheel, pick letters, solve the puzzle."]];
await writeFile("quizzes/index.html", HEAD("Classic movie and TV quizzes and games | BiffBifford", "Quizzes and games about classic movies, television and music, with the true stories behind every answer.", `${SITE}/quizzes/`) +
  `<p class="kicker">Quizzes</p><h1>Quizzes and games</h1><p class="lede">Test yourself on classic movies, television and music. Every answer comes with the story behind it.</p>` +
  (quizzes.length ? `<h2 style="font-family:Fraunces,Georgia,serif;font-size:1.5rem;margin-top:1.4em">New quizzes</h2>` + quizzes.map((q) => `<a class="card" href="/quizzes/${q.slug}.html"><p class="meta">${prettyDate(q.date)}</p><h2>${esc(q.title)}</h2><p>${esc(q.summary)}</p></a>`).join("") : "") +
  `<h2 style="font-family:Fraunces,Georgia,serif;font-size:1.5rem;margin-top:1.6em">Games</h2>` + GAME_CARDS.map((g) => `<a class="card" href="${g[0]}"><h2>${g[1]}</h2><p>${g[2]}</p></a>`).join("") + FOOT);


// Fill the home page "Latest stories" cards (static HTML so search engines see real links).
{
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cards = posts.slice(0, 6).map((p) => `      <a class="title-card" href="blog/${p.slug}.html" style="text-decoration:none;color:inherit;display:block"><span class="tag">${esc(p.memorial ? "IN MEMORIAM" : (p.tags || "STORY").split(",")[0].trim().toUpperCase())}</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></a>`).join("\n");
  let home = await readFile("index.html", "utf8");
  home = home.replace(/<!--STORIES-START-->[\s\S]*?<!--STORIES-END-->/, `<!--STORIES-START-->\n${cards}\n<!--STORIES-END-->`);
  await writeFile("index.html", home);
}

// Rewrite the whole sitemap from the HTML pages on disk, so a new home,
// quiz, arcade, or story page is listed the next time this build runs.
const SKIP_DIRS = new Set([".git", ".github", "data", "node_modules", "ops", "scripts"]);
async function htmlPages(dir = ".") {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const rel = dir === "." ? e.name : `${dir}/${e.name}`;
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name) || rel === "blog/posts") continue;
      out.push(...await htmlPages(rel));
    } else if (e.name.endsWith(".html")) out.push(rel);
  }
  return out;
}
function pageUrl(rel) {
  if (rel === "index.html") return `${SITE}/`;
  if (rel.endsWith("/index.html")) return `${SITE}/${rel.slice(0, -"index.html".length)}`;
  return `${SITE}/${rel}`;
}
function sitemapXml(files, posts) {
  const preferred = ["index.html", "quiz.html", "arcade.html", "wheel.html", "challenge.html", "puzzle.html", "about.html", "classic-movies.html", "this-day.html", "cookbook.html", "shop.html", "contact.html", "privacy.html", "blog/index.html", "topics/index.html", "quizzes/index.html", "memoriam.html"];
  const have = new Set(files);
  const ordered = preferred.filter((f) => have.has(f));
  const rest = files.filter((f) => !ordered.includes(f));
  const dated = new Map(posts.map((p) => [`blog/${p.slug}.html`, p.date]));
  const stories = rest.filter((f) => f.startsWith("blog/")).sort((a, b) => {
    const da = dated.get(a) || "", db = dated.get(b) || "";
    if (da !== db) return da < db ? 1 : -1;
    return a < b ? -1 : 1;
  });
  const other = rest.filter((f) => !f.startsWith("blog/")).sort();
  const urls = [...ordered, ...other, ...stories].map((f) => pageUrl(f));
  const lastmod = new Map(posts.map((p) => [pageUrl(`blog/${p.slug}.html`), p.date]));
  const body = urls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>${lastmod.has(u) ? `\n    <lastmod>${lastmod.get(u)}</lastmod>` : ""}\n  </url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
const pages = await htmlPages();
await writeFile("sitemap.xml", sitemapXml(pages, posts));

// RSS feed of the stories (helps search engines, readers and a future email tool find new posts).
const rssItems = [...posts].map((p) =>
  `    <item>\n      <title>${esc(p.title)}</title>\n      <link>${SITE}/blog/${p.slug}.html</link>\n      <guid>${SITE}/blog/${p.slug}.html</guid>\n      <pubDate>${new Date(p.date + "T12:00:00Z").toUTCString()}</pubDate>\n      <description>${esc(p.summary)}</description>\n    </item>`).join("\n");
await writeFile("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>BiffBifford: stories behind classic TV, movies and music</title>\n    <link>${SITE}/blog/</link>\n    <description>Longer stories behind the classic TV, movies and music on @TBifford.</description>\n    <language>en-us</language>\n${rssItems}\n  </channel>\n</rss>\n`);
console.log(`Built ${posts.length} post(s); ${pages.length} pages in sitemap.xml.`);

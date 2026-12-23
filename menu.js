/* Site menu. Adds one big "Menu" button to the top bar of every page. */
(function () {
  var GROUPS = [
    { h: "Stories", l: [["Blog: all stories", "/blog/"], ["Browse by topic", "/topics/"], ["In Memoriam", "/memoriam.html"], ["Christmas at the movies", "/blog/christmas-vacation.html"], ["The cookbook", "/cookbook.html"], ["Christmas gift shelf", "/shop.html"], ["Subscribe by RSS", "/feed.xml"]] },
    { h: "Play", l: [["Quizzes and games", "/quizzes/"], ["Christmas movies and TV quiz", "/quizzes/classic-christmas-tv-movies-quiz.html"], ["Daily Challenge", "/challenge.html"], ["Movie Puzzle", "/puzzle.html"], ["The Wheel", "/wheel.html"], ["The Quiz", "/quiz.html"], ["The Arcade", "/arcade.html"]] },
    { h: "Watch", l: [["Clark Gable documentary", "/#video"], ["Amelia Earhart video", "/#amelia"], ["Free classic movies", "/classic-movies.html"], ["This day in history", "/this-day.html"], ["Trailers", "/#screening"], ["The Wire", "/#wire"]] },
    { h: "Follow", l: [["X: @TBifford", "https://x.com/TBifford"], ["TikTok: @biffbifford", "https://www.tiktok.com/@biffbifford"], ["YouTube: @biffbifford", "https://www.youtube.com/@biffbifford"], ["Facebook Page", "https://www.facebook.com/profile.php?id=61596560144211"], ["Telegram channel", "https://t.me/biffbifford"]] },
    { h: "About", l: [["About BiffBifford", "/about.html"], ["Contact", "/contact.html"], ["Privacy", "/privacy.html"]] }
  ];
  function go() {
    if (document.getElementById("bb-menu-btn")) return;
    var host = document.querySelector("nav .wrap") || document.querySelector(".top") || document.querySelector(".topbar");
    if (!host) return;
    var st = document.createElement("style");
    st.textContent =
      "#bb-menu-btn{font:600 1.05rem 'Work Sans',system-ui,sans-serif;color:#15120D;background:#C9A036;border:0;border-radius:4px;min-height:44px;padding:0 18px;cursor:pointer;margin-left:14px;flex:none}" +
      "#bb-menu-btn:hover{background:#E0B84A}#bb-menu-btn:focus-visible{outline:3px solid #fff;outline-offset:3px}" +
      "#bb-menu{position:fixed;inset:0;z-index:9999;background:#1b1b20;color:#EDE3CC;overflow:auto;font-family:'Work Sans',system-ui,sans-serif;padding:20px 22px 60px}" +
      "#bb-menu[hidden]{display:none}#bb-menu .in{max-width:1000px;margin:0 auto}" +
      "#bb-menu .bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}" +
      "#bb-menu .bar b{font-family:'Fraunces',Georgia,serif;font-size:1.6rem;color:#F5EEDD}" +
      "#bb-menu .x{font:600 1.05rem 'Work Sans',sans-serif;background:transparent;color:#EDE3CC;border:2px solid #8A6F27;border-radius:4px;min-height:44px;padding:0 18px;cursor:pointer}" +
      "#bb-menu .grid{display:grid;gap:26px 40px;grid-template-columns:1fr}@media(min-width:760px){#bb-menu .grid{grid-template-columns:repeat(3,1fr)}}" +
      "#bb-menu h2{font-family:'Fraunces',Georgia,serif;font-size:1.7rem;margin:0 0 6px;color:#C9A036;border-bottom:2px solid #C9A036;padding-bottom:8px}" +
      "#bb-menu a{display:block;color:#F5EEDD;text-decoration:none;font-size:1.2rem;line-height:1.3;padding:13px 2px;min-height:48px;border-bottom:1px solid rgba(237,227,204,.14)}" +
      "#bb-menu a:hover{color:#E0B84A}#bb-menu a:focus-visible,#bb-menu .x:focus-visible{outline:3px solid #fff;outline-offset:2px}";
    document.head.appendChild(st);
    var btn = document.createElement("button");
    btn.id = "bb-menu-btn"; btn.type = "button"; btn.textContent = "☰ Menu";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "bb-menu");
    host.appendChild(btn);
    var m = document.createElement("div");
    m.id = "bb-menu"; m.hidden = true; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Site menu");
    var html = '<div class="in"><div class="bar"><b>BiffBifford</b><button class="x" type="button">Close</button></div><div class="grid">';
    GROUPS.forEach(function (g) {
      html += "<div><h2>" + g.h + "</h2>";
      g.l.forEach(function (x) { html += '<a href="' + x[1] + '"' + (x[1].indexOf("http") === 0 ? ' target="_blank" rel="noopener"' : "") + ">" + x[0] + "</a>"; });
      html += "</div>";
    });
    m.innerHTML = html + "</div></div>";
    document.body.appendChild(m);
    function open(o) { m.hidden = !o; btn.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; if (o) m.querySelector(".x").focus(); else btn.focus(); }
    btn.addEventListener("click", function () { open(true); });
    m.querySelector(".x").addEventListener("click", function () { open(false); });
    m.addEventListener("click", function (e) { if (e.target.tagName === "A") open(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !m.hidden) open(false); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();

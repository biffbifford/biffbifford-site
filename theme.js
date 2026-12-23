/* Seasonal theme loader. Thanksgiving look in November, Christmas look in December.
   Preview with ?theme=thanksgiving or ?theme=christmas, and force off with ?theme=off. */
(function () {
  var q = (location.search.match(/[?&]theme=([a-z]+)/) || [])[1];
  var now = new Date();
  var xmas = q === "christmas" || (q !== "off" && q !== "thanksgiving" && now.getMonth() === 11 && now.getDate() <= 26);
  var ny = q === "newyear" || (q !== "off" && q !== "christmas" && q !== "thanksgiving" && ((now.getMonth() === 11 && now.getDate() >= 27) || (now.getMonth() === 0 && now.getDate() <= 1)));
  var on = xmas || ny || q === "thanksgiving" || (q !== "off" && now.getMonth() === 10); // November
  if (!on) return;
  var l = document.createElement("link");
  l.rel = "stylesheet"; l.href = ny ? "/theme-newyear.css" : xmas ? "/theme-christmas.css" : "/theme-thanksgiving.css"; document.head.appendChild(l);
  function build() {
    // garland under the first top bar
    var host = document.querySelector("nav") || document.querySelector(".top") || document.querySelector(".topbar");
    if (host && !document.querySelector(".bb-garland")) {
      var g = document.createElement("div"); g.className = "bb-garland"; g.setAttribute("aria-hidden", "true");
      host.parentNode.insertBefore(g, host.nextSibling);
    }
    // ribbon until the day after Thanksgiving (Nov 26, 2026)
    var home = document.getElementById("feature") || document.getElementById("top");
    if (home && ny) {
      var n = document.createElement("div"); n.className = "bb-ribbon";
      var jan1 = now.getMonth() === 0;
      n.innerHTML = jan1 ? "<span>🎆 Happy New Year from all of us at BiffBifford.</span>" : "<span>🎆 New Year's Eve is Thursday, December 31. Here's to a year of classic movies and TV.</span>";
      var g3 = document.querySelector(".bb-garland");
      (g3 || host).parentNode.insertBefore(n, g3 ? g3.nextSibling : host.nextSibling);
    } else if (home && xmas) {
      var x = document.createElement("div"); x.className = "bb-ribbon";
      var d = now.getDate();
      x.innerHTML = (now.getMonth() === 11 && d >= 25) ? "<span>🎄 Merry Christmas from all of us at BiffBifford.</span>" : "<span>🎄 Christmas is Friday, December 25. Pull up a chair by the fire.</span>";
      var g2 = document.querySelector(".bb-garland");
      (g2 || host).parentNode.insertBefore(x, g2 ? g2.nextSibling : host.nextSibling);
    } else if (home && now.getFullYear() === 2026 && (now.getMonth() === 10 && now.getDate() <= 26 || q === "thanksgiving")) {
      var r = document.createElement("div"); r.className = "bb-ribbon";
      r.innerHTML = (now.getMonth() === 10 && now.getDate() === 26) ? "<span>🦃 Happy Thanksgiving from all of us at BiffBifford.</span>" : "<span>🦃 Thanksgiving is Thursday, November 26. Pull up a chair.</span>";
      var gg = document.querySelector(".bb-garland");
      (gg || host).parentNode.insertBefore(r, gg ? gg.nextSibling : host.nextSibling);
    }
    // falling leaves
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var box = document.createElement("div"); box.className = "bb-leaves"; box.setAttribute("aria-hidden", "true");
      var cols = ["B5471F", "E4A23C", "C8602A", "8A4B1C"];
      for (var i = 0; i < (ny ? 14 : xmas ? 12 : 7); i++) {
        var s = document.createElement("span"); s.className = "bb-leaf";
        var c = cols[i % cols.length];
        if (!xmas) s.style.backgroundImage = "url(\"data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'><path d='M13 2c8 5 11 13 0 22C2 15 5 7 13 2z' fill='#" + c + "'/><path d='M13 6v18' stroke='#17100A' stroke-opacity='.35' stroke-width='1.2'/></svg>") + "\")";
        s.style.left = (xmas || ny ? 4 + i * 8 : 6 + i * 14) + "%"; s.style.animationDuration = (16 + i * 3) + "s"; s.style.animationDelay = (-i * 4) + "s";
        box.appendChild(s);
      }
      document.body.appendChild(box);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();

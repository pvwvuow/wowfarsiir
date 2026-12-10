/* wowfarsi visit counter (10 Dec 2026, the owner: "add visit stats to the site").
   One row per page view on the site's Supabase (supabase/wowfa_stats.sql, function wowfa_hit).
   No cookie, no IP, no fingerprint: only the page path, the referring site (host name only),
   phone / tablet / desktop, and a random 12-letter id kept in localStorage so a returning
   visitor is counted once. Bots, other hosts and anyone who opened ?nostats=1 (or the stats
   page) are never counted. Loaded on every page by nav-menu.js. */
(function () {
  "use strict";
  if (window.__wfStats) return;
  window.__wfStats = 1;
  var U = "https://cxwgcilnbvqefdrzbjfz.supabase.co";
  var K = "sb_publishable_WOr8qcrLZJLFAmeumvfzHw_b1KQg2ZH";
  var ua = navigator.userAgent || "";
  if (navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|telegrambot|whatsapp/i.test(ua)) return;
  if (!/(^|\.)wowfarsi\.ir$/.test(location.hostname)) return;
  var ls = null;
  try { ls = window.localStorage; } catch (e) { ls = null; }
  try {
    if (/[?&]nostats=1(?:&|$)/.test(location.search) && ls) ls.setItem("wf-nostats", "1");
    if (/[?&]nostats=0(?:&|$)/.test(location.search) && ls) ls.removeItem("wf-nostats");
    if (ls && ls.getItem("wf-nostats") === "1") return;
  } catch (e) { /* storage blocked: count anyway */ }

  var v = "", fresh = false;
  try { v = (ls && ls.getItem("wf-vid")) || ""; } catch (e) { v = ""; }
  if (!/^[a-z0-9]{12}$/.test(v)) {
    var abc = "abcdefghijklmnopqrstuvwxyz0123456789", b = new Uint8Array(12), i;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (i = 0; i < 12; i++) b[i] = Math.floor(Math.random() * 256);
    v = "";
    for (i = 0; i < 12; i++) v += abc.charAt(b[i] % 36);
    fresh = true;
    try { if (ls) ls.setItem("wf-vid", v); } catch (e) { /* counted as new every time */ }
  }
  var p = location.pathname.replace(/\/index\.html$/, "/") || "/";
  var id = null;
  try { id = new URLSearchParams(location.search).get("id"); } catch (e) { id = null; }
  if (id && /^\d{1,9}$/.test(id)) p += "?id=" + id;
  var r = "";
  try {
    if (document.referrer) {
      var h = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (h && !/(^|\.)wowfarsi\.ir$/.test(h)) r = h.slice(0, 100);
    }
  } catch (e) { r = ""; }
  var d = /iPad|Tablet/i.test(ua) ? "t" : (/Mobi|Android|iPhone/i.test(ua) ? "m" : "d");

  function send() {
    try {
      fetch(U + "/rest/v1/rpc/wowfa_hit", {
        method: "POST",
        keepalive: true,
        headers: { apikey: K, "Content-Type": "application/json" },
        body: JSON.stringify({ p: p.slice(0, 200), r: r, v: v, d: d, n: fresh })
      }).catch(function () { /* Supabase not reachable (filter): not counted */ });
    } catch (e) { /* old browser */ }
  }
  if (document.visibilityState === "prerender") {
    document.addEventListener("visibilitychange", function f() {
      if (document.visibilityState === "prerender") return;
      document.removeEventListener("visibilitychange", f);
      send();
    });
  } else {
    setTimeout(send, 600);
  }
})();

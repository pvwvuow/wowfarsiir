/* wowfarsi: dub.html, one audio at a time. English = the game's own sound from the public CDN, Persian = our clip (wowfarsi-addon CDN). */
"use strict";
(function () {
  var EN = "https://wow.zamimg.com/wowsounds/";
  var FA = "https://cdn.jsdelivr.net/gh/pvwvuow/wowfarsi-addon@main/screenshots/fa-";
  var audio = null, cur = null;
  var status = document.getElementById("dub-status");
  function say(t) { if (status) status.textContent = t || ""; }
  function stop() {
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (cur) { cur.classList.remove("is-play"); cur = null; }
  }
  function play(btn) {
    if (cur === btn) { stop(); say(""); return; }
    stop();
    var fa = btn.getAttribute("data-lang") === "fa";
    var id = btn.getAttribute(fa ? "data-fa" : "data-en");
    var a = new Audio(fa ? FA + id + ".mp3" : EN + id);
    audio = a; cur = btn;
    btn.classList.remove("is-err");
    btn.classList.add("is-play");
    say(fa ? "در حال پخش: فارسی" : "در حال پخش: صدای اصلی بازی (انگلیسی)");
    a.addEventListener("ended", function () { if (cur === btn) { stop(); say(""); } });
    a.addEventListener("error", function () {
      if (cur === btn) { stop(); }
      btn.classList.add("is-err");
      say(fa ? "این نمونه بارگذاری نشد." : "صدای انگلیسی از CDN بارگذاری نشد، یک بار دیگر بزن.");
    });
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* autoplay or error: the error event reports it */ });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".dub-btn") : null;
    if (b) play(b);
  });
})();

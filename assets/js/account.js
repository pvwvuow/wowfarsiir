/* wowfarsi account page (account.html): sign in, sign up and the player's panel
   (profile, rank, own reports with their result, settings). Needs wf-account.js + leaderboard.js. */
(function () {
  "use strict";
  var A = window.WFACC;
  var $ = function (id) { return document.getElementById(id); };
  if (!A) return;
  var el = A.el, faNum = A.faNum;
  var KIND = { bug: "باگ / مشکل", wrong: "ترجمهٔ غلط", missing: "متن انگلیسی مانده", idea: "پیشنهاد", other: "سایر" };

  function msg(id, text, cls) {
    var m = $(id);
    if (!m) return;
    m.textContent = text || "";
    m.className = "ac-msg" + (cls ? " " + cls : "");
  }
  function busy(btn, on) {
    if (!btn) return;
    btn.disabled = !!on;
    if (on) { btn.dataset.t = btn.textContent; btn.textContent = "صبر کن…"; }
    else if (btn.dataset.t) { btn.textContent = btn.dataset.t; }
  }
  function show(id, on) { var e = $(id); if (e) e.classList.toggle("ac-hide", !on); }

  if (!A.on) {
    show("ac-off", true);
    return;
  }

  /* ------------------------------------------------------------ password helpers */
  Array.prototype.forEach.call(document.querySelectorAll("[data-eye]"), function (b) {
    b.addEventListener("click", function () {
      var i = $(b.getAttribute("data-eye"));
      if (!i) return;
      var on = i.type === "password";
      i.type = on ? "text" : "password";
      b.textContent = on ? "پنهان" : "نمایش";
    });
  });
  function strength(p) {
    var s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return Math.min(4, s);
  }
  function meter(input, bar) {
    if (!input || !bar) return;
    input.addEventListener("input", function () {
      var s = strength(input.value), c = ["#ff6b5e", "#ff9f43", "#ffd24a", "#9fe39f", "#4cd964"][s];
      bar.style.width = (input.value ? 20 + s * 20 : 0) + "%";
      bar.style.background = c;
    });
  }
  meter($("su-pass"), $("su-meter"));
  meter($("pw-new"), $("pw-meter"));

  /* ------------------------------------------------------------ tabs */
  function tab(name) {
    ["in", "up"].forEach(function (t) {
      var b = $("tab-" + t);
      if (b) b.setAttribute("aria-selected", t === name ? "true" : "false");
      show("pane-" + t, t === name);
    });
    msg("in-msg", "");
    msg("up-msg", "");
  }
  $("tab-in").addEventListener("click", function () { tab("in"); });
  $("tab-up").addEventListener("click", function () { tab("up"); });
  if (/[?&#]signup\b/.test(location.search + location.hash)) tab("up");

  /* the username field: lower-case, live check */
  var suUser = $("su-user"), takenT = null;
  suUser.addEventListener("input", function () {
    var v = suUser.value.toLowerCase().replace(/\s+/g, "");
    if (v !== suUser.value) suUser.value = v;
    clearTimeout(takenT);
    suUser.classList.remove("bad");
    msg("su-user-msg", "");
    if (!v) return;
    if (!A.validUser(v)) {
      suUser.classList.add("bad");
      msg("su-user-msg", A.ERR.badUser, "err");
      return;
    }
    takenT = setTimeout(function () {
      A.usernameTaken(v).then(function (t) {
        if (suUser.value !== v) return;
        if (t === true) { suUser.classList.add("bad"); msg("su-user-msg", A.ERR.taken, "err"); }
        else msg("su-user-msg", "✓ آزاد است", "ok");
      }, function () { /* checked again on submit */ });
    }, 450);
  });

  /* ------------------------------------------------------------ sign in / up */
  $("in-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("in-go");
    if (btn.disabled) return;
    var u = $("in-user").value, p = $("in-pass").value;
    if (!u.trim() || !p) { msg("in-msg", "نام کاربری و رمز را بنویس.", "err"); return; }
    busy(btn, true);
    msg("in-msg", "");
    A.signIn(u, p).then(function () {
      $("in-pass").value = "";
      next();
    }, function (err) {
      msg("in-msg", err.message, "err");
    }).then(function () { busy(btn, false); });
  });

  $("up-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("up-go");
    if (btn.disabled) return;
    var u = A.cleanUser(suUser.value), d = $("su-name").value, p = $("su-pass").value, p2 = $("su-pass2").value;
    if (!A.validUser(u)) { msg("up-msg", A.ERR.badUser, "err"); suUser.focus(); return; }
    if (!A.validPass(p)) { msg("up-msg", A.ERR.badPass, "err"); $("su-pass").focus(); return; }
    if (p !== p2) { msg("up-msg", "رمز و تکرارش یکی نیستند.", "err"); $("su-pass2").focus(); return; }
    if (!$("su-rules").checked) { msg("up-msg", "اول قوانین را بخوان و تیکش را بزن.", "err"); return; }
    busy(btn, true);
    msg("up-msg", "");
    A.signUp(u, p, d, $("su-board").checked).then(function () {
      $("su-pass").value = "";
      $("su-pass2").value = "";
      next();
    }, function (err) {
      msg("up-msg", err.message, "err");
    }).then(function () { busy(btn, false); });
  });

  /* back to the page that sent the player here (only our own pages) */
  function next() {
    var m = /[?&]next=([^&#]+)/.exec(location.search);
    var to = m ? decodeURIComponent(m[1]) : "";
    if (/^[a-z0-9_-]+\.html(?:[?#][^\s]*)?$/i.test(to)) { location.href = A.base + to; return; }
    paint();
  }

  /* ------------------------------------------------------------ the panel */
  var loaded = null;

  function paint() {
    var s = A.session();
    show("ac-guest", !s);
    show("ac-panel", !!s);
    if (!s) { loaded = null; return; }
    if (loaded === s.uid) return;
    loaded = s.uid;
    msg("pn-msg", "");
    $("pn-name").textContent = s.name || s.username;
    $("pn-user").textContent = "@" + s.username;
    $("pn-av").textContent = A.initial(s.name || s.username);

    Promise.all([A.profile(), A.myReports(), A.credits()]).then(function (res) {
      var p = res[0], reps = res[1] || [], by = res[2] || {};
      $("pn-name").textContent = p.display_name;
      $("pn-av").textContent = A.initial(p.display_name);
      $("pn-join").textContent = "عضو از " + A.jdate(p.created_at);
      $("set-name").value = p.display_name;
      $("set-board").checked = !!p.show_on_board;

      var fixes = 0, helped = 0;
      var rows = reps.map(function (r) {
        var st = A.state(r, by);
        if (st.kind === "fixed") { fixes += st.n; helped += 1; }
        return { r: r, st: st };
      });
      $("st-sent").textContent = faNum(reps.length);
      $("st-help").textContent = faNum(helped);
      $("st-fix").textContent = faNum(fixes);
      $("st-rate").textContent = reps.length ? faNum(Math.round(100 * helped / reps.length)) + "٪" : "–";

      var t = A.tier(fixes), nx = A.nextTier(fixes);
      var tierEl = $("pn-tier");
      tierEl.textContent = t.name;
      tierEl.style.color = t.color;
      $("pn-av").style.setProperty("--tier", t.color);
      if (nx) {
        var prev = t.min, pct = Math.max(3, Math.round(100 * (fixes - prev) / (nx.min - prev)));
        $("pn-next-t").textContent = faNum(nx.min - fixes) + " اصلاح دیگر تا " + nx.name;
        $("pn-next-bar").style.width = pct + "%";
        show("pn-next", true);
      } else {
        show("pn-next", false);
      }

      var list = $("pn-reps");
      list.textContent = "";
      if (!rows.length) {
        var e = el("p", "ac-empty", "هنوز گزارشی با این اکانت نفرستاده‌ای. ");
        var a = el("a", "", "اولین گزارشت را بفرست");
        a.href = A.base + "report.html";
        e.appendChild(a);
        list.appendChild(e);
      }
      rows.forEach(function (x) {
        var r = x.r, st = x.st, card = el("div", "ac-rep");
        card.appendChild(el("span", "ac-rk", KIND[r.kind] || KIND.other));
        card.appendChild(el("span", "ac-rs", r.summary || "(بدون توضیح)"));
        card.appendChild(el("span", "ac-rm", A.jdate(r.created_at) + (r.build ? " · " + r.build : "") + " · " + r.id));
        var pill = el("span", "ac-pill " + st.kind,
          st.kind === "fixed" ? "✓ " + faNum(st.n) + " خط درست شد" :
          st.kind === "seen" ? "بررسی شد" : "در صف بررسی");
        var sc = el("span", "ac-st");
        sc.appendChild(pill);
        card.appendChild(sc);
        list.appendChild(card);
      });

      $("pn-rank").textContent = "–";
      $("pn-rank-of").textContent = "";
      WFLB.render($("pn-board"), {
        top: 10,
        onData: function (b) {
          var me = b.list.filter(function (u) { return u.username === p.username; })[0];
          if (me) {
            $("pn-rank").textContent = "#" + faNum(me.rank);
            $("pn-rank-of").textContent = "از " + faNum(b.list.length) + " بازیکن";
          } else {
            $("pn-rank-of").textContent = p.show_on_board ? "بعد از اولین اصلاح" : "در لیدربرد پنهانی";
          }
        }
      });
    }, function (err) {
      loaded = null;
      msg("pn-msg", err.message, "err");
      if (!A.session()) paint();
    });
  }

  /* ------------------------------------------------------------ settings */
  $("set-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("set-go");
    if (btn.disabled) return;
    busy(btn, true);
    A.updateProfile({ display_name: $("set-name").value, show_on_board: $("set-board").checked }).then(function (p) {
      msg("set-msg", "✓ ذخیره شد.", "ok");
      if (p) { $("pn-name").textContent = p.display_name; $("pn-av").textContent = A.initial(p.display_name); }
      loaded = null;
      paint();
    }, function (err) { msg("set-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  $("pw-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("pw-go");
    if (btn.disabled) return;
    var cur = $("pw-cur").value, n1 = $("pw-new").value, n2 = $("pw-new2").value;
    if (!cur) { msg("pw-msg", "رمز فعلی را بنویس.", "err"); return; }
    if (!A.validPass(n1)) { msg("pw-msg", A.ERR.badPass, "err"); return; }
    if (n1 !== n2) { msg("pw-msg", "رمز تازه و تکرارش یکی نیستند.", "err"); return; }
    if (n1 === cur) { msg("pw-msg", "رمز تازه با رمز فعلی یکی است.", "err"); return; }
    busy(btn, true);
    A.changePassword(cur, n1).then(function () {
      ["pw-cur", "pw-new", "pw-new2"].forEach(function (id) { $(id).value = ""; });
      $("pw-meter").style.width = "0";
      msg("pw-msg", "✓ رمز عوض شد.", "ok");
    }, function (err) { msg("pw-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  $("out-go").addEventListener("click", function () {
    A.signOut().then(function () { tab("in"); paint(); });
  });

  $("del-go").addEventListener("click", function () {
    var s = A.session(), btn = this;
    if (!s || btn.disabled) return;
    var typed = $("del-confirm").value.trim().toLowerCase();
    if (typed !== s.username) {
      msg("del-msg", "برای پاک کردن، نام کاربری‌ات (" + s.username + ") را دقیق بنویس.", "err");
      return;
    }
    busy(btn, true);
    A.deleteMe().then(function () {
      msg("del-msg", "");
      tab("up");
      paint();
      msg("up-msg", "اکانتت و همهٔ گزارش‌های ثبت‌شده‌اش پاک شد.", "ok");
    }, function (err) { msg("del-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  A.onChange(function () { paint(); });
  paint();
})();

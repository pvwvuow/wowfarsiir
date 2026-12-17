/* wowfarsi account page v2 (account.html): sign in / sign up box and the player's panel
   (overview, my reports, leaderboard, settings; #reports #board #settings open a section).
   Needs wf-account.js + leaderboard.js. */
(function () {
  "use strict";
  var A = window.WFACC;
  var $ = function (id) { return document.getElementById(id); };
  if (!A) return;
  var el = A.el, faNum = A.faNum;
  var KIND = { bug: "باگ", wrong: "ترجمهٔ غلط", missing: "انگلیسی مانده", idea: "پیشنهاد", other: "سایر" };
  var TEAM_NAME = "تیم ووفارسی";
  function teamAvatar(cls) {
    var s = el("span", (cls || "tk-av") + " team-av");
    var img = document.createElement("img");
    img.src = "assets/img/logo.webp"; img.alt = "لوگوی " + TEAM_NAME; img.loading = "lazy";
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
    img.onerror = function () { s.textContent = "و"; };
    s.appendChild(img);
    return s;
  }
  function senderAvatar(fromOwner, cls) {
    return fromOwner ? teamAvatar(cls) : A.avatarEl(A.session() && (A.session().name || A.session().username), myAvatar, cls);
  }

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
  function each(sel, f) { Array.prototype.forEach.call(document.querySelectorAll(sel), f); }

  if (!A.on) {
    show("ac-off", true);
    return;
  }

  /* ------------------------------------------------------------ password helpers */
  each("[data-eye]", function (b) {
    b.addEventListener("click", function () {
      var i = $(b.getAttribute("data-eye"));
      if (!i) return;
      var on = i.type === "password";
      i.type = on ? "text" : "password";
      b.classList.toggle("on", on);
      b.setAttribute("aria-label", on ? "پنهان کردن رمز" : "نمایش رمز");
    });
  });
  function strength(p) {
    var s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    if (p.length < 8) s = 0;
    return Math.min(4, s);
  }
  var METER_C = ["#ff6b5e", "#ff9f43", "#ffd24a", "#9fe39f", "#4cd964"];
  var METER_T = ["کوتاه است", "ضعیف", "متوسط", "خوب", "قوی"];
  function meterReset(bar, label) {
    if (bar) bar.style.width = "0";
    if (label) label.textContent = "دست‌کم ۸ نویسه";
  }
  function meter(input, bar, label) {
    if (!input || !bar) return;
    input.addEventListener("input", function () {
      var v = input.value, s = strength(v);
      if (!v) { meterReset(bar, label); return; }
      bar.style.width = (v.length < 8 ? 12 : 25 + s * 18.75) + "%";
      bar.style.background = METER_C[s];
      if (label) label.textContent = METER_T[s];
    });
  }
  meter($("su-pass"), $("su-meter"), $("su-meter-t"));
  meter($("pw-new"), $("pw-meter"), $("pw-meter-t"));

  /* ------------------------------------------------------------ sign in / sign up tabs */
  var TXT = {
    "in": ["ورود به حساب", "گزارش‌هایت را دنبال کن و جایت را در لیدربرد ببین."],
    up: ["ساخت حساب تازه", "فقط یک نام کاربری و یک رمز. ایمیل نمی‌خواهیم."]
  };
  function tab(name) {
    ["in", "up"].forEach(function (t) {
      var b = $("tab-" + t);
      if (b) b.setAttribute("aria-selected", t === name ? "true" : "false");
      show("pane-" + t, t === name);
    });
    $("ac-title").textContent = TXT[name][0];
    $("ac-sub").textContent = TXT[name][1];
    msg("in-msg", "");
    msg("up-msg", "");
  }
  $("tab-in").addEventListener("click", function () { tab("in"); $("in-user").focus(); });
  $("tab-up").addEventListener("click", function () { tab("up"); $("su-user").focus(); });
  if (/[?&#]signup\b/.test(location.search + location.hash)) tab("up");

  /* username: lower-case, live check */
  var suUser = $("su-user"), takenT = null, userHint = $("su-user-msg").textContent;
  function hint(text, cls) {
    var h = $("su-user-msg");
    h.textContent = text;
    h.className = "ac-hint" + (cls ? " " + cls : "");
  }
  suUser.addEventListener("input", function () {
    var v = suUser.value.toLowerCase().replace(/\s+/g, "");
    if (v !== suUser.value) suUser.value = v;
    clearTimeout(takenT);
    suUser.classList.remove("bad");
    if (!v) { hint(userHint); return; }
    if (!A.validUser(v)) {
      suUser.classList.add("bad");
      hint(A.ERR.badUser, "err");
      return;
    }
    hint("در حال بررسی…");
    takenT = setTimeout(function () {
      A.usernameTaken(v).then(function (t) {
        if (suUser.value !== v) return;
        if (t === true) { suUser.classList.add("bad"); hint(A.ERR.taken, "err"); }
        else hint("✓ این نام آزاد است", "ok");
      }, function () { if (suUser.value === v) hint(userHint); });
    }, 450);
  });

  $("pane-in").addEventListener("submit", function (e) {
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

  $("pane-up").addEventListener("submit", function (e) {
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
      meterReset($("su-meter"), $("su-meter-t"));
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

  /* ------------------------------------------------------------ panel sections */
  var PANES = { home: "", reps: "reports", inbox: "inbox", board: "board", set: "settings" };
  function paneFromHash() {
    var h = location.hash.replace("#", "");
    for (var k in PANES) if (PANES[k] && PANES[k] === h) return k;
    return "home";
  }
  function go(name, push) {
    if (!PANES.hasOwnProperty(name)) name = "home";
    each(".pn-nav [data-go]", function (b) { b.setAttribute("aria-selected", b.getAttribute("data-go") === name ? "true" : "false"); });
    Object.keys(PANES).forEach(function (k) { show("pv-" + k, k === name); });
    if (name === "inbox") openInbox();
    if (push !== false && window.history && history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search + (PANES[name] ? "#" + PANES[name] : ""));
    }
    if (push !== false) {
      var p = $("ac-panel");
      if (p && p.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  each("[data-go]", function (b) {
    b.addEventListener("click", function () { go(b.getAttribute("data-go")); });
  });
  window.addEventListener("hashchange", function () { go(paneFromHash(), false); });

  /* report filter */
  var filter = "all", rows = [];
  each(".pn-filter [data-f]", function (b) {
    b.addEventListener("click", function () {
      filter = b.getAttribute("data-f");
      each(".pn-filter [data-f]", function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      drawReps();
    });
  });

  function repItem(x) {
    var r = x.r, st = x.st, it = el("div", "rpi");
    it.appendChild(el("div", "rpi-s", r.summary || "(بدون توضیح)"));
    var m = el("div", "rpi-m");
    var k = KIND[r.kind] ? r.kind : "other";
    m.appendChild(el("span", "rpi-k k-" + k, KIND[k]));
    m.appendChild(el("span", "", A.jdate(r.created_at)));
    if (r.build) m.appendChild(el("span", "ltr", r.build));
    m.appendChild(el("span", "ltr", "#" + r.id));
    it.appendChild(m);
    var sc = el("div", "rpi-st");
    sc.appendChild(el("span", "ac-pill " + st.kind,
      st.kind === "fixed" ? faNum(st.n) + " خط درست شد" :
      st.kind === "seen" ? "بررسی شد" : "در صف بررسی"));
    if (x.fresh) {
      var nw = el("span", "rpi-new", "\u062a\u0627\u0632\u0647");
      nw.style.cssText = "display:inline-block;margin-inline-start:.6rem;padding:0 .4rem;border:1px solid rgba(240,199,94,.55);color:#f6e0a3;font-size:.68rem;font-weight:800;line-height:1.5";
      sc.appendChild(nw);
    }
    it.appendChild(sc);
    if (x.thread) it.appendChild(threadBox(x));
    return it;
  }
  /* the private conversation under a report: the owner's answers and mine.
     x.thread is null while the replies table does not exist yet, then no box at all. */
  function threadBox(x) {
    var box = el("div", "rpi-th");
    var list = el("div", "rpi-th-list");
    function draw() {
      list.textContent = "";
      if (!x.thread.length) {
        list.appendChild(el("p", "rpi-th-empty", "هنوز پیامی ردوبدل نشده. اگر چیزی هست، همین‌جا بنویس."));
      }
      x.thread.forEach(function (m) {
        var row = el("div", "rpi-msg" + (m.from_owner ? " owner" : " mine"));
        var head = el("div", "rpi-msg-h");
        head.appendChild(senderAvatar(m.from_owner, "tk-av sm"));
        head.appendChild(el("span", "rpi-msg-who", m.from_owner ? TEAM_NAME : myName()));
        head.appendChild(el("span", "", A.jdate(m.created_at)));
        row.appendChild(head);
        row.appendChild(el("div", "rpi-msg-b", m.body));
        list.appendChild(row);
      });
    }
    draw();
    box.appendChild(list);
    var form = el("form", "rpi-th-form");
    var ta = document.createElement("textarea");
    ta.rows = 2;
    ta.maxLength = 2000;
    ta.placeholder = "پاسخت را بنویس…";
    ta.setAttribute("aria-label", "پاسخ به این گزارش");
    var btn = el("button", "rpi-th-send", "ارسال پاسخ");
    btn.type = "submit";
    var note = el("span", "rpi-th-note", "");
    form.appendChild(ta);
    var foot = el("div", "rpi-th-foot");
    foot.appendChild(btn);
    foot.appendChild(note);
    form.appendChild(foot);
    var sending = false;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = ta.value.trim();
      if (!text || sending) return;
      sending = true;
      busy(btn, true);
      note.textContent = "";
      A.sendReply(x.r.id, text).then(function (row) {
        x.thread.push(row || { from_owner: false, body: text, created_at: new Date().toISOString() });
        ta.value = "";
        draw();
        drawReps();
        drawRecent();
      }, function (err) {
        note.textContent = err.message;
      }).then(function () { busy(btn, false); });
    });
    box.appendChild(form);
    return box;
  }
  function emptyReps(box, text) {
    var e = el("p", "ac-empty", text + " ");
    var a = el("a", "ac-link", "ارسال گزارش");
    a.href = A.base + "report.html";
    e.appendChild(a);
    box.appendChild(e);
  }
  /* the message inbox: ticket threads with the site owner, not tied to a report.
     Thread identity rides in a hidden first line [[wf-thread:ID]] because the
     messages table has no thread column; it is stripped everywhere it is shown.
     Legacy rows without it group sensibly: an owner message starts a thread and
     following player messages belong to it until the next owner message. */
  var inbox = null;
  var inboxLoading = true, inboxError = "";
  var inboxQuery = "", inboxShown = 20;
  var freshIds = {};
  var myAvatar = "";
  var THREAD_RE = /^\[\[wf-thread:([A-Za-z0-9_-]{1,64})\]\]\n?/;
  function cleanBody(m) { return String((m && m.body) || "").replace(THREAD_RE, ""); }
  function threadKeyOf(m) {
    var hit = THREAD_RE.exec(String((m && m.body) || ""));
    return hit ? "t:" + hit[1] : null;
  }
  function threads() {
    var list = [], byKey = {}, legacy = null, seen = {}, seenBody = {};
    (inbox || []).slice().sort(function (a, b) {
      return String(a.created_at).localeCompare(String(b.created_at)) ||
        String(a.id).localeCompare(String(b.id));
    }).forEach(function (m) {
      if (m.id != null && seen["id:" + m.id]) return;
      if (m.id != null) seen["id:" + m.id] = 1;
      var key = threadKeyOf(m);
      /* same text arriving once as team and once as user (double-send bug):
         keep only the first, chronological original */
      var bodyKey = (key || "legacy") + "|" + cleanBody(m).trim();
      var prev = seenBody[bodyKey];
      if (prev && prev.from_owner !== m.from_owner &&
          Math.abs(new Date(m.created_at) - new Date(prev.created_at)) < 600000) return;
      if (!prev) seenBody[bodyKey] = m;
      if (!key) {
        /* legacy rows had no tickets: one chronological conversation, replies
           stay below the first message instead of splitting into new tickets */
        if (!legacy) {
          legacy = { key: "legacy:all", msgs: [] };
          list.push(legacy);
        }
        byKey["t:legacy" + String(m.id).replace(/[^A-Za-z0-9_-]/g, "")] = legacy;
        legacy.msgs.push(m);
        return;
      }
      var th = byKey[key];
      if (!th) { th = byKey[key] = { key: key, msgs: [] }; list.push(th); }
      th.msgs.push(m);
    });
    list.forEach(function (th) {
      th.msgs.sort(function (a, b) {
        return String(a.created_at).localeCompare(String(b.created_at)) ||
          String(a.id).localeCompare(String(b.id));
      });
      th.first = th.msgs[0];
      th.last = th.msgs[th.msgs.length - 1];
      th.unread = th.msgs.filter(function (m) { return m.from_owner && !m.read_at; }).length;
      /* identity = whoever sent the FIRST message of the thread */
      th.fromTeam = !!th.first.from_owner;
    });
    return list.sort(function (a, b) {
      return String(b.last.created_at).localeCompare(String(a.last.created_at));
    });
  }
  function unreadInbox() {
    return inbox ? inbox.filter(function (m) { return m.from_owner && !m.read_at; }).length : 0;
  }
  function msgWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso), now = new Date();
    if (isNaN(d)) return A.jdate(iso);
    var time = "";
    try { time = d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); } catch (e) {}
    var day = 864e5, diff = Math.floor((new Date(now.getFullYear(),now.getMonth(),now.getDate()) -
      new Date(d.getFullYear(),d.getMonth(),d.getDate())) / day);
    var when = diff === 0 ? "امروز" : diff === 1 ? "دیروز" : A.jdate(iso);
    return time ? when + "، " + time : when;
  }
  function myName() {
    var s = A.session();
    return (s && (s.name || s.username)) || "تو";
  }
  function senderName(fromOwner) { return fromOwner ? TEAM_NAME : myName(); }
  function newBadge() { return el("span", "tk-new", "جدید"); }
  function drawInboxBadge() {
    var n = unreadInbox();
    var badge = $("nav-inbox");
    badge.textContent = n ? (n > 99 ? faNum(99) + "+" : faNum(n)) : "";
    badge.title = n ? faNum(n) + " پیام خوانده‌نشده در صندوق پیام" : "";
    badge.setAttribute("aria-label", badge.title);
  }
  var openTicketId = null;
  function ticketTitle(m) {
    var first = cleanBody(m).split(/\n/)[0].trim();
    if (first.length > 64) first = first.slice(0, 64).trim() + "…";
    return first || (m.from_owner ? "پیام تیم ووفارسی" : "پیام تو");
  }
  function ticketPreview(m) {
    var text = cleanBody(m).replace(/\s+/g, " ").trim();
    return text.length > 110 ? text.slice(0, 110).trim() + "…" : text;
  }
  function newThreadId() {
    return "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function messageForm(placeholder, label, threadId, after) {
    var form = el("form", "rpi-th-form tk-form");
    var ta = document.createElement("textarea");
    ta.rows = 3; ta.maxLength = 2000; ta.placeholder = placeholder;
    ta.setAttribute("aria-label", label);
    var draftKey = "wfacc-draft-" + (threadId || "new");
    try { ta.value = localStorage.getItem(draftKey) || ""; } catch (e) {}
    var btn = el("button", "rpi-th-send", label); btn.type = "submit";
    var note = el("span", "rpi-th-note", "");
    note.setAttribute("aria-live", "polite");
    var count = el("span", "tk-count", "");
    function sync() {
      var n = ta.value.trim().length;
      btn.disabled = !n;
      count.textContent = faNum(ta.value.length) + " / " + faNum(2000);
      try {
        if (ta.value) localStorage.setItem(draftKey, ta.value);
        else localStorage.removeItem(draftKey);
      } catch (e) {}
    }
    ta.addEventListener("input", sync);
    ta.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); form.requestSubmit(); }
    });
    form.appendChild(ta);
    var foot = el("div", "rpi-th-foot tk-form-foot");
    foot.appendChild(btn); foot.appendChild(count);
    foot.appendChild(el("span", "tk-hint", "Ctrl+Enter برای ارسال"));
    foot.appendChild(note);
    form.appendChild(foot);
    sync();
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = ta.value.trim();
      if (!text || btn.disabled) return;
      var tid = threadId || newThreadId();
      busy(btn, true); note.textContent = "";
      A.sendMessage("[[wf-thread:" + tid + "]]\n" + text).then(function (row) {
        var saved = row || { id: "local-" + Date.now(), from_owner: false,
          body: "[[wf-thread:" + tid + "]]\n" + text, created_at: new Date().toISOString() };
        if (!inbox.some(function (m) { return saved.id != null && m.id === saved.id; })) inbox.push(saved);
        ta.value = "";
        try { localStorage.removeItem(draftKey); } catch (e2) {}
        note.textContent = "✓ ارسال شد";
        if (after) after(saved, tid); else drawInbox();
      }, function (err) { note.textContent = err.message; })
        .then(function () { sending = false; busy(btn, false); sync(); });
    });
    return form;
  }
  function inboxToolbar(all) {
    var bar = el("div", "tk-tools");
    var search = document.createElement("input");
    search.type = "search"; search.className = "tk-search";
    search.placeholder = "جستجو در پیام‌ها…";
    search.value = inboxQuery;
    search.setAttribute("aria-label", "جستجو در صندوق پیام");
    search.addEventListener("input", function () {
      inboxQuery = search.value; inboxShown = 20;
      var pos = search.selectionStart;
      drawInbox();
      var again = document.querySelector(".tk-search");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
    });
    bar.appendChild(search);
    if (unreadInbox()) {
      var readAll = el("button", "tk-readall", "همه خوانده شد");
      readAll.type = "button";
      readAll.addEventListener("click", function () {
        busy(readAll, true);
        A.markMessagesRead().then(function () {
          inbox.forEach(function (m) { if (m.from_owner && !m.read_at) m.read_at = new Date().toISOString(); });
          freshIds = {}; drawInboxBadge(); drawInbox();
        }, function () { busy(readAll, false); });
      });
      bar.appendChild(readAll);
    }
    var refresh = el("button", "tk-refresh", "↻");
    refresh.title = "تازه‌سازی";
    refresh.setAttribute("aria-label", "تازه‌سازی صندوق پیام");
    refresh.type = "button";
    refresh.addEventListener("click", function () { reloadInbox(); });
    bar.appendChild(refresh);
    return bar;
  }
  function reloadInbox() {
    inboxLoading = true; inboxError = ""; drawInbox();
    A.myMessages().then(function (rows) {
      inbox = rows || []; inboxLoading = false;
      drawInboxBadge(); drawInbox();
    }, function (err) {
      inboxLoading = false; inboxError = (err && err.message) || "پیام‌ها بارگذاری نشد.";
      drawInbox();
    });
  }
  function drawInbox() {
    var box = $("pn-inbox");
    if (!box) return;
    box.textContent = "";
    if (inboxLoading && inbox === null) {
      box.setAttribute("aria-busy", "true");
      box.appendChild(el("p", "ac-empty tk-loading", "در حال بارگذاری پیام‌ها…"));
      return;
    }
    box.removeAttribute("aria-busy");
    if (inbox === null) {
      var errBox = el("div", "tk-empty");
      errBox.appendChild(el("p", "ac-empty",
        inboxError || "صندوق پیام هنوز روشن نشده؛ به‌زودی همین‌جا پیام‌های تیم ووفارسی را می‌بینی."));
      var retry = el("button", "tk-back", "تلاش دوباره");
      retry.type = "button";
      retry.addEventListener("click", reloadInbox);
      errBox.appendChild(retry);
      box.appendChild(errBox);
      return;
    }
    var all = threads(), open = null;
    all.forEach(function (th) { if (th.key === openTicketId) open = th; });
    if (open) { drawTicket(box, open); return; }
    openTicketId = null;
    box.appendChild(inboxToolbar(all));
    var unreadThreads = all.filter(function (th) { return th.unread; }).length;
    box.appendChild(el("p", "tk-summary",
      faNum(all.length) + " گفتگو" +
      (unreadInbox() ? " · " + faNum(unreadInbox()) + " پیام خوانده‌نشده در " + faNum(unreadThreads) + " گفتگو" : " · همه خوانده شده")));
    var q = inboxQuery.trim().toLowerCase();
    var list0 = all.filter(function (th) {
      if (!q) return true;
      return th.msgs.some(function (m) {
        return cleanBody(m).toLowerCase().indexOf(q) >= 0 ||
          senderName(m.from_owner).toLowerCase().indexOf(q) >= 0;
      });
    });
    var list = el("div", "tk-list");
    list.setAttribute("role", "list");
    if (!all.length) {
      list.appendChild(el("p", "rpi-th-empty tk-empty", "هنوز پیامی نداری. اگر حرفی با تیم ووفارسی داری، پایین همین‌جا پیام تازه بفرست."));
    } else if (!list0.length) {
      list.appendChild(el("p", "rpi-th-empty tk-empty",
        "پیامی با این جستجو پیدا نشد."));
    }
    list0.slice(0, inboxShown).forEach(function (th) {
      var m = th.last, unread = th.unread > 0;
      var item = el("button", "tk-item" + (unread ? " unread" : ""));
      item.type = "button";
      item.setAttribute("role", "listitem");
      item.setAttribute("aria-label",
        (unread ? faNum(th.unread) + " پیام جدید. " : "") +
        "باز کردن گفتگو با " + senderName(th.first.from_owner) + ": " + ticketTitle(th.first));
      item.appendChild(senderAvatar(th.first.from_owner, "tk-av"));
      var main = el("span", "tk-main");
      var top = el("span", "tk-top");
      top.appendChild(el("span", "tk-who", senderName(th.first.from_owner)));
      if (unread) top.appendChild(newBadge());
      var date = el("span", "tk-date", msgWhen(m.created_at));
      date.title = A.jdate(m.created_at);
      top.appendChild(date);
      main.appendChild(top);
      main.appendChild(el("span", "tk-title", ticketTitle(th.first)));
      /* preview names who sent the latest message; skip it when it would just
         repeat the title (single-message thread looked sent twice) */
      if (ticketPreview(m) !== ticketTitle(th.first)) {
        main.appendChild(el("span", "tk-preview",
          (m.from_owner ? TEAM_NAME + ": " : "تو: ") + ticketPreview(m) +
          (th.msgs.length > 1 ? "  ·  " + faNum(th.msgs.length) + " پیام" : "")));
      } else if (th.msgs.length > 1) {
        main.appendChild(el("span", "tk-preview",
          (m.from_owner ? TEAM_NAME : "تو") + "  ·  " + faNum(th.msgs.length) + " پیام"));
      }
      item.appendChild(main);
      if (unread) {
        var badge = el("span", "tk-badge", th.unread > 99 ? faNum(99) + "+" : faNum(th.unread));
        badge.setAttribute("aria-hidden", "true");
        item.appendChild(badge);
      }
      var arrow = el("span", "tk-arrow", "‹");
      arrow.setAttribute("aria-hidden", "true");
      item.appendChild(arrow);
      item.addEventListener("click", function () { openTicket(th); });
      list.appendChild(item);
    });
    box.appendChild(list);
    if (list0.length > inboxShown) {
      var more = el("button", "tk-back tk-more",
        "نمایش بیشتر (" + faNum(list0.length - inboxShown) + " گفتگوی دیگر)");
      more.type = "button";
      more.addEventListener("click", function () { inboxShown += 20; drawInbox(); });
      box.appendChild(more);
    }
    box.appendChild(el("h3", "tk-new-h", "پیام تازه"));
    box.appendChild(messageForm("پیامت را بنویس…", "ارسال پیام", null, null));
  }
  function drawTicket(box, th) {
    var back = el("button", "tk-back", "→ بازگشت به صندوق پیام");
    back.type = "button";
    back.addEventListener("click", function () { openTicketId = null; freshIds = {}; drawInbox(); });
    box.appendChild(back);
    var titleRow = el("div", "tk-title-row");
    titleRow.appendChild(senderAvatar(th.first.from_owner, "tk-av"));
    var tMain = el("div", "tk-main");
    tMain.appendChild(el("h3", "tk-detail-title", senderName(th.first.from_owner)));
    tMain.appendChild(el("span", "tk-date",
      senderName(th.first.from_owner) + " · " + faNum(th.msgs.length) + " پیام · آخرین پیام از " +
      senderName(th.last.from_owner) + ": " + msgWhen(th.last.created_at)));
    titleRow.appendChild(tMain);
    if (th.unread) titleRow.appendChild(newBadge());
    box.appendChild(titleRow);
    var thread = el("div", "tk-thread");
    thread.setAttribute("aria-live", "polite");
    th.msgs.forEach(function (m) {
      var isNew = !!freshIds[m.id];
      var card = el("article", "tk-detail" + (m.from_owner ? " owner" : " mine") + (isNew ? " is-new" : ""));
      var head = el("div", "tk-detail-h");
      head.appendChild(senderAvatar(m.from_owner, "tk-av sm"));
      head.appendChild(el("span", "rpi-msg-who", senderName(m.from_owner)));
      if (isNew) head.appendChild(newBadge());
      var when = el("span", "tk-date", msgWhen(m.created_at));
      when.title = A.jdate(m.created_at);
      head.appendChild(when);
      card.appendChild(head);
      card.appendChild(el("div", "rpi-msg-b tk-detail-b", cleanBody(m)));
      thread.appendChild(card);
    });
    box.appendChild(thread);
    var tid = th.key.indexOf("t:") === 0 ? th.key.slice(2)
      : "legacy" + String(th.first.id).replace(/[^A-Za-z0-9_-]/g, "");
    box.appendChild(el("h3", "tk-new-h", "پاسخ"));
    box.appendChild(messageForm("پاسخت را بنویس…", "ارسال پاسخ", tid, function () {
      openTicketId = "t:" + tid; drawInbox();
    }));
    back.focus();
  }
  function openTicket(th) {
    openTicketId = th.key;
    freshIds = {};
    th.msgs.forEach(function (m) { if (m.from_owner && !m.read_at) freshIds[m.id] = 1; });
    drawInbox();
    if (!th.unread || !A.markMessageRead) return;
    th.msgs.filter(function (m) { return m.from_owner && !m.read_at; }).forEach(function (m) {
      A.markMessageRead(m.id).then(function () {
        m.read_at = new Date().toISOString();
        drawInboxBadge();
      }, function () { /* badge stays until the server confirms */ });
    });
  }
  function openInbox() {
    /* listing tickets must not read them; only opening one does */
    drawInbox();
    drawInboxBadge();
  }
  function drawReps() {
    var box = $("pn-reps");
    box.textContent = "";
    var list = rows.filter(function (x) { return filter === "all" || x.st.kind === filter; });
    if (!rows.length) { emptyReps(box, "هنوز با این اکانت گزارشی نفرستاده‌ای."); return; }
    if (!list.length) { box.appendChild(el("p", "ac-empty", "گزارشی با این وضعیت نداری.")); return; }
    list.forEach(function (x) { box.appendChild(repItem(x)); });
  }
  function drawRecent() {
    var box = $("pn-recent");
    box.textContent = "";
    if (!rows.length) { emptyReps(box, "هنوز با این اکانت گزارشی نفرستاده‌ای."); return; }
    rows.slice(0, 4).forEach(function (x) { box.appendChild(repItem(x)); });
  }

  /* ------------------------------------------------------------ the panel */
  var loaded = null;

  function paintAvatar(name) {
    var s = A.session();
    var av = $("pn-av");
    av.textContent = "";
    av.appendChild(A.avatarEl(name || (s && (s.name || s.username)), myAvatar, "pn-av-in"));
    var prev = $("av-prev");
    if (prev) {
      prev.textContent = "";
      prev.appendChild(A.avatarEl(name || (s && (s.name || s.username)), myAvatar, "pn-av-in"));
    }
    var del = $("av-del");
    if (del) del.classList.toggle("ac-hide", !myAvatar);
  }
  function who(name, username, avatar) {
    if (avatar != null) myAvatar = A.validAvatar(avatar);
    $("pn-name").textContent = name || username;
    $("pn-user").textContent = "@" + username;
    paintAvatar(name || username);
    $("pn-hello").textContent = "سلام، " + (name || username);
  }

  function paint() {
    var s = A.session();
    show("ac-guest", !s);
    show("ac-panel", !!s);
    if (!s) { loaded = null; return; }
    if (loaded === s.uid) return;
    loaded = s.uid;
    msg("pn-msg", "");
    who(s.name, s.username, s.avatar);
    go(paneFromHash(), false);

    Promise.all([A.profile(), A.myReports(), A.credits(),
      A.myReplies().then(function (r) { return r || []; }, function () { return null; }),
      A.myMessages().then(function (r) { return r || []; }, function () { return null; })
    ]).then(function (res) {
      var p = res[0], reps = res[1] || [], by = res[2] || {}, replies = res[3];
      inbox = res[4];
      inboxLoading = false;
      if (inbox === null) inboxError = "پیام‌ها بارگذاری نشد؛ اتصال را بررسی کن و دوباره تلاش کن.";
      who(p.display_name, p.username, p.avatar);
      $("pn-join").textContent = "عضو از " + A.jdate(p.created_at);
      $("set-name").value = p.display_name;
      $("set-board").checked = !!p.show_on_board;

      var fixes = 0, helped = 0, cnt = { all: 0, fixed: 0, seen: 0, wait: 0 };
      rows = reps.map(function (r) {
        var st = A.state(r, by);
        if (st.kind === "fixed") { fixes += st.n; helped += 1; }
        cnt.all += 1;
        cnt[st.kind] += 1;
        var thread = replies === null ? null
          : replies.filter(function (m) { return m.report_id === r.id; });
        return { r: r, st: st, thread: thread };
      });
      Object.keys(cnt).forEach(function (k) { $("f-" + k).textContent = faNum(cnt[k]); });
      $("nav-reps").textContent = reps.length ? faNum(reps.length) : "";
      $("st-sent").textContent = faNum(reps.length);
      $("st-wait").textContent = cnt.wait ? faNum(cnt.wait) + " در صف بررسی" : (reps.length ? "همه بررسی شده" : "\u00a0");
      $("st-help").textContent = faNum(helped);
      $("st-help-of").textContent = reps.length ? faNum(Math.round(100 * helped / reps.length)) + "٪ از گزارش‌ها" : "\u00a0";
      $("st-fix").textContent = faNum(fixes);

      var t = A.tier(fixes), nx = A.nextTier(fixes);
      [$("pn-tier"), $("lv-cur")].forEach(function (e) { e.textContent = t.name; e.style.color = t.color; });
      $("pn-av").style.setProperty("--tier", t.color);
      if (nx) {
        var pct = Math.max(3, Math.round(100 * (fixes - t.min) / (nx.min - t.min)));
        $("lv-next").textContent = nx.name;
        $("lv-next").style.color = nx.color;
        $("lv-next").classList.remove("ac-hide");
        $("lv-arrow").classList.remove("ac-hide");
        $("lv-bar").style.width = pct + "%";
        $("lv-text").textContent = fixes
          ? faNum(nx.min - fixes) + " خط دیگر تا " + nx.name + "."
          : "با اولین گزارشی که یک خط را درست کند Common می‌شوی و به لیدربرد می‌آیی.";
      } else {
        $("lv-next").classList.add("ac-hide");
        $("lv-arrow").classList.add("ac-hide");
        $("lv-bar").style.width = "100%";
        $("lv-text").textContent = "به بالاترین سطح رسیده‌ای. دمت گرم!";
      }

      /* owner, 30 Nov 2026: a report that got fixed tells its player. The fixed ids already
         seen on this device are kept, so the note shows once per newly fixed report. */
      var seenKey = "wfacc-fixed-" + s.uid, seen = {};
      try { (JSON.parse(localStorage.getItem(seenKey)) || []).forEach(function (id) { seen[id] = 1; }); } catch (e) { seen = {}; }
      var fixedRows = rows.filter(function (x) { return x.st.kind === "fixed"; });
      var fresh = fixedRows.filter(function (x) { return !seen[x.r.id]; });
      if (fresh.length) {
        fresh.forEach(function (x) { x.fresh = true; });
        var nf = fresh.reduce(function (a, x) { return a + x.st.n; }, 0);
        msg("pn-msg", "\u2713 " + (fresh.length === 1 ? "\u06cc\u06a9\u06cc \u0627\u0632 \u06af\u0632\u0627\u0631\u0634\u200c\u0647\u0627\u06cc\u062a" : faNum(fresh.length) + " \u06af\u0632\u0627\u0631\u0634\u062a") +
          " \u062f\u0631\u0633\u062a \u0634\u062f: " + faNum(nf) + " \u062e\u0637 \u0628\u0627 \u06a9\u0645\u06a9 \u062a\u0648 \u0641\u0627\u0631\u0633\u06cc \u06cc\u0627 \u0627\u0635\u0644\u0627\u062d \u0634\u062f \u0648 \u062f\u0631 \u0622\u062e\u0631\u06cc\u0646 \u0646\u0633\u062e\u0647\u0654 \u0627\u0641\u0632\u0648\u0646\u0647 \u0647\u0633\u062a. \u0645\u0645\u0646\u0648\u0646!", "ok");
      }
      try { localStorage.setItem(seenKey, JSON.stringify(fixedRows.map(function (x) { return x.r.id; }))); } catch (e) { /* private mode */ }

      /* a new answer from the owner tells its player too, once per message on this device */
      if (replies) {
        var rSeenKey = "wfacc-replies-" + s.uid, rSeen = {};
        try { (JSON.parse(localStorage.getItem(rSeenKey)) || []).forEach(function (id) { rSeen[id] = 1; }); } catch (e) { rSeen = {}; }
        var ownerMsgs = replies.filter(function (m) { return m.from_owner; });
        var freshMsgs = ownerMsgs.filter(function (m) { return !rSeen[m.id]; });
        if (freshMsgs.length) {
          var prev = $("pn-msg").textContent;
          msg("pn-msg", (prev ? prev + " " : "") + "\u2709 " +
            (freshMsgs.length === 1 ? "\u06cc\u06a9 \u067e\u0627\u0633\u062e \u062a\u0627\u0632\u0647" : faNum(freshMsgs.length) + " \u067e\u0627\u0633\u062e \u062a\u0627\u0632\u0647") +
            " \u0628\u0631\u0627\u06cc \u06af\u0632\u0627\u0631\u0634\u200c\u0647\u0627\u06cc\u062a \u0622\u0645\u062f\u0647\u061b \u067e\u0627\u06cc\u06cc\u0646 \u0647\u0645\u0627\u0646 \u06af\u0632\u0627\u0631\u0634 \u0645\u06cc\u200c\u0628\u06cc\u0646\u06cc\u200c\u0627\u0634.", "ok");
        }
        try { localStorage.setItem(rSeenKey, JSON.stringify(ownerMsgs.map(function (m) { return m.id; }))); } catch (e) { /* private mode */ }
      }

      /* unread inbox messages tell their player, and ride as a count on the nav */
      drawInboxBadge();
      if (unreadInbox()) {
        var prevIn = $("pn-msg").textContent;
        msg("pn-msg", (prevIn ? prevIn + " " : "") + "✉ " +
          (unreadInbox() === 1 ? "یک پیام تازه" : faNum(unreadInbox()) + " پیام تازه") +
          " در صندوق پیامت داری؛ از بخش «صندوق پیام» بخوانش.", "ok");
      }
      drawInbox();
      if (paneFromHash() === "inbox") openInbox();

      drawRecent();
      drawReps();

      $("st-rank").textContent = "–";
      $("st-rank-of").textContent = "\u00a0";
      WFLB.render($("pn-board"), {
        top: 20,
        full: true,
        onData: function (b) {
          var me = b.list.filter(function (u) { return u.username === p.username; })[0];
          if (me) {
            $("st-rank").textContent = "#" + faNum(me.rank);
            $("st-rank-of").textContent = "از " + faNum(b.list.filter(function (u) { return !u.anon; }).length) + " بازیکن";
          } else {
            $("st-rank-of").textContent = p.show_on_board ? "بعد از اولین اصلاح" : "در لیدربرد پنهانی";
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
    msg("set-msg", "");
    A.updateProfile({ display_name: $("set-name").value, show_on_board: $("set-board").checked }).then(function () {
      loaded = null;
      paint();
      msg("set-msg", "✓ ذخیره شد.", "ok");
    }, function (err) { msg("set-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  /* avatar upload: validate type/size, centre-crop square, shrink to 256px
     JPEG in the browser, then save on the user's own account only */
  function avatarFromFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("عکسی انتخاب نشده."));
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error("فقط عکس JPG، PNG یا WebP قبول است."));
      if (file.size > 5 * 1024 * 1024) return reject(new Error("عکس از ۵ مگابایت بزرگ‌تر است."));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var side = Math.min(img.naturalWidth, img.naturalHeight);
        if (side < 32) return reject(new Error("عکس خیلی کوچک است."));
        var c = document.createElement("canvas");
        c.width = c.height = 256;
        c.getContext("2d").drawImage(img,
          (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
        var q = 0.85, out = c.toDataURL("image/jpeg", q);
        while (out.length > 90000 && q > 0.35) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
        if (out.length > 120000) return reject(new Error("عکس بعد از کوچک‌سازی هم بزرگ است؛ عکس ساده‌تری انتخاب کن."));
        resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("این فایل عکس خوانده نشد.")); };
      img.src = url;
    });
  }
  var avFile = $("av-file");
  if (avFile) avFile.addEventListener("change", function () {
    var file = avFile.files && avFile.files[0];
    avFile.value = "";
    if (!file) return;
    msg("av-msg", "در حال آماده‌سازی عکس…");
    avatarFromFile(file).then(function (dataUrl) {
      myAvatar = dataUrl; paintAvatar();
      return A.setAvatar(dataUrl);
    }).then(function () {
      msg("av-msg", "✓ آواتار ذخیره شد.", "ok");
      drawInbox(); drawReps(); drawRecent();
    }, function (err) {
      var s = A.session(); myAvatar = (s && s.avatar) || ""; paintAvatar();
      msg("av-msg", err.message, "err");
    });
  });
  var avDel = $("av-del");
  if (avDel) avDel.addEventListener("click", function () {
    busy(avDel, true);
    A.setAvatar("").then(function () {
      myAvatar = ""; paintAvatar(); drawInbox(); drawReps(); drawRecent();
      msg("av-msg", "آواتار حذف شد.", "ok");
    }, function (err) { msg("av-msg", err.message, "err"); })
      .then(function () { busy(avDel, false); });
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
    msg("pw-msg", "");
    A.changePassword(cur, n1).then(function () {
      ["pw-cur", "pw-new", "pw-new2"].forEach(function (id) { $(id).value = ""; });
      meterReset($("pw-meter"), $("pw-meter-t"));
      msg("pw-msg", "✓ رمز عوض شد.", "ok");
    }, function (err) { msg("pw-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  $("out-go").addEventListener("click", function () {
    A.signOut().then(function () {
      if (history.replaceState) history.replaceState(null, "", location.pathname);
      tab("in");
      paint();
    });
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
      $("del-confirm").value = "";
      if (history.replaceState) history.replaceState(null, "", location.pathname);
      tab("up");
      paint();
      msg("up-msg", "حسابت و فهرست گزارش‌هایش پاک شد.", "ok");
    }, function (err) { msg("del-msg", err.message, "err"); }).then(function () { busy(btn, false); });
  });

  A.onChange(function () { paint(); });
  paint();
})();

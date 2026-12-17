/* wowfarsi accounts (30 Nov 2026, the owner: "players sign up on the site, send a report with
   their account or anonymously, and a leaderboard shows how much their reports helped").

   window.WFACC: a tiny client for the Supabase project of the site (auth + two tables + three
   functions, see supabase/wowfa_accounts.sql). No library, no CDN: plain fetch to the Auth and
   REST endpoints. Users sign in with a username; the login e-mail is <username>@users.wowfarsi.ir
   and no mail is ever sent. The session lives in localStorage (refreshed before it runs out,
   shared between tabs).

   Until CFG.url and CFG.key are filled in, WFACC.on is false and every page behaves exactly as
   before (no account link, the report page sends anonymously as it always did).

   Credit: when a report sent with an account fixes lines, its id gets a row in the public ledger
   pvwvuow/wowfa2 docs/credits.json { r: id, at: time the report arrived, n: fixed lines, d: day }.
   A row only counts for an account whose report row was made BEFORE the report arrived, so
   nobody can claim somebody else's report later. */
(function () {
  "use strict";
  if (window.WFACC) return;

  var CFG = { url: "https://cxwgcilnbvqefdrzbjfz.supabase.co", key: "sb_publishable_WOr8qcrLZJLFAmeumvfzHw_b1KQg2ZH" };
  var MAIL = "@users.wowfarsi.ir";
  var LS = "wf-acc-v1";
  var CREDITS = "https://raw.githubusercontent.com/pvwvuow/wowfa2/main/docs/credits.json";
  var BASE = (function () {
    var m = location.pathname.match(/^\/(?:news|guides|item)\//);
    if (!m) return "";
    var rest = location.pathname.slice(m[0].length);
    return "../".repeat(1 + (rest.match(/[/]/g) || []).length);
  })();
  var ON = !!(CFG.url && CFG.key);

  /* item quality tiers by fixed lines (gamer jargon stays English) */
  var TIERS = [
    { min: 0, name: "Poor", color: "#9d9d9d" },
    { min: 1, name: "Common", color: "#ffffff" },
    { min: 10, name: "Uncommon", color: "#1eff00" },
    { min: 50, name: "Rare", color: "#0070dd" },
    { min: 150, name: "Epic", color: "#a335ee" },
    { min: 400, name: "Legendary", color: "#ff8000" }
  ];

  var ERR = {
    net: "اتصال برقرار نشد. اینترنت یا فیلترشکن را چک کن و دوباره امتحان کن.",
    login: "نام کاربری یا رمز اشتباه است.",
    taken: "این نام کاربری قبلاً گرفته شده.",
    reserved: "این نام کاربری رزرو است؛ یکی دیگر انتخاب کن.",
    badUser: "نام کاربری فقط حروف انگلیسی کوچک، عدد و _ (۳ تا ۲۰ نویسه).",
    badPass: "رمز باید دست‌کم ۸ نویسه باشد.",
    weakPass: "این رمز خیلی ساده است؛ یک رمز قوی‌تر بگذار.",
    limit: "امروز با این اکانت گزارش زیادی فرستاده‌ای؛ فردا دوباره امتحان کن.",
    rate: "درخواست‌ها زیاد شد؛ یک دقیقه صبر کن و دوباره بزن.",
    session: "نشستت تمام شده؛ دوباره وارد شو.",
    off: "بخش اکانت هنوز روشن نشده.",
    unknown: "یک خطای ناشناخته پیش آمد؛ دوباره امتحان کن."
  };

  /* ------------------------------------------------------------ small helpers */
  function faNum(v) {
    return String(v).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); });
  }
  function jdate(iso) {
    if (!iso) return "";
    try {
      var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + "T12:00:00Z") : new Date(iso);
      return d.toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });
    } catch (e) { return String(iso).slice(0, 10); }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function tier(fixes) {
    var t = TIERS[0];
    for (var i = 0; i < TIERS.length; i++) if (fixes >= TIERS[i].min) t = TIERS[i];
    return t;
  }
  function nextTier(fixes) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].min > fixes) return TIERS[i];
    return null;
  }
  function cleanUser(u) { return String(u || "").trim().toLowerCase(); }
  function validUser(u) { return /^[a-z0-9_]{3,20}$/.test(cleanUser(u)); }
  function validPass(p) { return typeof p === "string" && p.length >= 8 && p.length <= 72; }
  function validAvatar(v) {
    return typeof v === "string" && v.length <= 120000 &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : "";
  }
  function avatarEl(name, avatar, cls) {
    var s = el("span", cls || "wfacc-av");
    var img = document.createElement("img");
    img.src = validAvatar(avatar) || (BASE + "assets/img/default-avatar.svg");
    img.alt = ""; img.loading = "lazy";
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
    img.onerror = function () {
      if (img.src.indexOf("default-avatar.svg") < 0) img.src = BASE + "assets/img/default-avatar.svg";
      else { s.textContent = initial(name); }
    };
    s.appendChild(img);
    return s;
  }
  function initial(name) {
    var s = String(name || "?").trim();
    return s ? Array.from(s)[0].toUpperCase() : "?";
  }

  /* ------------------------------------------------------------ session */
  var session = read();
  var subs = [];
  var refreshing = null;

  function read() {
    try {
      var s = JSON.parse(localStorage.getItem(LS));
      return s && s.access && s.refresh && s.uid ? s : null;
    } catch (e) { return null; }
  }
  function write(s) {
    session = s;
    try {
      if (s) localStorage.setItem(LS, JSON.stringify(s));
      else localStorage.removeItem(LS);
    } catch (e) { /* private mode: the session lives for this page only */ }
    emit();
  }
  function emit() {
    subs.slice().forEach(function (f) { try { f(session); } catch (e) { /* a listener failed */ } });
  }
  function fromAuth(d) {
    if (!d || !d.access_token || !d.refresh_token || !d.user) return null;
    var meta = d.user.user_metadata || {};
    return {
      access: d.access_token,
      refresh: d.refresh_token,
      exp: Date.now() + (Number(d.expires_in) || 3600) * 1000,
      uid: d.user.id,
      username: meta.username || String(d.user.email || "").split("@")[0],
      name: meta.display_name || "",
      avatar: validAvatar(meta.avatar)
    };
  }
  window.addEventListener("storage", function (e) {
    if (e.key !== LS) return;
    session = read();
    emit();
  });

  /* ------------------------------------------------------------ http */
  function errOf(status, j) {
    var m = String((j && (j.msg || j.message || j.error_description || j.error || j.hint)) || "");
    var code = String((j && (j.error_code || j.code)) || "");
    if (/daily limit/.test(m)) return ERR.limit;
    if (/reserved username/.test(m)) return ERR.reserved;
    if (/bad username/.test(m)) return ERR.badUser;
    if (/already registered|already exists|user_already_exists|duplicate key/i.test(m + " " + code)) return ERR.taken;
    if (/Database error saving new user/i.test(m)) return ERR.taken;
    if (/invalid login credentials|invalid_credentials/i.test(m + " " + code)) return ERR.login;
    if (/weak_password|password is known|pwned/i.test(m + " " + code)) return ERR.weakPass;
    if (/password should be at least|password.*characters/i.test(m)) return ERR.badPass;
    if (status === 429 || /rate limit/i.test(m)) return ERR.rate;
    if (status === 401 || /jwt expired|invalid jwt|refresh token/i.test(m)) return ERR.session;
    return ERR.unknown;
  }
  function http(path, opt) {
    opt = opt || {};
    if (!ON) return Promise.reject(new Error(ERR.off));
    var h = { apikey: CFG.key, "Content-Type": "application/json" };
    if (opt.token) h.Authorization = "Bearer " + opt.token;
    if (opt.prefer) h.Prefer = opt.prefer;
    return fetch(CFG.url + path, {
      method: opt.method || "GET",
      headers: h,
      body: opt.body != null ? JSON.stringify(opt.body) : undefined,
      cache: "no-store"
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var e = new Error(errOf(r.status, j));
          e.status = r.status;
          throw e;
        }
        return j;
      });
    }, function () {
      throw new Error(ERR.net);
    });
  }

  /* a valid access token (refreshed 90 s before it runs out, one refresh at a time) */
  function token() {
    if (!session) return Promise.reject(new Error(ERR.session));
    if (session.exp - Date.now() > 90000) return Promise.resolve(session.access);
    if (refreshing) return refreshing;
    var rt = session.refresh;
    refreshing = http("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: rt } })
      .then(function (d) {
        var s = fromAuth(d);
        if (!s) throw new Error(ERR.session);
        if (session && session.name && !s.name) s.name = session.name;
        if (session && session.avatar && !s.avatar) s.avatar = session.avatar;
        write(s);
        return s.access;
      }, function (e) {
        /* another tab may have refreshed with the same token a moment ago */
        var other = read();
        if (other && other.refresh !== rt && other.exp - Date.now() > 90000) {
          session = other;
          return other.access;
        }
        if (e.status === 400 || e.status === 401 || e.status === 403) write(null);
        throw new Error(e.status ? ERR.session : ERR.net);
      })
      .then(function (a) { refreshing = null; return a; }, function (e) { refreshing = null; throw e; });
    return refreshing;
  }
  function rest(path, opt) {
    return token().then(function (t) {
      opt = opt || {};
      opt.token = t;
      return http("/rest/v1" + path, opt);
    }).then(null, function (e) {
      if (e.status === 401) write(null);
      throw e;
    });
  }

  /* ------------------------------------------------------------ auth */
  function signUp(username, password, display, showOnBoard) {
    var u = cleanUser(username);
    if (!validUser(u)) return Promise.reject(new Error(ERR.badUser));
    if (!validPass(password)) return Promise.reject(new Error(ERR.badPass));
    var name = String(display || "").replace(/\s+/g, " ").trim().slice(0, 32) || u;
    return http("/auth/v1/signup", {
      method: "POST",
      body: { email: u + MAIL, password: password, data: { app: "wowfa", username: u, display_name: name } }
    }).then(function (d) {
      var s = fromAuth(d);
      if (!s) {
        /* the project still asks for e-mail confirmation: an account without a session */
        throw new Error("ثبت‌نام انجام شد ولی ورود خودکار نشد. چند دقیقهٔ دیگر وارد شو.");
      }
      s.name = name;
      write(s);
      if (showOnBoard === false) return updateProfile({ show_on_board: false }).then(function () { return s; }, function () { return s; });
      return s;
    });
  }
  function signIn(username, password) {
    var u = cleanUser(username);
    if (!u || !password) return Promise.reject(new Error(ERR.login));
    return http("/auth/v1/token?grant_type=password", { method: "POST", body: { email: u + MAIL, password: password } })
      .then(function (d) {
        var s = fromAuth(d);
        if (!s) throw new Error(ERR.unknown);
        write(s);
        return s;
      });
  }
  function signOut() {
    var s = session;
    write(null);
    if (!s || !ON) return Promise.resolve();
    return http("/auth/v1/logout", { method: "POST", token: s.access, body: {} }).then(null, function () { /* signed out locally anyway */ });
  }
  function changePassword(current, next) {
    if (!session) return Promise.reject(new Error(ERR.session));
    if (!validPass(next)) return Promise.reject(new Error(ERR.badPass));
    var u = session.username;
    return http("/auth/v1/token?grant_type=password", { method: "POST", body: { email: u + MAIL, password: current } })
      .then(function (d) {
        var s = fromAuth(d);
        if (s) { s.name = session && session.name; write(s); }
        return token();
      }, function (e) {
        if (e.message === ERR.login) throw new Error("رمز فعلی درست نیست.");
        throw e;
      })
      .then(function (t) { return http("/auth/v1/user", { method: "PUT", token: t, body: { password: next } }); });
  }

  /* ------------------------------------------------------------ data */
  function profile() {
    if (!session) return Promise.reject(new Error(ERR.session));
    var base = "username,display_name,show_on_board,created_at";
    return rest("/profiles?select=" + base + ",avatar_url&id=eq." + encodeURIComponent(session.uid))
      .then(null, function () {
        return rest("/profiles?select=" + base + "&id=eq." + encodeURIComponent(session.uid));
      })
      .then(function (rows) {
        var p = rows && rows[0];
        if (!p) throw new Error("پروفایل این اکانت پیدا نشد.");
        p.avatar = validAvatar(p.avatar_url) || (session && session.avatar) || "";
        /* avatar uploaded before the avatar_url column existed: mirror it now */
        if (!validAvatar(p.avatar_url) && p.avatar && session) {
          rest("/profiles?id=eq." + encodeURIComponent(session.uid),
            { method: "PATCH", body: { avatar_url: p.avatar }, prefer: "return=minimal" })
            .then(function () {}, function () {});
        }
        if (session && (session.name !== p.display_name || session.avatar !== p.avatar)) {
          session.name = p.display_name; session.avatar = p.avatar; write(session);
        }
        return p;
      });
  }
  function updateProfile(patch) {
    if (!session) return Promise.reject(new Error(ERR.session));
    var body = {};
    if (patch.display_name != null) {
      var n = String(patch.display_name).replace(/\s+/g, " ").trim();
      if (Array.from(n).length < 2 || Array.from(n).length > 32 || /[<>]/.test(n)) {
        return Promise.reject(new Error("نام نمایشی ۲ تا ۳۲ نویسه، بدون < و >."));
      }
      body.display_name = n;
    }
    if (patch.show_on_board != null) body.show_on_board = !!patch.show_on_board;
    return rest("/profiles?id=eq." + encodeURIComponent(session.uid), { method: "PATCH", body: body, prefer: "return=representation" })
      .then(function (rows) {
        var p = rows && rows[0];
        if (p && session) { session.name = p.display_name; write(session); }
        return p;
      });
  }
  /* avatar: a small compressed data URL kept on the user's own auth metadata
     (works with no extra table) and mirrored to profiles.avatar_url when that
     column exists (supabase/wowfa_avatar.sql), so the leaderboard can show it.
     Only the signed-in user's own account is ever touched: auth.uid() on the
     server decides whose row/metadata changes. */
  function setAvatar(dataUrl) {
    if (!session) return Promise.reject(new Error(ERR.session));
    var v = dataUrl ? validAvatar(dataUrl) : "";
    if (dataUrl && !v) return Promise.reject(new Error("عکس آواتار معتبر نیست یا خیلی بزرگ است."));
    return token().then(function (t) {
      return http("/auth/v1/user", { method: "PUT", token: t, body: { data: { avatar: v || null } } });
    }).then(function () {
      if (session) { session.avatar = v; write(session); }
      return rest("/profiles?id=eq." + encodeURIComponent(session.uid),
        { method: "PATCH", body: { avatar_url: v || null }, prefer: "return=minimal" })
        .then(function () { return v; }, function () { return v; });
    });
  }
  function myReports() {
    return rest("/reports?select=id,kind,summary,build,created_at&order=created_at.desc&limit=500");
  }
  function addReport(r) {
    return rest("/reports", {
      method: "POST",
      prefer: "return=minimal",
      body: {
        id: r.id,
        kind: r.kind,
        summary: String(r.summary || "").slice(0, 160),
        build: String(r.build || "").slice(0, 40)
      }
    });
  }
  function dropReport(id) {
    return rest("/reports?id=eq." + encodeURIComponent(id), { method: "DELETE", prefer: "return=minimal" });
  }
  /* the private thread under my reports (supabase/wowfa_replies.sql). Until that file has
     been run in the Supabase editor these calls fail; callers treat that as "no thread yet". */
  function myReplies() {
    return rest("/replies?select=id,report_id,from_owner,body,created_at&order=created_at.asc&limit=1000");
  }
  function sendReply(reportId, body) {
    var text = String(body || "").trim().slice(0, 2000);
    if (!text) return Promise.reject(new Error("متن پیام خالی است."));
    return rest("/replies", {
      method: "POST",
      prefer: "return=representation",
      body: { report_id: reportId, body: text }
    }).then(function (rows) { return rows && rows[0]; });
  }
  /* the message inbox (supabase/wowfa_messages.sql): a private thread with the site
     owner, not tied to a report. Until that file has been run these calls fail;
     callers treat that as "no inbox yet". */
  function myMessages() {
    return rest("/messages?select=id,from_owner,body,created_at,read_at&order=created_at.asc&limit=1000");
  }
  function sendMessage(body) {
    var text = String(body || "").trim().slice(0, 2000);
    if (!text) return Promise.reject(new Error("متن پیام خالی است."));
    return rest("/messages", {
      method: "POST",
      prefer: "return=representation",
      body: { body: text }
    }).then(function (rows) { return rows && rows[0]; });
  }
  function markMessagesRead() {
    return rest("/messages?from_owner=eq.true&read_at=is.null", {
      method: "PATCH",
      prefer: "return=minimal",
      body: { read_at: new Date().toISOString() }
    });
  }
  /* ticket inbox: opening one message reads only that message */
  function markMessageRead(id) {
    return rest("/messages?id=eq." + encodeURIComponent(id) + "&from_owner=eq.true&read_at=is.null", {
      method: "PATCH",
      prefer: "return=minimal",
      body: { read_at: new Date().toISOString() }
    });
  }
  function deleteMe() {
    return rest("/rpc/wowfa_delete_me", { method: "POST", body: {} }).then(function () { write(null); });
  }
  function usernameTaken(u) {
    return http("/rest/v1/rpc/wowfa_username_taken", { method: "POST", body: { name: cleanUser(u) } });
  }

  var creditsP = null;
  function credits() {
    if (!creditsP) {
      creditsP = fetch(CREDITS + "?t=" + Math.floor(Date.now() / 300000), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : { rows: [] }; })
        .then(function (d) {
          var by = {};
          ((d && d.rows) || []).forEach(function (c) {
            if (c && typeof c.r === "string" && c.at) {
              var o = by[c.r] || (by[c.r] = { n: 0, at: c.at, d: c.d || "" });
              o.n += Math.max(0, Number(c.n) || 0);
              if (c.a) o.a = 1; /* an anonymous report: summed as one entry, never an account's */
              if (c.at < o.at) o.at = c.at;
              if ((c.d || "") > o.d) o.d = c.d;
            }
          });
          return by;
        }, function () { creditsP = null; return {}; });
    }
    return creditsP;
  }
  /* a credit counts only for a row the account made before the report arrived (2 min slack) */
  function counts(rowSent, c) {
    if (!c || c.a || !rowSent || !c.at) return false;
    var a = Date.parse(rowSent), b = Date.parse(c.at);
    return isFinite(a) && isFinite(b) && a <= b + 120000;
  }
  function state(row, by) {
    var c = by[row.id];
    if (!c || !counts(row.created_at, c)) return { kind: "wait", n: 0 };
    return c.n > 0 ? { kind: "fixed", n: c.n, d: c.d } : { kind: "seen", n: 0, d: c.d };
  }

  function board() {
    if (!ON) return Promise.reject(new Error(ERR.off));
    return Promise.all([http("/rest/v1/rpc/wowfa_board", { method: "POST", body: {} }), credits()])
      .then(function (res) {
        var rows = res[0] || [], by = res[1] || {}, users = {};
        rows.forEach(function (x) {
          if (!x || !x.username) return;
          var u = users[x.username] || (users[x.username] = {
            username: x.username, name: x.display_name || x.username, joined: x.joined,
            avatar: validAvatar(x.avatar_url || x.avatar) ||
              (session && x.username === session.username ? validAvatar(session.avatar) : ""),
            sent: 0, helped: 0, fixes: 0, last: ""
          });
          if (!x.rid) return;
          u.sent += 1;
          var c = by[x.rid];
          if (c && counts(x.sent, c) && c.n > 0) {
            u.helped += 1;
            u.fixes += c.n;
            if (c.d > u.last) u.last = c.d;
          }
        });
        /* every anonymous report that got a fix, summed as one entry (owner, 30 Nov 2026) */
        var anon = { username: "", anon: true, name: "\u0646\u0627\u0634\u0646\u0627\u0633", joined: "~", sent: 0, helped: 0, fixes: 0, last: "" };
        Object.keys(by).forEach(function (r) {
          var c = by[r];
          if (!c.a || !(c.n > 0)) return;
          anon.sent += 1;
          anon.helped += 1;
          anon.fixes += c.n;
          if (c.d > anon.last) anon.last = c.d;
        });
        var list = Object.keys(users).map(function (k) { return users[k]; })
          .concat(anon.fixes > 0 ? [anon] : [])
          .filter(function (u) { return u.fixes > 0; })
          .sort(function (a, b) {
            return (b.fixes - a.fixes) || (b.helped - a.helped) || String(a.joined).localeCompare(String(b.joined));
          });
        list.forEach(function (u, i) {
          u.rank = (i > 0 && list[i - 1].fixes === u.fixes && list[i - 1].helped === u.helped) ? list[i - 1].rank : i + 1;
          u.tier = tier(u.fixes);
        });
        return { list: list, people: Object.keys(users).length };
      });
  }

  /* ------------------------------------------------------------ the account link in the header */
  function chip() {
    if (!ON) return;
    var head = document.querySelector("header.nav .nav-in");
    if (!head) return;
    if (!document.getElementById("wfacc-chip-css")) {
      var st = document.createElement("style");
      st.id = "wfacc-chip-css";
      st.textContent =
        ".wfacc-chip{display:inline-flex;align-items:center;gap:.5rem;margin-inline-start:.9rem;padding:.35rem .15rem;border-bottom:1px solid rgba(240,199,94,.35);color:#e9dfc6;font-size:13px;text-decoration:none;white-space:nowrap;transition:border-color .2s,color .2s}" +
        ".wfacc-chip:hover{border-bottom-color:#f0c75e;color:#f6e0a3}" +
        ".wfacc-chip.is-active{border-bottom-color:#f0c75e;color:#f0c75e}" +
        ".wfacc-av{display:inline-grid;place-items:center;width:22px;height:22px;border:1px solid rgba(240,199,94,.6);background:#080b13;color:#f0c75e;font-weight:800;font-size:11px;overflow:hidden;flex:none}" +
        ".wfacc-chip.out::before{content:\"\";width:4px;height:4px;background:#f0c75e;transform:rotate(45deg)}" +
        ".wfacc-chip .wfacc-nm{max-width:9rem;overflow:hidden;text-overflow:ellipsis}" +
        ".wfacc-unread{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border:1px solid #ff6b6b;border-radius:999px;background:#d92323;color:#fff;font-weight:800;font-size:11px;line-height:1;box-shadow:0 0 0 2px rgba(217,35,35,.25)}" +
        "@media(max-width:860px){.wfacc-chip .wfacc-nm{display:none}.wfacc-chip{padding:.25rem;border-bottom:0}.wfacc-chip.out .wfacc-nm{display:inline}}";
      document.head.appendChild(st);
    }
    var a = document.getElementById("wfacc-chip");
    if (!a) {
      a = document.createElement("a");
      a.id = "wfacc-chip";
      a.href = BASE + "account.html";
      head.appendChild(a);
    }
    var here = /[/]account\.html$/.test(location.pathname);
    a.className = "wfacc-chip" + (session ? "" : " out") + (here ? " is-active" : "");
    a.textContent = "";
    if (session) {
      var nm = session.name || session.username;
      a.appendChild(avatarEl(nm, session.avatar));
      a.appendChild(el("span", "wfacc-nm", nm));
      a.title = "پنل کاربری (@" + session.username + ")";
      /* unread inbox messages ride on the header chip, on every page */
      if (unreadN > 0) {
        var bd = el("span", "wfacc-unread", unreadN > 99 ? faNum(99) + "+" : faNum(unreadN));
        bd.title = faNum(unreadN) + " پیام خوانده‌نشده در صندوق پیام";
        bd.setAttribute("aria-label", bd.title);
        a.appendChild(bd);
        a.href = BASE + "account.html#inbox";
      }
      checkUnread();
    } else {
      a.appendChild(el("span", "wfacc-nm", "ورود / ثبت‌نام"));
      a.title = "ورود یا ساخت اکانت";
    }
  }
  var unreadN = 0, unreadChecked = false;
  function checkUnread() {
    if (unreadChecked || !session) return;
    unreadChecked = true;
    myMessages().then(function (rows) {
      var n = (rows || []).filter(function (m) { return m.from_owner && !m.read_at; }).length;
      if (n !== unreadN) { unreadN = n; chip(); }
    }, function () { /* inbox not switched on yet: no badge */ });
  }
  function chipSoon() {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", chip);
    else chip();
  }
  subs.push(chip);
  chipSoon();

  window.WFACC = {
    on: ON,
    ERR: ERR,
    TIERS: TIERS,
    session: function () { return session; },
    signedIn: function () { return !!session; },
    onChange: function (f) { subs.push(f); },
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    changePassword: changePassword,
    profile: profile,
    updateProfile: updateProfile,
    setAvatar: setAvatar,
    avatarEl: avatarEl,
    validAvatar: validAvatar,
    myReports: myReports,
    addReport: addReport,
    dropReport: dropReport,
    myReplies: myReplies,
    sendReply: sendReply,
    myMessages: myMessages,
    sendMessage: sendMessage,
    markMessagesRead: markMessagesRead,
    markMessageRead: markMessageRead,
    deleteMe: deleteMe,
    usernameTaken: usernameTaken,
    credits: credits,
    state: state,
    board: board,
    validUser: validUser,
    validPass: validPass,
    cleanUser: cleanUser,
    tier: tier,
    nextTier: nextTier,
    faNum: faNum,
    jdate: jdate,
    el: el,
    initial: initial,
    base: BASE
  };
})();

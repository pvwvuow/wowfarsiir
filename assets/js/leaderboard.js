/* wowfarsi leaderboard v4 (30 Nov 2026): who helped the addon most with their reports.
   WFLB.render(container, opt). Needs wf-account.js.
   - list (default): a slim ranked list, for the side column of the report page.
     data-top on the container (or opt.top) = rows, data-flat = no own frame and title.
   - opt.full: the real board for the account panel: totals, a podium for the top 3 and a
     ranked table (rank, player, tier, helpful reports, lines).
   opt.onData(result) is called once the board is loaded.
   Score = lines fixed or translated thanks to a player's reports (public ledger
   pvwvuow/wowfa2 docs/credits.json). Only players who sent reports with their account and left
   "show me on the leaderboard" on. */
(function () {
  "use strict";
  if (window.WFLB) return;

  function render(box, opt) {
    var A = window.WFACC;
    if (!box || !A || !A.on) return;
    opt = opt || {};
    var top = parseInt(box.getAttribute("data-top"), 10) || opt.top || 20;
    var flat = opt.full || box.hasAttribute("data-flat");
    var el = A.el, faNum = A.faNum;

    var card = el("div", flat ? "lb" : "lb ac-surface");
    if (!flat) {
      var head = el("h3", "ac-h lb-head", "لیدربرد");
      head.appendChild(el("small", "", "Top " + top));
      card.appendChild(head);
    }
    var body = el("div", "lb-body");
    for (var i = 0; i < 5; i++) body.appendChild(el("div", "lb-skel"));
    card.appendChild(body);
    box.textContent = "";
    box.appendChild(card);

    var me = A.session() && A.session().username;
    /* the anonymous entry (all anonymous reports summed) has no @name */
    function handle(u) { return u.anon ? "\u0647\u0645\u0647\u0654 \u06af\u0632\u0627\u0631\u0634\u200c\u0647\u0627\u06cc \u0628\u06cc\u200c\u0646\u0627\u0645" : "@" + u.username; }
    function people(list) { return list.filter(function (u) { return !u.anon; }).length; }

    /* ---------- the slim list (report page) ---------- */
    function row(u) {
      var li = el("li", "lb-row" + (u.rank <= 3 ? " r" + u.rank : "") + (u.username === me ? " me" : ""));
      li.title = handle(u) + " · " + faNum(u.helped) + " گزارش مفید از " + faNum(u.sent);
      li.appendChild(el("span", "lb-pos", faNum(u.rank)));
      li.appendChild(A.avatarEl(u.name, u.avatar, "lb-av"));
      var nm = el("span", "lb-nm");
      nm.appendChild(el("b", "", u.name));
      var t = el("small", "", u.tier.name);
      t.style.color = u.tier.color;
      nm.appendChild(t);
      li.appendChild(nm);
      var sc = el("span", "lb-sc");
      sc.appendChild(el("b", "", faNum(u.fixes)));
      sc.appendChild(el("small", "", "خط"));
      li.appendChild(sc);
      return li;
    }
    function foot(list, total) {
      var f = el("div", "lb-foot");
      if (list.length) f.appendChild(el("span", "", faNum(people(list)) + " بازیکن، " + faNum(total) + " خط درست‌شده"));
      var a;
      if (!A.session()) {
        f.appendChild(el("span", "", "با اکانت گزارش بفرست تا اسمت این‌جا بیاید."));
        a = el("a", "ab wide", "ورود / ثبت‌نام");
        a.href = A.base + "account.html?next=report.html";
      } else {
        a = el("a", "ab wide", "پنل کاربری من");
        a.href = A.base + "account.html";
      }
      f.appendChild(a);
      return f;
    }
    function drawList(list, total) {
      if (!list.length) {
        body.appendChild(el("p", "lb-empty", "هنوز کسی در جدول نیست. اولین نفری باش که گزارشش یک خط را درست می‌کند."));
      } else {
        var ol = el("ol", "lb-list");
        var shown = list.slice(0, top);
        shown.forEach(function (u) { ol.appendChild(row(u)); });
        if (me && !shown.some(function (u) { return u.username === me; })) {
          var mine = list.filter(function (u) { return u.username === me; })[0];
          if (mine) { ol.appendChild(el("li", "lb-gap", "⋯")); ol.appendChild(row(mine)); }
        }
        body.appendChild(ol);
      }
      card.appendChild(foot(list, total));
    }

    /* ---------- the full board (account panel) ---------- */
    function slot(u, place) {
      var s = el("div", "lbf-slot p" + place + (u ? "" : " empty") + (u && u.username === me ? " me" : ""));
      s.appendChild(el("i", "", faNum(place)));
      if (u) s.appendChild(A.avatarEl(u.name, u.avatar, "lb-av lg"));
      s.appendChild(el("b", "", u ? u.name : "جای خالی"));
      var t = el("small", "", u ? u.tier.name : "\u00a0");
      if (u) t.style.color = u.tier.color;
      s.appendChild(t);
      s.appendChild(el("em", "", u ? faNum(u.fixes) + " خط" : "–"));
      if (u) s.title = handle(u);
      return s;
    }
    function trow(u) {
      var tr = el("tr", u.username === me ? "me" : "");
      tr.appendChild(el("td", "r", faNum(u.rank)));
      var nm = el("td", "nm");
      nm.appendChild(A.avatarEl(u.name, u.avatar, "lb-av"));
      var nmt = el("span", "lb-nmt");
      nmt.appendChild(el("b", "", u.name));
      nmt.appendChild(el("small", "", handle(u)));
      nm.appendChild(nmt);
      tr.appendChild(nm);
      var t = el("td", "n hide"), ts = el("span", "t", u.tier.name);
      ts.style.color = u.tier.color;
      t.appendChild(ts);
      tr.appendChild(t);
      tr.appendChild(el("td", "n hide", faNum(u.helped) + " از " + faNum(u.sent)));
      var sc = el("td", "n s");
      sc.appendChild(el("b", "", faNum(u.fixes)));
      tr.appendChild(sc);
      return tr;
    }
    function drawFull(list, total) {
      var wrap = el("div", "lbf");
      var mine = me ? list.filter(function (u) { return u.username === me; })[0] : null;
      var sum = el("div", "lbf-sum");
      [["بازیکن در جدول", faNum(people(list))], ["خط درست‌شده", faNum(total)], ["رتبهٔ تو", mine ? "#" + faNum(mine.rank) : "–"]].forEach(function (x) {
        var c = el("div");
        c.appendChild(el("span", "", x[0]));
        c.appendChild(el("b", "", x[1]));
        sum.appendChild(c);
      });
      wrap.appendChild(sum);
      var pod = el("div", "lbf-pod");
      [2, 1, 3].forEach(function (p) { pod.appendChild(slot(list[p - 1] || null, p)); });
      wrap.appendChild(pod);
      var rest = list.slice(3, top);
      var showMe = mine && mine.rank > 3 && !rest.some(function (u) { return u.username === me; });
      if (rest.length || showMe) {
        var t = el("table", "lbf-tbl"), th = el("tr");
        [["#", "n"], ["بازیکن", ""], ["رنک", "n hide"], ["گزارش مفید", "n hide"], ["خط", "n"]].forEach(function (h) { th.appendChild(el("th", h[1], h[0])); });
        var thead = el("thead");
        thead.appendChild(th);
        t.appendChild(thead);
        var tb = el("tbody");
        rest.forEach(function (u) { tb.appendChild(trow(u)); });
        if (showMe) {
          var g = el("tr", "gap"), gt = el("td", "", "⋯");
          gt.colSpan = 5;
          g.appendChild(gt);
          tb.appendChild(g);
          tb.appendChild(trow(mine));
        }
        t.appendChild(tb);
        wrap.appendChild(t);
      }
      if (!list.length) wrap.appendChild(el("p", "lbf-note", "هنوز کسی امتیاز نگرفته. اولین گزارشی که یک خط را درست کند، صاحبش را به جایگاه اول می‌برد."));
      body.appendChild(wrap);
    }

    A.board().then(function (res) {
      body.textContent = "";
      var list = res.list;
      var total = list.reduce(function (s, u) { return s + u.fixes; }, 0);
      if (opt.full) drawFull(list, total); else drawList(list, total);
      if (opt.onData) opt.onData(res);
    }, function () {
      body.textContent = "";
      body.appendChild(el("p", "lb-empty", "لیدربرد الان باز نشد. اینترنت یا فیلترشکن را چک کن و صفحه را دوباره باز کن."));
    });
  }

  window.WFLB = { render: render };
})();

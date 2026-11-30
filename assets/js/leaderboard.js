/* wowfarsi leaderboard (30 Nov 2026): who helped the addon most with their reports.
   WFLB.render(container, { top: 20 }) draws the card into container. Needs wf-account.js.
   Score = lines that were fixed or translated thanks to a player's reports (public ledger
   pvwvuow/wowfa2 docs/credits.json); "helpful" = reports that fixed at least one line.
   Only players who sent reports with their account and left "show me on the leaderboard" on.
   If the account part is off or can not be reached the card is not shown. */
(function () {
  "use strict";
  if (window.WFLB) return;

  function render(box, opt) {
    var A = window.WFACC;
    if (!box || !A || !A.on) return;
    opt = opt || {};
    var top = opt.top || 20;
    var el = A.el, faNum = A.faNum;

    var card = el("div", "ad-card lb-card");
    card.appendChild(el("h3", "ac-h", "لیدربرد گزارش‌دهنده‌ها"));
    card.appendChild(el("p", "lb-lead",
      "هر خطی که با گزارش یک بازیکن ترجمه یا درست شد، یک امتیاز برای اوست. برای آمدن به این جدول، گزارش را با اکانتت بفرست."));
    var body = el("div", "lb-body");
    body.appendChild(el("p", "ac-empty", "در حال بارگذاری…"));
    card.appendChild(body);
    box.textContent = "";
    box.appendChild(card);

    function cta() {
      var row = el("div", "lb-cta");
      var s = A.session();
      if (!s) {
        var a = el("a", "btn btn-stone", "ساخت اکانت / ورود");
        a.href = A.base + "account.html";
        row.appendChild(a);
        row.appendChild(el("span", "", "تا اسمت این‌جا بیاید."));
      } else {
        var b = el("a", "btn btn-stone", "پنل کاربری من");
        b.href = A.base + "account.html";
        row.appendChild(b);
      }
      return row;
    }

    A.board().then(function (res) {
      body.textContent = "";
      var list = res.list;
      if (!list.length) {
        body.appendChild(el("p", "ac-empty",
          "هنوز کسی در جدول نیست. اولین نفری باش که گزارشش باعث یک اصلاح می‌شود."));
        body.appendChild(cta());
        return;
      }
      var me = A.session() && A.session().username;
      var t = el("table", "lb-table");
      var thead = el("thead"), hr = el("tr");
      [["", "lb-rank"], ["بازیکن", ""], ["اصلاح‌ها", "lb-num"], ["گزارش مفید", "lb-num lb-hide"], ["رتبه", "lb-num lb-hide"]].forEach(function (h) {
        hr.appendChild(el("th", h[1], h[0]));
      });
      thead.appendChild(hr);
      t.appendChild(thead);
      var tb = el("tbody");
      function row(u) {
        var tr = el("tr", u.username === me ? "me" : "");
        tr.appendChild(el("td", "lb-rank" + (u.rank <= 3 ? " r" + u.rank : ""), faNum(u.rank)));
        var who = el("td"), w = el("div", "lb-who");
        var av = el("span", "lb-av", A.initial(u.name));
        av.style.setProperty("--tier", u.tier.color);
        w.appendChild(av);
        var nm = el("span", "lb-nm");
        nm.appendChild(el("b", "", u.name));
        nm.appendChild(el("small", "", "@" + u.username));
        w.appendChild(nm);
        who.appendChild(w);
        tr.appendChild(who);
        var fx = el("td", "lb-num");
        fx.appendChild(el("b", "", faNum(u.fixes)));
        tr.appendChild(fx);
        tr.appendChild(el("td", "lb-num lb-hide", faNum(u.helped) + " از " + faNum(u.sent)));
        var tc = el("td", "lb-num lb-hide"), tt = el("span", "lb-t", u.tier.name);
        tt.style.color = u.tier.color;
        tc.appendChild(tt);
        tr.appendChild(tc);
        return tr;
      }
      var shown = list.slice(0, top);
      shown.forEach(function (u) { tb.appendChild(row(u)); });
      if (me && !shown.some(function (u) { return u.username === me; })) {
        var mine = list.filter(function (u) { return u.username === me; })[0];
        if (mine) {
          var gap = el("tr", "gap");
          var gtd = el("td", "", "⋯");
          gtd.colSpan = 5;
          gap.appendChild(gtd);
          tb.appendChild(gap);
          tb.appendChild(row(mine));
        }
      }
      t.appendChild(tb);
      body.appendChild(t);
      var total = list.reduce(function (s, u) { return s + u.fixes; }, 0);
      body.appendChild(el("p", "lb-foot",
        faNum(list.length) + " بازیکن با گزارش‌هایشان " + faNum(total) + " خط را درست کرده‌اند. " +
        "رتبه‌ها: Common از ۱ اصلاح، Uncommon از ۱۰، Rare از ۵۰، Epic از ۱۵۰ و Legendary از ۴۰۰."));
      body.appendChild(cta());
      if (opt.onData) opt.onData(res);
    }, function () {
      box.textContent = "";
    });
  }

  window.WFLB = { render: render };
})();

/* wowfarsi leaderboard v2 (30 Nov 2026): who helped the addon most with their reports.
   WFLB.render(container, opt) draws a slim ranked list into container. Needs wf-account.js.
   opt.top (or data-top on the container): how many rows, default 20.
   opt.bare: no own panel and title (the account panel draws those), errors stay visible.
   opt.onData(result): called with the board once it is loaded.
   Score = lines fixed or translated thanks to a player's reports (public ledger
   pvwvuow/wowfa2 docs/credits.json). Only players who sent reports with their account and left
   "show me on the leaderboard" on. If the account part is off or can not be reached, a normal
   container is emptied (the report page then hides the column). */
(function () {
  "use strict";
  if (window.WFLB) return;

  function render(box, opt) {
    var A = window.WFACC;
    if (!box || !A || !A.on) return;
    opt = opt || {};
    var top = parseInt(box.getAttribute("data-top"), 10) || opt.top || 20;
    var bare = !!opt.bare;
    var el = A.el, faNum = A.faNum;

    var card = el("div", bare ? "lb" : "lb ac-surface");
    if (!bare) {
      var head = el("div", "lb-head");
      head.appendChild(el("h3", "", "لیدربرد"));
      head.appendChild(el("span", "", "خط‌های درست‌شده"));
      card.appendChild(head);
    }
    var body = el("div", "lb-body");
    for (var i = 0; i < 5; i++) body.appendChild(el("div", "lb-skel"));
    card.appendChild(body);
    box.textContent = "";
    box.appendChild(card);

    function foot(list, total) {
      var f = el("div", "lb-foot");
      if (list.length) f.appendChild(el("span", "", faNum(list.length) + " بازیکن، " + faNum(total) + " خط درست‌شده"));
      var s = A.session(), a;
      if (!s) {
        f.appendChild(el("span", "", "با اکانت گزارش بفرست تا اسمت این‌جا بیاید."));
        a = el("a", "ac-btn ghost block", "ورود / ثبت‌نام");
        a.href = A.base + "account.html?next=report.html";
      } else {
        a = el("a", "ac-btn ghost block", "پنل کاربری من");
        a.href = A.base + "account.html";
      }
      f.appendChild(a);
      return f;
    }

    function row(u, me) {
      var li = el("li", "lb-row" + (u.rank <= 3 ? " r" + u.rank : "") + (u.username === me ? " me" : ""));
      li.title = "@" + u.username + " · " + faNum(u.helped) + " گزارش مفید از " + faNum(u.sent);
      li.appendChild(el("span", "lb-pos", faNum(u.rank)));
      var av = el("span", "lb-av", A.initial(u.name));
      av.style.setProperty("--tier", u.tier.color);
      li.appendChild(av);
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

    A.board().then(function (res) {
      body.textContent = "";
      var list = res.list;
      var me = A.session() && A.session().username;
      var total = list.reduce(function (s, u) { return s + u.fixes; }, 0);
      if (!list.length) {
        body.appendChild(el("p", "lb-empty", "هنوز کسی در جدول نیست. اولین نفری باش که گزارشش یک خط را درست می‌کند."));
      } else {
        var ol = el("ol", "lb-list");
        var shown = list.slice(0, top);
        shown.forEach(function (u) { ol.appendChild(row(u, me)); });
        if (me && !shown.some(function (u) { return u.username === me; })) {
          var mine = list.filter(function (u) { return u.username === me; })[0];
          if (mine) {
            ol.appendChild(el("li", "lb-gap", "⋯"));
            ol.appendChild(row(mine, me));
          }
        }
        body.appendChild(ol);
      }
      if (!bare) card.appendChild(foot(list, total));
      if (opt.onData) opt.onData(res);
    }, function () {
      if (bare) {
        body.textContent = "";
        body.appendChild(el("p", "lb-empty", "لیدربرد الان باز نشد. اینترنت یا فیلترشکن را چک کن و صفحه را دوباره باز کن."));
      } else {
        box.textContent = "";
      }
    });
  }

  window.WFLB = { render: render };
})();

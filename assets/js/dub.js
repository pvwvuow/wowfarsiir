(function () {
  'use strict';
  var CDN = 'https://cdn.jsdelivr.net/gh/pvwvuow/wowfarsi-addon@main/screenshots/';
  var EN = 'https://wow.zamimg.com/wowsounds/';
  var NPC = {
    dwarf: { name: 'کوتوله', art: 'npc-dwarf.webp', lines: [['سلام (۱)', 547893], ['سلام (۲)', 547899], ['عصبانی', 547906], ['خداحافظی', 547896]] },
    goblin: { name: 'گابلین', art: 'npc-goblin.webp', lines: [['سلام (۱)', 550805], ['سلام (۲)', 550819], ['عصبانی', 550815], ['خداحافظی', 550814]] }
  };
  var cur = 'dwarf', mode = 'both', token = 0;
  var $ = function (id) { return document.getElementById(id); };
  var chat = $('dub-chat'), opts = $('dub-opts'), npcBtn = $('dub-npc');
  if (!chat || !opts || !npcBtn) return;
  // one player for everything: a player that was started by the click may play the next sound too,
  // a new Audio() created later (after the first sound ended) is blocked by Safari and phones
  var A = new Audio();
  A.preload = 'auto';

  function clock() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function line(cls, html) {
    var p = document.createElement('p');
    p.className = cls;
    p.innerHTML = '<span class="c-t">' + clock() + '</span>' + html;
    chat.appendChild(p);
    while (chat.children.length > 40) chat.removeChild(chat.firstChild);
    chat.scrollTop = chat.scrollHeight;
  }
  function stop() {
    token++;
    A.onended = null; A.onerror = null;
    try { A.pause(); } catch (e) { }
    npcBtn.classList.remove('is-talk');
  }
  function play(url, done, fail) {
    var my = token, over = false;
    var end = function (f) { if (my === token && !over) { over = true; f(); } };
    A.onended = function () { end(done); };
    A.onerror = function () { end(fail); };
    A.src = url;
    var pr = A.play();
    if (pr && pr.catch) pr.catch(function () { end(fail); });
  }
  function talk(i) {
    var n = NPC[cur], l = n.lines[i];
    stop();
    var my = token, steps = [];
    if (mode !== 'fa') steps.push('en');
    if (mode !== 'en') steps.push('fa');
    npcBtn.classList.add('is-talk');
    (function next(k) {
      if (my !== token) return;
      if (k >= steps.length) { npcBtn.classList.remove('is-talk'); return; }
      var en = steps[k] === 'en';
      line('c-say', '<b>[' + n.name + ']</b> می‌گوید: <span class="c-lang">' + (en ? '(صدای انگلیسی بازی)' : '(دوبلهٔ فارسی)') + '</span> ♪ ' + l[0]);
      play(en ? EN + l[1] : CDN + 'fa-' + l[1] + '.mp3', function () { next(k + 1); }, function () {
        line('c-sys', 'این صدا بارگذاری نشد، یک بار دیگر امتحان کن.');
        next(k + 1);
      });
    })(0);
  }
  function build() {
    var n = NPC[cur], img = $('dub-npc-img');
    img.src = CDN + n.art;
    img.alt = 'NPC ' + n.name;
    $('dub-tip-name').textContent = n.name;
    $('dub-gossip-title').textContent = n.name;
    opts.innerHTML = '';
    n.lines.forEach(function (l, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wow-opt'; b.textContent = l[0];
      b.addEventListener('click', function () { talk(i); });
      opts.appendChild(b);
    });
  }
  function pick(k) {
    if (!NPC[k] || k === cur) return;
    stop(); cur = k;
    Array.prototype.forEach.call(document.querySelectorAll('.wow-unit'), function (u) {
      var on = u.getAttribute('data-npc') === k;
      u.classList.toggle('is-on', on); u.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    build();
    line('c-sys', 'شما ' + NPC[k].name + ' را انتخاب کردید.');
  }
  Array.prototype.forEach.call(document.querySelectorAll('.wow-unit'), function (u) {
    u.addEventListener('click', function () { pick(u.getAttribute('data-npc')); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('input[name="dubmode"]'), function (r) {
    r.addEventListener('change', function () { if (r.checked) mode = r.value; });
  });
  npcBtn.addEventListener('click', function () { talk(0); });
  $('dub-bye').addEventListener('click', function () { stop(); line('c-say', '<b>[' + NPC[cur].name + ']</b> می‌گوید: به سلامت.'); });
  window.addEventListener('pagehide', stop);
  build();
  line('c-sys', 'WoWFA voice: روی NPC یا یکی از گزینه‌ها کلیک کن تا صدایش را بشنوی.');
})();

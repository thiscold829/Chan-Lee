(function () {
  var root = document.documentElement;
  root.classList.add('js');

  // 언어 전환(모든 쪽에서 같은 선택을 기억한다)
  function store(key, val) {
    try {
      if (val === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, val);
    } catch (e) { /* 저장을 못 써도 화면은 그대로 동작 */ }
    return null;
  }
  function setLang(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    var nodes = document.querySelectorAll('[data-' + lang + ']');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = nodes[i].getAttribute('data-' + lang);
    var btns = document.querySelectorAll('[data-set-lang]');
    for (var j = 0; j < btns.length; j++) btns[j].setAttribute('aria-pressed', String(btns[j].getAttribute('data-set-lang') === lang));
    var title = root.getAttribute('data-title-' + lang);
    if (title) document.title = title;
  }
  var saved = store('lang');
  if (saved === 'ko') setLang('ko');
  root.classList.add('lang-ready');  // 한글로 바꾼 뒤에 보이게(영문이 먼저 비치지 않도록)
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-set-lang]') : null;
    if (!b) return;
    var lang = b.getAttribute('data-set-lang');
    setLang(lang);
    store('lang', lang);
  });

  // 첫 화면: 낱말에 올리면 오른쪽 그림이 그 증거로 바뀜
  var plate = document.querySelector('.plate');
  function show(key) {
    if (!plate) return;
    var els = plate.querySelectorAll('[data-for]');
    for (var i = 0; i < els.length; i++) els[i].classList.toggle('is-on', els[i].getAttribute('data-for') === key);
  }
  var roles = document.querySelectorAll('.role');
  var canHover = window.matchMedia && window.matchMedia('(hover:hover)').matches;
  for (var r = 0; r < roles.length; r++) {
    (function (el) {
      var key = el.getAttribute('data-key');
      if (canHover) el.addEventListener('mouseenter', function () { show(key); });
      el.addEventListener('focus', function () { show(key); });
      el.addEventListener('blur', function () { show('portrait'); });
    })(roles[r]);
  }
  var list = document.querySelector('.roles');
  if (list && canHover) list.addEventListener('mouseleave', function () { show('portrait'); });

  // 들어올 때 한 번
  function enter() {
    root.classList.add('is-in');
    window.setTimeout(function () { root.classList.add('is-done'); }, 1800);
  }
  var started = false;
  function start() { if (!started) { started = true; window.requestAnimationFrame(enter); } }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  window.setTimeout(start, 900);
})();

// 연락 카드: 메일 주소를 누르면 명함이 뜨고, 복사·바로가기 단추
(function () {
  var root = document.documentElement;
  var card = document.getElementById('card');
  if (!card) return;
  var lastFocus = null;
  function openCard() {
    lastFocus = document.activeElement;
    card.hidden = false;
    root.classList.add('is-card');
    var x = card.querySelector('.card__x');
    if (x) x.focus();
  }
  function closeCard() {
    if (card.hidden) return;
    card.hidden = true;
    root.classList.remove('is-card');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (err) { /* 복사가 막힌 환경 */ }
    document.body.removeChild(ta);
  }
  function copied(btn) {
    var lang = root.getAttribute('data-lang') || 'en';
    btn.textContent = btn.getAttribute('data-done-' + lang);
    btn.classList.add('is-done');
    window.setTimeout(function () {
      btn.textContent = btn.getAttribute('data-' + (root.getAttribute('data-lang') || 'en'));
      btn.classList.remove('is-done');
    }, 1600);
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-card]')) { e.preventDefault(); openCard(); return; }
    if (t.closest('[data-card-close]')) { closeCard(); return; }
    var cp = t.closest('[data-copy]');
    if (!cp) return;
    var text = cp.getAttribute('data-copy');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { copied(cp); }, function () { fallbackCopy(text); copied(cp); });
    } else { fallbackCopy(text); copied(cp); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCard(); });
})();

// 기울어지는 카드: 포인터를 따라 무게감 있게 기울고(관성), 빛을 받는 쪽이 밝아지며 하이라이트가 지나간다
(function () {
  var mq = window.matchMedia;
  if (!mq || !mq('(hover:hover) and (pointer:fine)').matches || mq('(prefers-reduced-motion:reduce)').matches) return;
  var els = document.querySelectorAll('[data-tilt]');
  for (var i = 0; i < els.length; i++) {
    (function (el) {
      var max = parseFloat(el.getAttribute('data-tilt')) || 6;
      var lift = parseFloat(el.getAttribute('data-lift') || '1.02');
      var glare = document.createElement('span');
      glare.className = 'tilt__glare';
      el.appendChild(glare);
      el.classList.add('tilt');
      var cur = { x: 0, y: 0, g: 0.5, h: 0.5, l: 0 }, tgt = { x: 0, y: 0, g: 0.5, h: 0.5, l: 0 };
      var over = false, raf = null;
      function step() {
        raf = null;
        var done = true, key, d;
        for (key in tgt) {
          d = tgt[key] - cur[key];
          if (Math.abs(d) > 0.0015) done = false;
          cur[key] += d * 0.13;
        }
        var rx = cur.x * max, ry = cur.y * max, s = 1 + (lift - 1) * cur.l;
        el.style.transform = 'perspective(1100px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) scale3d(' + s.toFixed(4) + ',' + s.toFixed(4) + ',1)';
        el.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        el.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        el.style.setProperty('--gx', (cur.g * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (cur.h * 100).toFixed(1) + '%');
        el.style.setProperty('--sx', (-ry * 1.8).toFixed(1) + 'px');
        el.style.setProperty('--sy', (34 + rx * 1.8 + cur.l * 12).toFixed(1) + 'px');
        el.style.setProperty('--sb', (70 + cur.l * 24).toFixed(1) + 'px');
        if (!done) raf = window.requestAnimationFrame(step);
        else if (!over) { el.style.transform = ''; el.classList.remove('is-tilt'); }
      }
      function kick() { if (!raf) raf = window.requestAnimationFrame(step); }
      el.addEventListener('pointerenter', function () { over = true; tgt.l = 1; el.classList.add('is-tilt'); kick(); });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        var py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        tgt.x = (0.5 - py) * 2; tgt.y = (px - 0.5) * 2; tgt.g = px; tgt.h = py;
        kick();
      });
      el.addEventListener('pointerleave', function () { over = false; tgt.x = 0; tgt.y = 0; tgt.l = 0; tgt.g = 0.5; tgt.h = 0.5; kick(); });
    })(els[i]);
  }
})();

// 59판: 뜻 단위 줄바꿈
// 낱말 사이마다 이음 세기를 매겨(문장 끝 < 쉼표 < 보통 < 붙어 읽는 말) 가장 느슨한 곳부터 나눈 마디 나무를 만들고,
// 한 줄에 들어가는 가장 큰 마디는 끊지 않는다. 짧은 글(제목, 줄 수가 늘지 않는 글, 쉼표로 늘어놓은 목록)은 문장과 쉼표 마디까지,
// 긴 글은 붙어 읽는 말만 묶는다. 언어나 너비가 바뀌면 다시 잰다
(function () {
  if (!('ResizeObserver' in window)) return;
  var ALLH = /^[가-힣]+$/, HAN = /[가-힣]/;
  var S_END = /[.?!]["'”’)\]]*$/, C_END = /[,;:]["'”’)\]]*$/;
  var MARK = /^[·\/~|&+=→×]$/;
  var EN_FWD = /^(a|an|the|to|of|in|on|at|by|as|or|and|for|nor|my|no|not|its|is|be|so|if|per|via)$/i;
  var MON = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December)\.?$/;
  var DEP =/^(수|것|때|뒤|중|등|데|듯|뿐|줄|적|만큼|대로|채)/;
  var SKIP = 'svg, title, option, script, style, textarea, .bar, nav, .crumb, .msheet, button, select, .sr';
  var HEAD = 'h1, h2, h3, h4';
  var PROSE = '.wk__p';
  var bare = function (w) { return w.replace(/^["'“‘(\[]+|["'”’)\].,;:?!]+$/g, ''); };

  // a와 b 사이의 이음 세기: -2 문장 끝, -1 쉼표 마디 끝, 0 끊어도 됨, 1~3 붙여 읽음(클수록 단단)
  function link(a, b) {
    if (MARK.test(b)) return 3;                                   // '·', '/'는 앞말에 붙임
    if (a === '·') return -1;
    if (S_END.test(a)) return -2;
    if (C_END.test(a)) return -1;
    if (MARK.test(a)) return 2;                                   // '/', '~' 뒤는 뒷말과 함께(나눠야 하면 '~' 뒤에서)
    var x = bare(a), y = bare(b);
    if (/^[0-9]/.test(x) && /^[0-9]/.test(y) && x.length <= 6) return 3;            // 2026년 2월
    if (MON.test(x) && /^[0-9]/.test(y)) return 3;                                   // Jul 2023
    if (/^[A-Z]{2,}$/.test(x) && /^(19|20)[0-9]{2}$/.test(y)) return 2;              // EMNLP 2025
    if (/^[0-9]/.test(x) && x.length <= 6 && !EN_FWD.test(y)) return /^[A-Z][a-z]/.test(y) ? 1 : 2;  // 4개년 로드맵(2025 Industry는 약하게, 2023 to는 아님)
    if (/^[A-Z][A-Za-z]+$/.test(x) && /^[A-Z]/.test(y)) return 2;                     // Claude Code
    if (/^[A-Za-z][A-Za-z0-9]{0,5}$/.test(x) && ALLH.test(y)) return 2;              // KACE 통합플랫폼, AI 담당자
    if (/^[A-Z]{1,3}$/.test(x)) return 2;                                            // AI cannot
    if (ALLH.test(y) && DEP.test(y) && y.length <= 3) return 2;                       // 할 수, 확인한 뒤
    if (ALLH.test(x) && x.length === 1) return 2;                                     // 매 메시지, 그 일의, 왜 하는지
    if (ALLH.test(x) && x.length === 2 && !/[고며려게해어아여]$/.test(x)) return 1;   // 제가 정하고, 모든 결과물을
    if (ALLH.test(y) && y.length === 1) return 1;                                     // 도구와 앱
    if (EN_FWD.test(x)) return 1;                                                     // the plan, and review
    return 0;
  }

  function tree(text) {
    // 낱말은 띄어쓰기로 나누고, '센터(2022'처럼 괄호가 붙은 곳은 괄호 앞에서도 나눌 수 있게 함(사이 띄움 없이)
    var w = [], G = [];
    text.split(/ +/).filter(Boolean).forEach(function (x) {
      x.replace(/([가-힣A-Za-z])\(/g, '$1\u0001(').split('\u0001').forEach(function (p, j, all) {
        w.push(p); G.push(j < all.length - 1);
      });
    });
    if (w.length < 2) return null;
    var L = [];
    for (var i = 0; i + 1 < w.length; i++) L.push(G[i] ? 1 : link(w[i], w[i + 1]));
    // 문장마다 끝 줄에 낱말 하나만 남지 않게 끝 낱말은 앞말과 묶음(쉼표 너머는 약하게)
    for (var st = 0, k = 0; k < w.length; k++) {
      if (k < w.length - 1 && L[k] !== -2) continue;
      if (k - st >= 2 && L[k - 1] > -2 && L[k - 1] < 2) L[k - 1] = L[k - 1] < 0 ? 1 : 2;
      st = k + 1;
    }
    // 한가운데를 찾을 때 쓰는 너비 어림(한글은 영문 글자의 두 배 가까이)
    var len = w.map(function (x) { return x.length + 1 + (x.match(/[가-힣]/g) || []).length * 0.8; });
    function node(lo, hi) {
      if (lo === hi) return {word: w[lo], n: len[lo], e: L[lo], g: G[lo]};
      var m = 9, i, cut = [];
      for (i = lo; i < hi; i++) m = Math.min(m, L[i]);
      if (m <= 0) { for (i = lo; i < hi; i++) if (L[i] === m) cut.push(i); }
      else {  // 붙어 읽는 말이 길면 가장 느슨한 이음 가운데 글자 수로 한가운데에 가까운 곳에서 둘로
        var all = 0, run = 0, best = -1, gap = 1e9;
        for (i = lo; i <= hi; i++) all += len[i];
        for (i = lo; i < hi; i++) { run += len[i]; if (L[i] === m && Math.abs(all / 2 - run) < gap) { gap = Math.abs(all / 2 - run); best = i; } }
        cut.push(best);
      }
      var kids = [], s = lo, n = 0;
      cut.concat(hi).forEach(function (c) { kids.push(node(s, c)); s = c + 1; });
      kids.forEach(function (k) { n += k.n; });
      return {lvl: m, kids: kids, n: n, e: L[hi], g: G[hi]};
    }
    var r = node(0, w.length - 1);
    r.ns = 1;
    r.nw = w.length;
    L.forEach(function (x) { if (x === -2) r.ns++; });
    return r;
  }

  function dom(nd) {
    if (nd.word !== undefined) {  // '봉사·대외활동', 'AI-assisted'처럼 안에서 끊길 수 있는 낱말은 따로 싸서 통째로 둘 수 있게
      if (!/[^\s][·\/\-‐][^\s]|[’”")\]][가-힣]/.test(nd.word)) return document.createTextNode(nd.word);  // ‘탈중앙’은처럼 따옴표 뒤 조사도
      nd.el = document.createElement('l-w');
      nd.el.textContent = nd.word;
      return nd.el;
    }
    var e = document.createElement(nd.lvl === -2 ? 'l-s' : nd.lvl === -1 ? 'l-c' : 'l-p');
    nd.kids.forEach(function (k, i) {
      // 괄호 앞 이음은 <wbr>이 아니라 l-g(묶인 마디 안에서는 사라지는 끊을 자리). 크롬은 nowrap 안에서도 <wbr>에서 끊음
      if (i) e.appendChild(nd.kids[i - 1].g ? document.createElement('l-g') : document.createTextNode(' '));
      e.appendChild(dom(k));
    });
    nd.el = e;
    return e;
  }

  function build(el, text) {
    var r = tree(text);
    el.__lb = r ? {text: text, root: r} : null;
    if (!r) return;
    el.textContent = '';
    el.appendChild(dom(r));
  }

  function each(nd, f) { if (nd.el) f(nd); if (nd.kids) nd.kids.forEach(function (k) { each(k, f); }); }

  function block(el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      var d = getComputedStyle(e).display;
      if (d !== 'inline' && d !== 'contents') return e;
    }
    return document.body;
  }

  // 마디를 고른 대로 넘겼을 때의 너비와 뒤 이음(낱말 너비는 글자 수로 나눠 어림)
  // f < 1이면 한 줄을 넘는 말마디 속은 더 잘게 묶음(큰 덩어리가 앞 낱말을 줄 끝에 홀로 남기지 않게)
  function inner(nd, lim, av, f) { return f < 1 && nd.w > av && nd.lvl >= 0 ? Math.min(lim, av * f) : lim; }
  function atoms(nd, lim, min, out, av, f) {
    if (nd.word !== undefined) { out.push({w: nd.el ? nd.w : nd.pw * nd.n, e: nd.e, g: nd.g, leaf: 1}); return out; }
    if (nd.w <= lim && nd.lvl >= min || (nd.lvl >= 3 && nd.w <= av || nd.lvl >= 2 && nd.w <= av * 0.75)) { out.push({w: nd.w, e: nd.e, g: nd.g}); return out; }
    var pw = nd.w / nd.n, sub = inner(nd, lim, av, f);
    nd.kids.forEach(function (k) { if (k.word !== undefined) k.pw = pw; atoms(k, sub, min, out, av, f); });
    return out;
  }
  // 차례로 채웠을 때의 줄 수, 쉼표 따위에서 반도 못 채우고 넘어간 줄의 수(문장 끝이나 괄호 앞에서 넘어간 줄은 괜찮음),
  // 마지막 줄에 낱말 하나만 남는지
  function lines(ws, av, sp) {
    var n = 1, x = 0, prev = null, thin = 0, row = 0;
    ws.forEach(function (a) {
      if (x > 0 && x + sp + a.w <= av) { x += sp + a.w; prev = a; row++; return; }
      if (x > 0) { n++; if (x < av * 0.5 && prev && prev.e !== -2 && !prev.g) thin++; }
      if (a.w > av) { n += Math.ceil(a.w / av) - 1; x = a.w % av; } else x = a.w;
      prev = a; row = 1;
    });
    return {n: n, thin: thin, lone: n > 1 && row === 1 && prev && prev.leaf ? 1 : 0};
  }
  function mark(nd, lim, min, av, f) {
    if (!nd.kids) { if (nd.el && nd.w <= av) nd.el.classList.add('lb-nw'); return; }
    if (nd.w <= lim && nd.lvl >= min || (nd.lvl >= 3 && nd.w <= av || nd.lvl >= 2 && nd.w <= av * 0.75)) { nd.el.classList.add('lb-nw'); return; }  // 가장 단단한 묶음(낱말과 '·', 날짜)과 칸의 3/4 안에 드는 이름 묶음(Industry Track)은 잘게 나눌 때도 그대로
    var sub = inner(nd, lim, av, f);
    nd.kids.forEach(function (k) { mark(k, sub, min, av, f); });
  }
  // 넘치는 말마디 속을 얼마나 잘게 묶을지: 줄 수, 반도 못 채운 줄, 끝 줄 외톨이를 따져 가장 나은 쪽(같으면 큰 덩어리)
  function plan(r, lim, min, av, sp) {
    var best = null;
    [1, 0.8, 0.6].forEach(function (f) {
      var s = lines(atoms(r, lim, min, [], av, f), av, sp);
      s.f = f;
      s.cost = s.n * 10 + s.thin * 5 + s.lone * 8;
      if (!best || s.cost < best.cost) best = s;
    });
    return best;
  }

  var list = [], boxes = [];
  function collect() {
    list = Array.prototype.filter.call(document.querySelectorAll('[data-en][data-ko]'), function (el) {
      return !el.closest(SKIP) && (el.__lb || el.children.length === 0);
    });
    boxes = [];
    list.forEach(function (el) { var b = block(el); el.__box = b; if (boxes.indexOf(b) < 0) boxes.push(b); });
  }

  function run() {
    var work = [];
    list.forEach(function (el) {  // 쓰기: 마디 나무를 만들거나 묶음을 풂
      var t = el.textContent, m = el.__lb;
      if (el.__sq) { el.style.letterSpacing = ''; el.__sq = 0; }
      if (!m || m.text !== t || el.childNodes.length === 1 && el.firstChild.nodeType === 3) { build(el, t); m = el.__lb; }
      else each(m.root, function (nd) { nd.el.classList.remove('lb-nw'); });
      if (m) work.push(el);
    });
    work = work.filter(function (el) {  // 읽기: 들어갈 너비
      var m = el.__lb, b = el.__box, cs = getComputedStyle(b);
      m.av = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
      m.k = b.offsetWidth ? b.getBoundingClientRect().width / b.offsetWidth : 1;  // 64판: 칸이 커지거나 접히는 중이면 그 배율
      if (!(m.k > 0.01)) m.k = 1;
      m.head = !!el.closest(HEAD);
      m.sp = parseFloat(getComputedStyle(el).fontSize) * 0.27;
      return m.av > 40;
    });
    work.forEach(function (el) { el.classList.add('lb-m'); });
    work.forEach(function (el) {  // 읽기: 마디마다 한 줄로 늘였을 때의 너비
      var m = el.__lb;
      each(m.root, function (nd) { nd.w = nd.el.getBoundingClientRect().width / m.k; });
      // 가장 넓은 낱말 하나(칸보다 넓으면 낱말 속에서 끊기므로)
      var tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), rg = document.createRange(), n, x, re;
      m.big = 0; m.bigN = 0;
      while ((n = tw.nextNode())) {
        re = /\S+/g;
        while ((x = re.exec(n.nodeValue))) {
          rg.setStart(n, x.index); rg.setEnd(n, x.index + x[0].length);
          var bw = rg.getBoundingClientRect().width / m.k;
          if (bw > m.big) { m.big = bw; m.bigN = x[0].length; }
        }
      }
      var cs = getComputedStyle(el);
      m.fs = parseFloat(cs.fontSize);
      m.ls = parseFloat(cs.letterSpacing) || 0;
    });
    work.forEach(function (el) {  // 쓰기: 들어가는 가장 큰 마디를 묶음
      el.classList.remove('lb-m');
      var m = el.__lb, r = m.root, av = m.av;
      var segs = [];  // 문장과 쉼표로 나뉜 마디들
      (function seg(nd) { if (nd.kids && nd.lvl < 0) nd.kids.forEach(seg); else segs.push(nd); })(r);
      var lim = av < 260 ? av : av * 0.6;  // 긴 글에서 붙어 읽는 말의 한도(좁은 칸은 한 줄 전체)
      var prose = el.matches(PROSE) || r.ns >= 3 && r.nw / r.ns >= 6;  // 본문 문단은 자연스럽게 흐르게(이름, 숫자처럼 단단한 묶음만). 마침표로 늘어놓은 짧은 항목은 제외
      var loose = prose ? 2 : 1;
      var a = plan(r, av, -9, av, m.sp), b = lines(atoms(r, lim, loose, [], av, 1), av, m.sp);
      var n = segs.length;  // 쉼표로 늘어놓은 짧은 항목 목록은 항목째로
      var items = !prose && r.ns === 1 && n >= 3 && r.nw / n <= 3.5 && r.w / n <= av * 0.8;
      m.short = m.head || items || (!prose && a.n <= b.n && !a.thin);
      if (m.short) mark(r, av, -9, av, a.f);
      else mark(r, lim, loose, av, plan(r, lim, loose, av, m.sp).f);
      // 칸보다 조금 넓은 낱말은 자간을 0.05em까지 좁혀 한 줄에 둠(쉼표가 줄 머리로 가거나 낱말이 갈리지 않게)
      if (m.big > av && m.bigN > 1) {
        var d = (m.big - av + 1) / (m.bigN - 1);
        if (d <= m.fs * 0.05) { el.style.letterSpacing = (m.ls - d).toFixed(2) + 'px'; el.__sq = 1; }
      }
    });
  }

  var queued = false;
  function later() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; run(); });
  }

  collect();
  run();
  var seen = new WeakMap();
  var ro = new ResizeObserver(function (es) {
    var hit = false;
    es.forEach(function (e) {
      var w = Math.round(e.contentRect.width);
      if (seen.get(e.target) !== w) { seen.set(e.target, w); hit = true; }
    });
    if (hit) later();
  });
  boxes.forEach(function (b) { ro.observe(b); });
  window.addEventListener('resize', later);
  document.addEventListener('click', function (e) {  // 언어를 바꾸면 글이 통째로 바뀌므로 곧바로 다시 짬
    if (e.target.closest && e.target.closest('[data-set-lang]')) run();
  });
  if (document.fonts) {
    document.fonts.ready.then(later);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', later);
  }
  window.__lb = {link: link, run: run};
})();

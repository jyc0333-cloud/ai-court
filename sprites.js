/* 도트 캐릭터와 법정 배경. 그림 파일 없이 코드로 한 칸씩 찍어요. */
const SP = (() => {
  const INK = '#3b2a52', cache = {};
  const N = 48;
  function pad(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const o = {
      c, x,
      R(a, b, w, h, col, line = 1) { if (line) { x.fillStyle = INK; x.fillRect(a - 1, b, w + 2, h); x.fillRect(a, b - 1, w, h + 2); } x.fillStyle = col; x.fillRect(a, b, w, h); return o; },
      E(cx, cy, rx, ry, col, line = 1) {
        const f = (rx, ry, col) => { x.fillStyle = col; for (let j = Math.ceil(-ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); if (w > 0) x.fillRect(cx - w, cy + j, w * 2, 1); } };
        if (line) f(rx + 1.2, ry + 1.2, INK); f(rx, ry, col); return o;
      },
      P(list, col) { x.fillStyle = col; list.forEach(([a, b, w = 1, h = 1]) => x.fillRect(a, b, w, h)); return o; },
    };
    return o;
  }
  /* ---------- 마을 주민풍 캐릭터 (48칸) ----------
     모양마다 자기 색의 진한 테두리, 그림자, 하이라이트를 넣어 말랑하게 찍어요 */
  function Pix(W0, H0) {
    const c = document.createElement('canvas'); c.width = W0; c.height = H0; const x = c.getContext('2d');
    const at = (m, i, j) => i >= 0 && j >= 0 && i < W0 && j < H0 ? m[j * W0 + i] : 0;
    const o = {
      c, x,
      el: (cx, cy, rx, ry, n = 2, r = 0) => { const C = Math.cos(r), S = Math.sin(r); return (a, b) => { const u = (a - cx) * C + (b - cy) * S, v = -(a - cx) * S + (b - cy) * C; return Math.abs(u / rx) ** n + Math.abs(v / ry) ** n <= 1; }; },
      any: (...f) => (a, b) => f.some(g => g(a, b)), and: (...f) => (a, b) => f.every(g => g(a, b)),
      S(f, col, { ol, sh, hi, sx = 1, sy = 2 } = {}) {
        const m = new Uint8Array(W0 * H0); for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) if (f(i + .5, j + .5)) m[j * W0 + i] = 1;
        for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) { let k = null; if (at(m, i, j)) k = sh && !at(m, i + sx, j + sy) ? sh : hi && !at(m, i - 1, j - 2) && at(m, i - 1, j) ? hi : col; else if (ol && (at(m, i - 1, j) || at(m, i + 1, j) || at(m, i, j - 1) || at(m, i, j + 1))) k = ol; if (k) { x.fillStyle = k; x.fillRect(i, j, 1, 1); } } return o;
      },
      P(l, col) { x.fillStyle = col; l.forEach(([a, b, w = 1, h = 1]) => x.fillRect(a, b, w, h)); return o; },
    }; return o;
  }
  const EYE = '#46304f';
  function eyes(o, y, d, m, c = EYE) {
    for (const s of [-1, 1]) {
      const X = s < 0 ? 24 - d - 2 : 24 + d - 1;
      if (m.blink) o.P([[X - 1, y + 3], [X, y + 4, 3], [X + 3, y + 3]], c);
      else { o.P([[X, y + 1, 3, 4], [X + 1, y, 1, 6], [X, y, 3, 6]], c).P([[X, y + 1, 1, 2]], '#fff').P([[X + 2, y + 4]], '#8f6f9e'); if (m.angry) o.P(s < 0 ? [[X - 1, y - 3, 2], [X + 1, y - 2, 2]] : [[X + 2, y - 3, 2], [X, y - 2, 2]], c); }
    }
  }
  const blush = (o, y, d, c = '#ffb0bc') => o.P([[24 - d - 2, y, 4, 2], [24 + d - 2, y, 4, 2]], c);
  const smile = (o, y, m, c) => m.open ? o.P([[22, y, 4, 1], [21, y + 1, 6, 2], [22, y + 3, 4, 1]], '#b8475f').P([[22, y + 2, 4, 1], [23, y + 3, 2, 1]], '#ffa3b1') : o.P([[21, y], [22, y + 1, 1], [23, y, 2], [25, y + 1, 1], [26, y]], c);
  function outfit(o, c, d, s, tie, hand, hd, m, who) {
    o.S(o.el(20, 46, 3, 2.4), hand, { ol: hd }).S(o.el(28, 46, 3, 2.4), hand, { ol: hd });
    o.S(o.any(o.el(24, 38, 7, 6, 2.6), o.el(24, 41, 9, 4.5, 2.8)), c, { ol: d, sh: s });
    o.S(o.el(14.5, 39, 2.6, 4.4, 2, .45), c, { ol: d }).S(o.el(13, 43, 2.2, 2), hand, { ol: hd });
    if (!m.point) o.S(o.el(33.5, 39, 2.6, 4.4, 2, -.45), c, { ol: d }).S(o.el(35, 43, 2.2, 2), hand, { ol: hd });
    o.P([[20, 33, 8, 2], [21, 35, 6, 1]], '#fff').P([[21, 34, 2, 3], [25, 34, 2, 3], [23, 35, 2, 1]], tie).P([[29, 39, 2, 2]], '#ffe08a');
  }
  const point = (o, c, d, hand, hd) => { o.S(o.any(...[0, 1, 2, 3].map(i => o.el(32 + i * 4.4, 38 - i * 2.4, 3.4 + i * .35, 3.2 + i * .3))), c, { ol: d }); o.S(o.any(o.el(51.5, 27.5, 4.6, 4.3), o.el(56, 25.5, 2.6, 1.7, 2, -.35)), hand, { ol: hd }); };
  const D = {
    pro(o, m) {
      if (m.point) point(o, '#86b2ff', '#4a6fbe', '#fff0da', '#b08462');
      outfit(o, '#86b2ff', '#4a6fbe', '#6c9bf0', '#ffcb4f', '#fff0da', '#b08462', m);
      const h = o.el(24, 20, 16.5, 13, 2.5); o.S(h, '#fff0da', { ol: '#b08462', sh: '#f3d9bb', hi: '#fffaf1' }).S(o.and(o.el(32, 14, 7.5, 8), o.el(24, 20, 16, 12.5, 2.5)), '#eab885');
      for (const s of [-1, 1]) o.S(o.el(24 + s * 16.5, 18, 4, 9.5, 2.3, -s * .22), '#d8976a', { ol: '#93603f', sh: '#c17f55' });
      o.S(o.el(24, 26, 6.5, 4.2, 2.3), '#fffaf1'); eyes(o, 17, 8, m); blush(o, 25, 12); o.P([[22, 22, 5, 2], [23, 24, 3, 1]], '#5b3a40').P([[23, 22, 1, 1]], '#b58f94'); smile(o, 26, m, '#93603f');
    },
    con(o, m) {
      if (m.point) point(o, '#ff9db7', '#bd5275', '#fff', '#b291b8');
      outfit(o, '#ff9db7', '#bd5275', '#f5829f', '#7fdcba', '#fff', '#b291b8', m);
      const ear = { ol: '#b291b8', sh: '#eadcf0' };
      o.S(o.el(16.5, 8, 3.6, 8, 2.3, -.1), '#fff', ear).S(o.el(16.5, 8.5, 1.4, 5.5, 2.2, -.1), '#ffc2d1');
      o.S(o.any(o.el(31, 8.5, 3.6, 7.5, 2.3, .16), o.el(35.5, 4.5, 4.2, 3.2, 2, .5)), '#fff', ear).S(o.el(31, 10, 1.4, 4.5, 2.2, .16), '#ffc2d1');
      o.S(o.el(24, 22.5, 16, 11.5, 2.5), '#fff', { ol: '#b291b8', sh: '#eadcf0' }); eyes(o, 20, 8, m); o.P([[12, 20], [35, 20]], EYE); blush(o, 27, 12, '#ffc0ce'); o.P([[23, 25, 2, 1], [23, 26, 2, 1]], '#ff86a2'); smile(o, 27, m, '#a8748f');
    },
    clerk(o, m) {
      outfit(o, '#9be3c6', '#46977b', '#7fd3b2', '#ff9f6e', '#fff3de', '#b27a41', m);
      for (const s of [-1, 1]) o.S(o.el(24 + s * 12.5, 10, 4.2, 4.2), '#f2b06c', { ol: '#a96d35' }).S(o.el(24 + s * 12.5, 10.5, 1.9, 1.9), '#ffcfc4');
      const h = o.any(o.el(24, 20, 14.5, 12, 2.4), o.el(24, 25, 17.5, 8, 2.5)); o.S(h, '#f8c486', { ol: '#a96d35', sh: '#edac68', hi: '#ffdcae' });
      o.S(o.and(h, o.any(o.el(16, 27, 9, 7), o.el(32, 27, 9, 7), o.el(24, 15, 2.2, 9))), '#fff8ec'); eyes(o, 19, 8, m); blush(o, 27, 13); o.P([[23, 23, 2, 2]], '#e8858a'); smile(o, 26, m, '#a96d35');
      for (let i = 0; i < 7; i++) o.P([[35 + Math.floor(i * .6), 42 - i, 3]], i > 5 ? '#5b3a40' : i > 4 ? '#ffe7c4' : '#ffcb4f'); o.S(o.el(35.5, 42.5, 2.2, 2), '#fff3de', { ol: '#b27a41' });
    },
    judge(o, m) {
      o.S(o.el(24, 42, 12, 9, 2.6), '#9a82dc', { ol: '#57439a', sh: '#846bc9' }).P([[21, 34, 6, 14]], '#fff').P([[20, 34, 1, 14], [27, 34, 1, 14]], '#ffd35c').P([[21, 36, 2, 2], [25, 36, 2, 2], [23, 37, 2]], '#ff9db7');
      o.P([[23, 4, 2, 5]], '#8b92c0').S(o.any(o.el(22.4, 3, 1.9, 1.9), o.el(25.6, 3, 1.9, 1.9), o.and(o.el(24, 4, 3, 3), (a, b) => b > 3 && Math.abs(a - 24) + b < 7.6)), '#ffcb4f', { ol: '#c08a1f' });
      for (const s of [-1, 1]) o.S(o.el(24 + s * 17, 21, 3, 4.6), '#c3cbf0', { ol: '#8087b8' });
      o.S(o.el(24, 20.5, 16.5, 12.5, 3), '#f6f8ff', { ol: '#8087b8', sh: '#d5dcf5' }).S(o.el(24, 21, 12.8, 8.6, 3.2), '#3c3467').P([[14, 15, 4], [14, 16, 1, 2]], '#6e65a8');
      const c = '#9df2ff'; if (m.blink) o.P([[15, 21], [16, 20, 3], [19, 21], [28, 21], [29, 20, 3], [32, 21]], c); else { o.P([[16, 17, 3, 5], [15, 18, 5, 3], [29, 17, 3, 5], [28, 18, 5, 3]], c).P([[16, 18, 1, 2], [29, 18, 1, 2]], '#fff'); if (m.angry) o.P([[15, 15, 2], [17, 16, 2], [31, 15, 2], [29, 16, 2]], c); }
      o.P([[13, 24, 3], [32, 24, 3]], '#ff9cbe'); m.open ? o.P([[22, 23, 4, 3]], c) : o.P([[21, 23], [22, 24, 4], [26, 23]], c);
    },
    bot(o, m, b) {
      const c = b.c, d = shade(c, -88), s = shade(c, -24), hi = shade(c, 42), sk = { ol: d, sh: s, hi };
      const scr = (cy = 19, rx = 11, ry = 7.4) => { o.S(o.el(24, cy, rx, ry, 3), '#3c3467'); const y = Math.round(cy) - 4, e = '#ffe68c'; if (m.blink) o.P([[16, y + 3, 4], [28, y + 3, 4]], e); else o.P([[17, y, 3, 5], [28, y, 3, 5]], e).P([[17, y, 1, 2], [28, y, 1, 2]], '#fff'); m.open ? o.P([[22, y + 5, 4, 2]], e) : o.P([[22, y + 6], [23, y + 5, 2], [25, y + 6]], e); o.P([[14, y + 5, 2], [32, y + 5, 2]], '#ff9cbe'); };
      if (b.s === 'car') {
        for (const x of [13, 35]) o.S(o.el(x, 42, 4.6, 4.6), '#6b6590', { ol: '#454070' }).S(o.el(x, 42, 1.8, 1.8), '#e9e5ff');
        o.S(o.el(24, 8, 4, 2.6), '#ff9fa9', { ol: '#bd5568' }).S(o.any(o.el(24, 20, 14.5, 12, 2.8), o.el(24, 32, 20, 8, 3)), c, sk); scr(19, 11, 7.4);
        for (const x of [9, 39]) o.S(o.el(x, 32, 2.6, 2.4), '#fff6c2', { ol: d }); o.S(o.el(24, 35, 5.5, 1.8, 3), '#fff', { ol: d }); return;
      }
      o.S(o.el(20, 46, 3, 2.2), s, { ol: d }).S(o.el(28, 46, 3, 2.2), s, { ol: d }).S(o.el(13, 39, 2.8, 4, 2, .4), c, { ol: d }).S(o.el(35, 39, 2.8, 4, 2, -.4), c, { ol: d }).S(o.el(24, 39, 9, 6.5, 2.8), c, sk).P([[21, 37, 2], [25, 37, 2], [21, 38, 6, 2], [22, 40, 4], [23, 41, 2]], '#ff8fa8');
      const stem = (x = 24) => { o.P([[x - 1, 4, 2, 5]], d).S(o.el(x, 3.6, 2.6, 2.4), '#ff9fa9', { ol: '#bd5568' }); };
      if (b.s === 'box') { stem(); for (const q of [-1, 1]) o.S(o.el(24 + q * 16.5, 20, 2.4, 4), s, { ol: d }); o.S(o.el(24, 20, 16, 11.5, 4), c, sk); scr(20); }
      if (b.s === 'round') { o.S(o.el(24, 20, 16, 13), c, sk); scr(20.5); o.S(o.el(24, 7.5, 10, 2.2, 3), '#7c66c4', { ol: '#4b3a88' }).S(o.el(24, 4.6, 5.5, 2.6, 3), '#7c66c4', { ol: '#4b3a88' }).P([[33, 7, 1, 5], [32, 12, 3, 2]], '#ffcb4f'); }
      if (b.s === 'art') { o.S(o.el(24, 21, 16, 11.5, 3), c, sk); scr(21.5); o.S(o.el(21, 8.5, 12, 4.6, 2.2, -.12), '#e8646a', { ol: '#a53a48', sh: '#d24d58' }).P([[21, 2, 2, 3]], '#a53a48'); for (let i = 0; i < 11; i++) o.P([[37 + Math.floor(i * .35), 44 - i, 2]], i > 8 ? '#5b8def' : i > 7 ? '#d8d8e8' : '#c98a58'); o.S(o.el(10, 42, 5, 3.6), '#fff0da', { ol: '#b08462' }).P([[7, 41, 2, 2]], '#86b2ff').P([[10, 40, 2, 2]], '#ff9db7').P([[11, 43, 2, 1]], '#7fdcba'); }
      if (b.s === 'book') { o.S(o.el(24, 20, 16.5, 12, 4), c, sk).P([[9, 29, 30, 2]], '#fffdf4').P([[9, 30, 30, 1]], '#e3d6c0'); scr(18.5, 11, 7); o.S(o.el(35, 9, 2, 5, 6), '#ff8fa8', { ol: '#bd5568' }); for (let i = 0; i < 10; i++) o.P([[36 + Math.floor(i * .4), 43 - i, 3]], i > 8 ? '#5b3a40' : i > 7 ? '#ffe7c4' : '#86b2ff'); }
      if (b.s === 'cam') { o.S(o.el(24, 8, 6, 3, 3), s, { ol: d }).S(o.el(24, 20, 17, 11.5, 3.4), c, sk).S(o.el(24, 20, 12.5, 10), '#f6f2ff', { ol: d }); scr(20, 10.5, 7.6); o.S(o.el(11.5, 12.5, 1.6, 1.4), '#ffe68c', { ol: d }); }
      if (b.s === 'heart') { o.S(o.any(o.el(16.5, 15, 8.4, 8.6), o.el(31.5, 15, 8.4, 8.6), o.el(24, 20, 14.5, 9), o.and(o.el(24, 24, 11, 9.5), (a, q) => q > 20)), c, sk); scr(19, 11, 7.2); }
      if (b.s === 'phone') { o.S(o.el(24, 18, 13.5, 15.5, 4.5), c, sk).S(o.el(24, 18, 11.4, 13, 4.5), '#3c3467'); scr(18, 11.4, 9); o.P([[21, 6, 6]], '#6e65a8'); }
      if (b.s === 'scroll') { stem(); o.S(o.el(24, 20, 16, 11.5, 2.6), c, sk); scr(20); o.S(o.el(34, 9, 3.4, 2.2, 2, -.6), '#7fdcba', { ol: '#46977b' }); }
    },
  };
  function shade(h, a) { const n = parseInt(h.slice(1), 16); const f = v => Math.max(0, Math.min(255, v + a)); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }
  function get(who, mood = {}, b) {
    const key = [who, b ? b.s + b.c : '', mood.blink ? 1 : 0, mood.angry ? 1 : 0, mood.open ? 1 : 0, mood.point ? 1 : 0].join();
    if (cache[key]) return cache[key];
    const o = Pix(mood.point ? 62 : N, N); D[who](o, mood, b); return cache[key] = o.c;
  }
  function el(who, mood, b, size = 4, flip) {
    const s = get(who, mood, b), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.className = 'px';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d'); if (flip) { x.translate(s.width, 0); x.scale(-1, 1); } x.drawImage(s, 0, 0);
    if (size) { c.style.width = s.width * size + 'px'; c.style.height = s.height * size + 'px'; } return c;
  }
  const url = (who, mood, b) => get(who, mood, b).toDataURL();

  /* ---------- 법정 ---------- */
  const W = 320, H = 180;
  let bg;
  function backdrop() {
    if (bg) return bg;
    const o = pad(W, H), x = o.x, r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    r(0, 0, W, 112, '#fdf0dc');
    for (let i = 0; i < W; i += 16) { r(i, 0, 1, 112, '#f6e2c6'); }
    r(0, 78, W, 34, '#e9b98e'); r(0, 78, W, 2, '#fff2dc'); r(0, 80, W, 1, INK);
    for (let i = 6; i < W; i += 26) { r(i, 85, 20, 22, '#dca577'); r(i, 85, 20, 1, '#c78a5d'); r(i, 106, 20, 1, '#f6cfa8'); }
    // 창문
    for (const a of [66, 226]) { o.R(a, 14, 28, 42, '#bfe6fb'); r(a, 34, 28, 22, '#d9f3ff'); r(a + 4, 22, 9, 3, '#fff'); r(a + 2, 25, 14, 3, '#fff'); r(a + 16, 40, 9, 3, '#fff'); r(a + 13, 14, 2, 42, INK); r(a, 34, 28, 2, INK); o.R(a - 3, 57, 34, 3, '#fff7ea'); }
    // 커튼
    for (const [a, d] of [[0, 1], [W, -1]]) for (let k = 0; k < 6; k++) { const px = d > 0 ? k * 8 : W - 8 - k * 8; const len = 118 - k * k * 2.4; r(px, 0, 8, len, k % 2 ? '#b8a4ea' : '#c9b9f3'); r(px, 0, 1, len, '#9a83d6'); r(px, len, 8, 2, INK); }
    r(0, 0, W, 9, '#9a83d6'); r(0, 9, W, 1, INK); for (let i = 0; i < W; i += 12) { o.E(i + 6, 10, 5, 4, '#b8a4ea'); r(i + 1, 5, 10, 4, '#b8a4ea'); r(i + 5, 14, 2, 2, '#ffd35c'); } r(0, 0, W, 6, '#9a83d6');
    // 바닥
    r(0, 112, W, 68, '#c9b9f3'); r(0, 112, W, 1, INK);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 21; i++) if ((i + j) % 2) r(i * 16 - 8, 113 + j * 12, 16, 12, '#d8ccf8');
    r(118, 112, 84, 68, '#ff9fb4'); r(118, 112, 3, 68, '#ffd35c'); r(199, 112, 3, 68, '#ffd35c');
    // 재판장석
    o.R(108, 14, 104, 60, '#7d63bd', 1); r(108, 14, 104, 4, '#9a83d6'); o.E(160, 14, 15, 11, '#ffd35c'); o.E(160, 14, 11, 8, '#fff7ea', 0);
    x.fillStyle = INK; r(159, 8, 2, 12, INK); r(153, 10, 14, 1, INK); r(152, 13, 4, 2, INK); r(164, 13, 4, 2, INK); r(156, 20, 8, 1, INK);
    return bg = o.c;
  }
  let front;
  function bench() {
    if (front) return front;
    const o = pad(W, H), x = o.x, r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    const desk = (a, b, w, h, c, d) => { o.R(a, b, w, h, c); r(a, b + h - 4, w, 4, d); o.R(a - 3, b - 4, w + 6, 5, '#fff2dc'); for (let i = a + 5; i < a + w - 14; i += 22) { r(i, b + 7, 16, h - 14, d); r(i, b + 7, 16, 1, INK); } };
    desk(98, 74, 124, 34, '#e0a377', '#cc8a5d'); return front = o.c;
  }
  function sideDesks() {
    if (sideDesks.c) return sideDesks.c;
    const o = pad(W, H), x = o.x, r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    const d = (a, col, dk) => { o.R(a, 124, 92, 34, '#e0a377'); r(a, 154, 92, 4, '#cc8a5d'); r(a, 130, 92, 9, col); r(a, 139, 92, 1, INK); o.R(a - 3, 119, 98, 5, '#fff2dc'); o.R(a + 60, 113, 18, 5, '#fff', 1); r(a + 62, 115, 12, 1, dk); };
    d(8, '#8fb3fa', '#5b8def'); d(220, '#ff9fb4', '#f0688a');
    // 피고석
    o.R(134, 136, 52, 26, '#d99669'); r(134, 158, 52, 4, '#c27e52'); o.R(131, 131, 58, 5, '#fff2dc'); for (let i = 139; i < 182; i += 9) { r(i, 141, 4, 15, '#c27e52'); }
    return sideDesks.c = o.c;
  }
  const JURY = ['#ffe07a', '#ffffff', '#ffd1a8', '#c9e8ff', '#d9ccff', '#ffc2d4'];
  function juror(o, x, y, i) {
    const c = JURY[i % 6], d = { ol: shade(c === '#ffffff' ? '#e6dcf0' : c, -70), sh: shade(c === '#ffffff' ? '#fbf4ff' : c, -22) }, k = i % 3;
    o.S(o.el(x, y + 11, 7.5, 5.5), ['#9ec3ff', '#ffb0c4', '#a8e6cf', '#ffd98a'][i % 4], { ol: '#7a66a8' });
    for (const q of [-1, 1]) { if (k === 1) o.S(o.el(x + q * 3.4, y - 6, 1.9, 4.6, 2.2, q * .14), c, d); if (k === 2) o.S(o.el(x + q * 5, y - 4, 2.2, 2.2), c, d); }
    if (k === 0) o.S(o.el(x, y - 6, 1.3, 2), c, d);
    o.S(o.el(x, y + 1, 7, 6.2, 2.4), c, d);
  }
  /* s: { bot, talk, angry, jurors, t, gavel } */
  function scene(ctx, s) {
    const t = s.t || 0, x = ctx, bob = k => Math.round(Math.sin(t / 420 + k)), bl = k => ((t + k * 700) % 3600) < 130, op = w => s.talk === w && Math.floor(t / 130) % 2 === 0;
    x.imageSmoothingEnabled = false; x.drawImage(backdrop(), 0, 0);
    const put = (who, X, Y, flip, b, k) => {
      const im = get(who, { blink: bl(k), angry: s.angry === who, open: op(who) }, b); x.save();
      if (flip) { x.translate(X + 48, Y); x.scale(-1, 1); x.drawImage(im, 0, 0); } else x.drawImage(im, X, Y); x.restore();
    };
    put('judge', 136, 26 + (s.talk === 'judge' ? bob(0) : 0), 0, null, 1);
    x.drawImage(bench(), 0, 0);
    // 망치
    const g = s.gavel ? Math.min(1, (t - s.gavel) / 260) : 1, gy = g < 1 ? 58 - Math.round((1 - g) * 14) : 60;
    x.fillStyle = INK; x.fillRect(195, 66, 14, 4); x.fillStyle = '#b97a4a'; x.fillRect(196, 67, 12, 2); x.fillStyle = INK; x.fillRect(196, gy, 11, 7); x.fillStyle = '#d99669'; x.fillRect(197, gy + 1, 9, 5); x.fillStyle = INK; x.fillRect(206, gy + 2, 12, 3); x.fillStyle = '#ffd35c'; x.fillRect(207, gy + 3, 10, 1);
    put('clerk', 96, 68 + (s.talk === 'clerk' ? bob(1) : 0), 0, null, 2);
    { const o = clerkDesk(); x.drawImage(o, 0, 0); }
    put('bot', 136, 94 + bob(2), 0, s.bot || { s: 'round', c: '#9fb4d8' }, 3);
    put('pro', 32, 80 + (s.talk === 'pro' ? bob(0) * 2 : 0), 0, null, 4);
    put('con', 238, 80 + (s.talk === 'con' ? bob(0) * 2 : 0), 1, null, 5);
    x.drawImage(sideDesks(), 0, 0);
    const spot = { pro: 56, con: 262, judge: 160, clerk: 120, bot: 160 }[s.talk];
    if (spot && s.mark !== false && s.talk !== 'judge') { const y = { pro: 68, con: 62, judge: 18, clerk: 66, bot: 88 }[s.talk] + (Math.floor(t / 300) % 2); x.fillStyle = INK; x.fillRect(spot - 6, y - 1, 13, 4); x.fillRect(spot - 4, y + 3, 9, 2); x.fillRect(spot - 2, y + 5, 5, 2); x.fillStyle = '#ffd35c'; x.fillRect(spot - 5, y, 11, 2); x.fillRect(spot - 3, y + 2, 7, 2); x.fillRect(spot - 1, y + 4, 3, 2); }
    // 배심원 뒷모습
    x.drawImage(juryRow(s.jurors == null ? 9 : Math.min(18, s.jurors)), 0, 0);
  }
  function clerkDesk() { if (clerkDesk.c) return clerkDesk.c; const o = pad(W, H); o.R(94, 108, 52, 12, '#e0a377').R(91, 104, 58, 4, '#fff2dc').R(122, 95, 16, 9, '#4a3a78').P([[124, 97, 12, 5]], '#8ff5ff'); return clerkDesk.c = o.c; }
  const rows = {};
  function juryRow(n) { if (rows[n]) return rows[n]; const o = Pix(W, H); for (let i = 0; i < n; i++) juror(o, Math.round(W / 2 + (i - (n - 1) / 2) * Math.min(20, 300 / n)), 170, i); return rows[n] = o.c; }
  return { get, el, url, scene, W, H, INK };
})();

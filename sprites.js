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
  // 눈과 입 (표정)
  function face(o, ex, y, d, m, col = INK) {
    const L = ex - d, R = ex + d - 2;
    if (m.blink) o.P([[L - 1, y + 2, 4], [R - 1, y + 2, 4]], col);
    else {
      o.P([[L, y, 3, 5], [R, y, 3, 5]], col).P([[L, y, 1, 2], [R, y, 1, 2]], '#fff');
      if (m.angry) o.P([[L - 2, y - 4, 2], [L, y - 3, 2], [L + 2, y - 2, 2], [R + 3, y - 4, 2], [R + 1, y - 3, 2], [R - 1, y - 2, 2]], col);
    }
  }
  const mouth = (o, x, y, m, col = INK) => m.open ? o.P([[x - 3, y, 6, 4]], col).P([[x - 2, y + 2, 4, 2]], '#ff7d8f') : o.P([[x - 3, y, 2], [x - 1, y + 1, 2], [x + 1, y, 2]], col);
  const suit = (o, col, dark, tie) => {
    o.E(24, 47, 15, 13, col).P([[9, 44, 3, 4], [36, 44, 3, 4]], dark);
    o.P([[20, 35, 8, 3], [21, 38, 6, 3], [22, 41, 4, 3], [23, 44, 2, 2]], '#fff').P([[23, 37, 2, 7], [22, 41, 4, 2]], tie);
    o.P([[31, 41, 3, 3]], '#ffd35c');
  };
  const D = {
    pro(o, m) {
      suit(o, '#5b8def', '#4674cf', '#ffd35c');
      o.E(24, 20, 14, 12, '#ffe3bd').E(31, 17, 5, 5, '#e8b07a', 0);
      o.E(10, 21, 4, 9, '#c98652').E(38, 21, 4, 9, '#c98652');
      o.E(24, 26, 6, 4, '#fff7ea', 0); o.P([[22, 22, 4, 3]], INK); o.P([[14, 24, 3, 2], [31, 24, 3, 2]], '#ffb4a2');
      face(o, 24, 16, 7, m); mouth(o, 24, 27, m);
    },
    con(o, m) {
      suit(o, '#f0688a', '#cf4e70', '#8fe0c2');
      o.E(17, 8, 4, 10, '#fff').E(17, 8, 1.6, 7, '#ffc2d4', 0);
      o.E(31, 7, 4, 9, '#fff').E(31, 8, 1.6, 6, '#ffc2d4', 0);
      o.E(24, 23, 13, 11, '#fff'); o.P([[14, 26, 4, 2], [30, 26, 4, 2]], '#ffc2d4');
      o.P([[23, 24, 2, 2]], '#ff86a5'); face(o, 24, 19, 7, m); mouth(o, 24, 28, m);
    },
    clerk(o, m) {
      o.E(24, 47, 14, 12, '#8fe0c2').P([[21, 35, 6, 3], [22, 38, 4, 2]], '#fff');
      o.E(13, 11, 4, 4, '#f4b25e').E(35, 11, 4, 4, '#f4b25e').E(24, 22, 15, 12, '#f7c680');
      o.E(16, 27, 6, 5, '#fff6e6', 0).E(32, 27, 6, 5, '#fff6e6', 0).E(24, 25, 5, 5, '#fff6e6', 0);
      o.P([[13, 28, 3, 2], [32, 28, 3, 2]], '#ffb4a2').P([[23, 23, 2, 2]], '#e2737f');
      face(o, 24, 18, 7, m); mouth(o, 24, 26, m);
      o.P([[13, 15, 9, 1], [13, 24, 9, 1], [12, 16, 1, 8], [22, 16, 1, 8], [26, 15, 9, 1], [26, 24, 9, 1], [25, 16, 1, 8], [35, 16, 1, 8], [23, 18, 2, 1]], '#6a4fb0');
    },
    judge(o, m) {
      o.E(24, 48, 18, 14, '#5a4596').P([[20, 35, 8, 12]], '#fff').P([[18, 35, 2, 13], [28, 35, 2, 13]], '#ffd35c');
      o.R(11, 11, 26, 21, '#e6ebfa').P([[11, 28, 26, 4]], '#c9d2ec');
      o.R(14, 15, 20, 12, '#2f2455', 0);
      if (m.blink) o.P([[17, 21, 4], [27, 21, 4]], '#8ff5ff'); else { o.P([[17, 18, 4, 5], [27, 18, 4, 5]], '#8ff5ff').P([[17, 18, 2, 2], [27, 18, 2, 2]], '#fff'); if (m.angry) o.P([[16, 16, 3], [19, 17, 2], [29, 16, 3], [27, 17, 2]], '#8ff5ff'); }
      m.open ? o.P([[22, 23, 4, 3]], '#8ff5ff') : o.P([[21, 24, 2], [23, 25, 2], [25, 24, 2]], '#8ff5ff');
      for (const [a, b] of [[12, 9], [18, 6], [24, 5], [30, 6], [36, 9], [9, 15], [39, 15], [8, 22], [40, 22], [9, 29], [39, 29]]) o.E(a, b, 4, 4, '#fff').P([[a, b, 2, 1]], '#d7cdf0');
    },
    bot(o, m, b) {
      const c = b.c, dark = shade(c, -28), lite = shade(c, 40);
      const scr = (x, y, w, h) => {
        o.R(x, y, w, h, '#2f2455', 0); const cx = x + w / 2, ey = y + Math.floor(h / 2) - 3;
        if (m.blink) o.P([[cx - 7, ey + 2, 4], [cx + 3, ey + 2, 4]], '#ffe98a'); else o.P([[cx - 6, ey, 3, 4], [cx + 3, ey, 3, 4]], '#ffe98a');
        m.open ? o.P([[cx - 2, ey + 5, 4, 2]], '#ffe98a') : o.P([[cx - 2, ey + 6, 1], [cx - 1, ey + 5, 2], [cx + 1, ey + 6, 1]], '#ffe98a');
      };
      if (b.s === 'car') {
        o.E(13, 41, 5, 5, '#5a5470').E(35, 41, 5, 5, '#5a5470').P([[12, 40, 2, 2], [34, 40, 2, 2]], '#fff');
        o.R(11, 12, 26, 16, c).P([[11, 12, 26, 2]], lite); scr(14, 15, 20, 11);
        o.R(5, 27, 38, 12, c).P([[5, 27, 38, 2]], lite).P([[5, 36, 38, 3]], dark).P([[7, 30, 5, 4], [36, 30, 5, 4]], '#fff3a8').P([[18, 32, 12, 3]], '#fff');
        o.R(21, 8, 6, 3, '#ff7d8f'); return;
      }
      // 몸통과 팔
      o.R(5, 34, 5, 8, dark).R(38, 34, 5, 8, dark).R(13, 32, 22, 14, c).P([[13, 32, 22, 2]], lite).P([[13, 43, 22, 3]], dark);
      o.P([[22, 36, 4, 4]], '#fff').P([[23, 37, 2, 2]], '#ff7d8f');
      if (b.s === 'box') { o.R(23, 3, 2, 6, dark).E(24, 3, 2.5, 2.5, '#ff7d8f'); o.R(9, 9, 30, 21, c).P([[9, 9, 30, 2]], lite); scr(13, 13, 22, 13); o.R(6, 16, 2, 7, dark).R(40, 16, 2, 7, dark); }
      if (b.s === 'round') { o.E(24, 18, 16, 13, c).E(19, 9, 5, 2, lite, 0); scr(13, 13, 22, 12); o.R(14, 1, 20, 4, '#4a3a78').R(10, 5, 28, 2, '#4a3a78').P([[33, 5, 2, 6]], '#ffd35c'); }
      if (b.s === 'art') { o.R(9, 11, 30, 19, c).P([[9, 11, 30, 2]], lite); scr(13, 14, 22, 13); o.E(22, 7, 14, 5, '#e2574c').R(23, 1, 2, 3, '#e2574c').R(41, 26, 2, 16, '#b97a4a').P([[40, 21, 4, 5]], '#5b8def'); o.E(7, 44, 6, 4, '#ffe3bd').P([[4, 43, 2, 2]], '#5b8def').P([[8, 42, 2, 2]], '#f0688a').P([[7, 45, 2, 2]], '#6fcf97'); }
      if (b.s === 'book') { o.R(8, 8, 32, 22, c).P([[8, 8, 32, 2]], lite).P([[8, 27, 32, 3]], '#fff').P([[8, 28, 32, 1]], '#d7cdf0'); scr(13, 12, 22, 13); o.R(37, 5, 4, 14, '#ff7d8f'); o.R(41, 27, 3, 14, '#ffe98a').P([[41, 41, 3, 2]], INK); }
      if (b.s === 'cam') { o.R(17, 4, 14, 5, dark).R(7, 9, 34, 21, c).P([[7, 9, 34, 2]], lite).P([[10, 12, 3, 3]], '#ff7d8f'); o.E(24, 20, 12, 10, '#f3efff'); scr(15, 14, 18, 12); }
      if (b.s === 'heart') { o.E(17, 15, 9, 9, c).E(31, 15, 9, 9, c); o.E(24, 20, 15, 10, c, 0).P([[12, 8, 5, 2]], lite); scr(13, 14, 22, 12); o.P([[22, 30, 4, 2]], c); }
      if (b.s === 'phone') { o.R(12, 2, 24, 29, dark).R(14, 4, 20, 24, c, 0); scr(14, 9, 20, 13); o.P([[21, 5, 6, 1], [22, 28, 4, 2]], '#fff').P([[22, 24, 1, 3], [23, 25, 1, 1], [24, 24, 1, 3]], '#fff'); }
      if (b.s === 'scroll') { o.R(9, 9, 30, 21, c).P([[9, 9, 30, 2]], lite); scr(13, 13, 22, 13); o.R(16, 2, 16, 6, '#fff').P([[18, 4, 12], [18, 6, 8]], dark); }
    },
  };
  function shade(h, a) { const n = parseInt(h.slice(1), 16); const f = v => Math.max(0, Math.min(255, v + a)); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }
  // 손을 뻗은 포즈 (이의 있음!)
  function arm(o, who) {
    const c = who === 'pro' ? '#5b8def' : '#f0688a', p = who === 'pro' ? '#ffe3bd' : '#fff';
for (let i = 0; i < 6; i++) o.R(34 + i * 5, 35 - i * 3, 8, 9, c);
    for (let i = 0; i < 6; i++) o.P([[34 + i * 5, 35 - i * 3, 8, 9]], c).P([[34 + i * 5, 42 - i * 3, 8, 2]], shade(c, -26));
    o.R(64, 18, 4, 11, '#fff').E(71, 20, 4, 5, p).R(73, 14, 6, 4, p).P([[72, 15, 3, 5]], p);
  }
  function get(who, mood = {}, b) {
    const key = [who, b ? b.s + b.c : '', mood.blink ? 1 : 0, mood.angry ? 1 : 0, mood.open ? 1 : 0, mood.point ? 1 : 0].join();
    if (cache[key]) return cache[key];
    const o = pad(mood.point ? 80 : N, N);
    if (mood.point) arm(o, who);
    D[who](o, mood, b); return cache[key] = o.c;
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
  const JURY = ['#ffe07a', '#fff', '#ffd1a8', '#c9e8ff', '#d9ccff', '#ffc2d4'];
  function juror(o, x, y, i) { const c = JURY[i % 6]; if (i % 3 === 1) { o.E(x - 3, y - 6, 1.6, 4, c).E(x + 3, y - 6, 1.6, 4, c); } if (i % 3 === 2) o.E(x - 5, y - 4, 2, 2, c).E(x + 5, y - 4, 2, 2, c); if (i % 3 === 0) o.P([[x - 1, y - 8, 2, 3]], '#ff9f5a'); o.E(x, y + 1, 6, 6, c); o.E(x, y + 10, 8, 5, shade('#9a83d6', (i % 4) * 8)); }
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
  function juryRow(n) { if (rows[n]) return rows[n]; const o = pad(W, H); o.x.fillStyle = INK; for (let i = 0; i < n; i++) juror(o, Math.round(W / 2 + (i - (n - 1) / 2) * Math.min(20, 300 / n)), 170, i); return rows[n] = o.c; }
  return { get, el, url, scene, W, H, INK };
})();

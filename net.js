/* 화면끼리 상태를 주고받는 부분.
   - Local: 이 기기 안에서만 (칠판만으로 진행, 체험 재판)
   - Fire : Firebase 실시간 데이터베이스 (학생 노트북과 함께)
   FIREBASE에 설정을 넣으면 '학생 기기와 함께'가 켜져요. 권한은 rules.json이 지켜요. */
const FIREBASE = {
  apiKey: 'AIzaSyAwzm767LHgYM36O_3Msp-sgaViB3XVmhc',
  authDomain: 'ai-ethics-court-856d6.firebaseapp.com',
  databaseURL: 'https://ai-ethics-court-856d6-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'ai-ethics-court-856d6',
  storageBucket: 'ai-ethics-court-856d6.firebasestorage.app',
  messagingSenderId: '873076666273',
  appId: '1:873076666273:web:542b677408ed9a2b87e5e0',
};

const clean = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
const Local = (() => {
  let tree = {}, subs = [], saveKey = '';
  const parts = p => p.split('/').filter(Boolean);
  const read = p => parts(p).reduce((o, k) => o == null ? null : (o[k] === undefined ? null : o[k]), tree);
  const prune = o => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) { o[k] = prune(o[k]); if (o[k] == null) delete o[k]; } if (!Object.keys(o).length) return null; } return o; };
  function write(p, v) {
    const ks = parts(p), last = ks.pop(); let o = tree;
    for (const k of ks) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }
    v = prune(clean(v)); if (v == null) delete o[last]; else o[last] = v;
    subs.forEach(s => { if ((p + '/').startsWith(s.p + '/') || (s.p + '/').startsWith(p + '/')) queueMicrotask(() => s.live && s.cb(clean(read(s.p)))); });
    if (saveKey) { try { localStorage.setItem(saveKey, JSON.stringify(tree)); } catch (e) { } }
  }
  let n = 0; const key = () => Date.now().toString(36).padStart(9, '0') + (n++).toString(36).padStart(4, '0');
  const as = uid => ({
    uid, online: true, local: true, now: () => Date.now(),
    on(p, cb) { const s = { p, cb, live: true }; subs.push(s); queueMicrotask(() => s.live && cb(clean(read(p)))); return () => { s.live = false; subs = subs.filter(x => x !== s); }; },
    async set(p, v) { write(p, v); return true; },
    async update(p, v) { for (const k in v) write(p + '/' + k, v[k]); return true; },
    async push(p, v) { const k = key(); write(p + '/' + k, v); return k; },
    async get(p) { return clean(read(p)); },
    async claim(p, v) { if (read(p) != null) return false; write(p, v); return true; },
  });
  return {
    as, reset() { tree = {}; subs = []; saveKey = ''; },
    persist(k) { saveKey = k; },
    restore(k) { try { const t = JSON.parse(localStorage.getItem(k)); if (t && t.rooms) { tree = t; saveKey = k; return Object.keys(t.rooms)[0]; } } catch (e) { } return null; },
    forget(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
})();

const Fire = (() => {
  let api = null, starting = null;
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('불러오기 실패')); document.head.appendChild(s); });
  function start() {
    if (api) return Promise.resolve(api);
    if (starting) return starting;
    starting = (async () => {
      if (!FIREBASE) throw new Error('연결 설정이 없어요');
      if (!window.firebase) { await load(SDK + 'firebase-app-compat.js'); await Promise.all([load(SDK + 'firebase-auth-compat.js'), load(SDK + 'firebase-database-compat.js')]); }
      const app = firebase.initializeApp(FIREBASE), auth = app.auth(), db = app.database();
      const had = await new Promise(r => { const off = auth.onAuthStateChanged(u => { off(); r(u); }); });
      const user = had || (await auth.signInAnonymously()).user;
      let off = 0; db.ref('.info/serverTimeOffset').on('value', s => { off = s.val() || 0; });
      api = {
        uid: user.uid, online: false, local: false, now: () => Date.now() + off,
        on(p, cb) { const r = db.ref(p), h = s => cb(s.val()); r.on('value', h, () => cb(null)); return () => r.off('value', h); },
        set: (p, v) => db.ref(p).set(clean(v)).then(() => true, () => false),
        update: (p, v) => db.ref(p).update(clean(v)).then(() => true, () => false),
        push: (p, v) => { const r = db.ref(p).push(); return r.set(clean(v)).then(() => r.key, () => null); },
        get: p => db.ref(p).once('value').then(s => s.val(), () => null),
        claim: (p, v) => db.ref(p).transaction(c => c === null ? clean(v) : undefined).then(r => r.committed, () => false),
      };
      let once = false; db.ref('.info/connected').on('value', s => { api.online = !!s.val(); once = once || api.online; document.body.classList.toggle('offline', once && !api.online); });
      return api;
    })();
    starting.catch(() => { starting = null; });
    return starting;
  }
  return { ready: () => !!FIREBASE && !HOSTED, start };
})();

/* 소리: 파일 없이 바로 만들어요 */
const Snd = (() => {
  let ac, on = true, bgm = null;
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { } return ac; };
  /* 효과음은 모두 이 길을 지나요: 크게 키우고, 겹쳐도 찢어지지 않게 눌러 줘요 */
  let bus = null;
  const main = a => { if (bus && bus.context === a) return bus; const g = a.createGain(), c = a.createDynamicsCompressor(); g.gain.value = 2; c.threshold.value = -10; c.knee.value = 6; c.ratio.value = 8; c.attack.value = .002; c.release.value = .14; const h = a.createGain(), w = a.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) cv[i] = Math.tanh((i / 1024 - 1) * 2.4) * .96; h.gain.value = .5; w.curve = cv; w.oversample = '2x'; g.connect(c).connect(h).connect(w).connect(a.destination); return bus = g; };
  const tone = (f, at, len, type = 'square', vol = .06, to) => { const a = ctx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(main(a)); o.start(t); o.stop(t + len + .02); };
  const noise = (at, len, vol = .2, freq = 900) => { const a = ctx(); if (!a) return; const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(main(a)); s.start(a.currentTime + at); };
  /* 나무 망치 한 번: 딱 하는 첫소리 + 나무 울림 + 묵직한 받침 + 법정의 짧은 메아리 */
  function knock(at, v = 1) {
    const a = ctx(); if (!a) return; const t0 = a.currentTime + at, out = main(a);
    const hit = (t, k) => {
      for (const [f, len, w] of [[415, .17, .5], [742, .13, .42], [1180, .09, .34], [1890, .055, .24], [2950, .03, .16]]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.06, t); o.frequency.exponentialRampToValueAtTime(f, t + .02); g.gain.setValueAtTime(w * k, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
      const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(82, t + .09); g.gain.setValueAtTime(.75 * k, t); g.gain.exponentialRampToValueAtTime(.0001, t + .26); o.connect(g).connect(out); o.start(t); o.stop(t + .3);
      const n = Math.floor(a.sampleRate * .03), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; const s = a.createBufferSource(), h = a.createBiquadFilter(), w = a.createGain(); h.type = 'bandpass'; h.frequency.value = 2600; h.Q.value = .7; w.gain.value = 1.3 * k; s.buffer = b; s.connect(h).connect(w).connect(out); s.start(t);
    };
    hit(t0, v); hit(t0 + .055, v * .16); hit(t0 + .105, v * .08);
  }
  /* "이의 있음!" 외치기: 기기에 한국어 목소리가 있으면 그 목소리로, 없으면 직접 만든 목소리로 */
  const koVoice = () => { try { const L = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)); return L.find(v => v.localService) || L[0] || null; } catch (e) { return null; } };
  try { speechSynthesis.getVoices(); speechSynthesis.addEventListener('voiceschanged', koVoice); } catch (e) { }
  function yell(side) {
    const a = ctx(); if (!a) return; const t = a.currentTime + .03, k = side === 'con' ? 1.14 : 1, f = side === 'con' ? 390 : 270, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), out = main(a);
    o.type = o2.type = 'sawtooth'; for (const [x, d] of [[o, 1], [o2, 1.012]]) { x.frequency.setValueAtTime(f * d, t); for (const [u, m] of [[.12, 1.12], [.3, 1.02], [.42, 1.28], [.56, 1.3], [.72, 1.34], [1.1, .96]]) x.frequency.linearRampToValueAtTime(f * d * m, t + u); }
    // 시간, 첫째·둘째·셋째 울림: 이 / 으이 / 있 / (ㅆ) / 으 / ㅁ
    const P = [[0, 290, 2250, 2950], [.13, 290, 2250, 2950], [.18, 390, 1350, 2500], [.3, 300, 2200, 2900], [.5, 290, 2280, 3000], [.64, 400, 1350, 2500], [.86, 400, 1300, 2400], [.94, 260, 1050, 2200], [1.1, 250, 1000, 2100]];
    [[7, .8], [11, .5], [12, .22]].forEach(([q, v], i) => { const b = a.createBiquadFilter(), w = a.createGain(); b.type = 'bandpass'; b.Q.value = q; w.gain.value = v; P.forEach((p, j) => j ? b.frequency.linearRampToValueAtTime(p[i + 1] * k, t + p[0]) : b.frequency.setValueAtTime(p[i + 1] * k, t)); o.connect(b); o2.connect(b); b.connect(w).connect(g); });
    g.gain.setValueAtTime(.0001, t); for (const [u, v] of [[.02, 1.5], [.15, 1.3], [.18, .9], [.22, 1.4], [.33, 1.2], [.36, .5], [.39, 1.6], [.5, 1.5], [.53, .001], [.63, .001], [.66, 1.7], [.86, 1.5], [.94, .6], [1.1, .001]]) g.gain.linearRampToValueAtTime(v, t + u);
    g.connect(out); for (const x of [o, o2]) { x.start(t); x.stop(t + 1.15); }
    const n = Math.floor(a.sampleRate * .11), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = a.createBufferSource(), h = a.createBiquadFilter(), w = a.createGain(); h.type = 'highpass'; h.frequency.value = 4200; w.gain.value = .5; s.buffer = b; s.connect(h).connect(w).connect(out); s.start(t + .535);
  }
  // 목소리는 처음 쓸 때 늦게 나와요. 소리 없이 한 번 말하게 해서 미리 깨워 둬요
  function ready() { const v = koVoice(); if (!v || speechSynthesis.speaking || speechSynthesis.pending) return; try { const u = new SpeechSynthesisUtterance('아'); u.voice = v; u.lang = v.lang; u.volume = 0; u.rate = 2; out.warm = u; speechSynthesis.speak(u); } catch (e) { } }
  addEventListener('pointerdown', () => setTimeout(ready, 300), { once: true });
  // 다 외치면 done을 불러요
  function shout(side, done) {
    let st = 0; const end = () => { if (st < 2) { st = 2; done(); } }, own = () => { if (st) return; st = 1; yell(side); setTimeout(end, 1180); };
    const v = koVoice(); if (!v) return own();
    try {
      const u = new SpeechSynthesisUtterance('이의 있음!'); u.voice = v; u.lang = v.lang; u.volume = 1; u.rate = 1.15; u.pitch = side === 'con' ? 1.5 : .95;
      u.onstart = () => { if (!st) { st = 1; setTimeout(end, 2200); } }; u.onend = () => { if (st === 1) end(); }; u.onerror = own; out.last = u;
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); speechSynthesis.speak(u);
      setTimeout(() => { if (!st) { own(); speechSynthesis.cancel(); } }, 1500);
    } catch (e) { own(); }
  }
  /* 말소리: '먀' 한 음절. 콧소리 ㅁ에서 시작해 ㅑ로 미끄러지게 두 울림(포먼트)을 움직여요 */
  const VOICE = { pro: [330, 1], con: [450, 1.16], clerk: [560, 1.28], judge: [235, .95], bot: [390, 1.1], jury: [500, 1.2] };
  function mya(a, out, t, who = 'pro', len = .115) {
    const [f0, k] = VOICE[who] || VOICE.pro, f = f0 * (.93 + Math.random() * .2), robo = who === 'bot' || who === 'judge';
    const o = a.createOscillator(), g = a.createGain(); o.type = robo ? 'square' : 'sawtooth';
    o.frequency.setValueAtTime(f * .92, t); o.frequency.linearRampToValueAtTime(f * 1.1, t + len * .45); o.frequency.linearRampToValueAtTime(f * .97, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .012); g.gain.setValueAtTime(.3, t + .026); g.gain.linearRampToValueAtTime(1, t + .045); g.gain.setValueAtTime(1, t + len * .62); g.gain.exponentialRampToValueAtTime(.001, t + len);
    for (const [from, to, q, v] of [[300, 900, 4, .5], [2350, 1500, 6, .3], [2900, 2700, 7, .1]]) { const b = a.createBiquadFilter(), w = a.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(from * k, t); b.frequency.setValueAtTime(from * k, t + .03); b.frequency.linearRampToValueAtTime(to * k, t + .07); w.gain.value = v; o.connect(b).connect(w).connect(g); }
    g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  const S = {
    voice(who) { const a = ctx(); if (a) mya(a, a.destination, a.currentTime + .005, who); },
    babble(who, n = 8) { const a = ctx(); if (!a) return; for (let i = 0; i < n; i++) mya(a, a.destination, a.currentTime + .02 + i * .105 + Math.floor(i / 5) * .09, who); },
    gavel() { knock(0, .95); knock(.3, 1.1); },
    // 판결: 땅, 땅, 땅!
    gavel3() { knock(0, .9); knock(.34, .95); knock(.76, 1.35); },
    objection(side) {
      // 쾅! 하고 부딪힌 뒤 바로 외치고, 외침이 끝나면 빰- 하고 울려요
      noise(0, .34, .9, 4200); tone(190, 0, .34, 'triangle', .55, 48); tone(1400, 0, .07, 'sawtooth', .16, 320);
      const sting = () => { if (!on) return; [[196, .09], [294, .07], [392, .08], [466, .06], [587, .06]].forEach(([f, v]) => { tone(f, 0, .12, 'sawtooth', v); tone(f * 1.122, .15, .8, 'sawtooth', v); }); noise(0, .1, .4, 3000); noise(.15, .4, .6, 5200); tone(98, .15, .5, 'triangle', .4, 65); };
      setTimeout(() => on && shout(side, sting), 60);
    },
    evidence() { [392, 523, 659, 1047].forEach((f, i) => tone(f, i * .07, .22, 'square', .05)); },
    ok() { tone(660, 0, .1); tone(990, .09, .2); }, no() { tone(300, 0, .16, 'square', .06, 200); tone(200, .15, .25, 'square', .06, 120); },
    tick() { tone(880, 0, .07, 'square', .05); }, warn() { [0, .18].forEach(t => tone(740, t, .12, 'square', .06)); },
    step() { [523, 784].forEach((f, i) => tone(f, i * .09, .16, 'triangle', .1)); }, blip() { tone(420 + Math.random() * 80, 0, .03, 'square', .009); },
    drum() { for (let i = 0; i < 16; i++) noise(i * .08, .09, .08 + i * .015, 500); }, win() { [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone(f, i * .13, .24, 'square', .055)); },
  };
  // 배경음: 짧은 자작 반복 멜로디
  const bass = [131, 131, 175, 196], mel = [523, 0, 659, 587, 523, 0, 440, 494, 523, 0, 587, 659, 587, 0, 494, 0];
  function loop() { const go = () => { mel.forEach((f, i) => f && tone(f, i * .25, .2, 'triangle', .011)); bass.forEach((f, i) => { tone(f, i, .4, 'triangle', .025); tone(f * 1.5, i + .5, .3, 'triangle', .015); }); }; go(); bgm = setInterval(go, 4000); }
  const out = { get on() { return on; }, toggle() { on = !on; return on; }, get music() { return !!bgm; }, bgm() { if (bgm) { clearInterval(bgm); bgm = null; } else loop(); return !!bgm; } };
  for (const k in S) out[k] = (...v) => { if (on) S[k](...v); };
  out.mya = mya; out.ready = ready;
  return out;
})();

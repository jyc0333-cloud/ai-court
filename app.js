/* AI 윤리 재판소 — 진행 화면(칠판)과 학생 화면 */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vals = o => o ? Object.values(o) : [], ents = o => o ? Object.entries(o) : [];
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const SIDE = { pro: '찬성', con: '반대', jury: '배심원', clerk: '속기사' }, OTHER = { pro: 'con', con: 'pro' };
const HOSTED = /claude/.test(location.hostname) || !!window.claude; // 아티팩트 안에서는 인쇄와 내려받기가 막혀 있어요
const store = { get(k, d) { try { const v = localStorage.getItem('aicourt-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('aicourt-' + k, JSON.stringify(v)); } catch (e) { } } };

/* ---------- 재판 순서 ---------- */
function stagesOf(fmt, c) {
  const L = [{ id: 'lobby', t: '입장', k: 'lobby' }, { id: 'intro', t: '사건 개요', k: 'intro' }];
  c.warm.forEach((w, i) => L.push({ id: 'w' + i, t: '몸풀기 딜레마 ' + (i + 1), k: 'warm', q: i, m: .75 }));
  L.push({ id: 'pre', t: '첫 번째 투표', k: 'vote', m: .75 });
  const sp = (side, id, t, m) => L.push({ id: side + id, t: `${SIDE[side]} ${t}`, short: t, k: 'sp', side, m, type: id[0] === 'f' ? 'final' : id[0] === 'r' ? 'reb' : 'con' });
  const cx = (side, id, t, to, m) => L.push({ id: side + id, t: `${SIDE[side]} 측 ${t}`, short: t, k: 'cx', side, to, m, type: 'q' });
  if (fmt === 'full') {
    L.push({ id: 'prep', t: '변론 준비', k: 'prep', m: 15 });
    sp('pro', 's1', '입론 1', 3); cx('con', 'q1', '반대 신문 1', 'pros1', 2);
    sp('con', 's1', '입론 1', 3); cx('pro', 'q1', '반대 신문 1', 'cons1', 2);
    sp('pro', 's2', '입론 2', 3); cx('con', 'q2', '반대 신문 2', 'pros2', 2);
    sp('con', 's2', '입론 2', 3); cx('pro', 'q2', '반대 신문 2', 'cons2', 2);
    L.push({ id: 'huddle', t: '작전 회의', k: 'huddle', m: 2 });
    sp('con', 'r1', '반박 1', 2); sp('pro', 'r1', '반박 1', 2); sp('con', 'r2', '반박 2', 2); sp('pro', 'r2', '반박 2', 2);
    L.push({ id: 'jq', t: '배심원 질문', k: 'jq', m: 4 });
  } else {
    L.push({ id: 'prep', t: '변론 준비', k: 'prep', m: 7 });
    sp('pro', 's1', '입론 1', 1.5); cx('con', 'q1', '반대 신문', 'pros1', 1.5);
    sp('con', 's1', '입론 1', 1.5); cx('pro', 'q1', '반대 신문', 'cons1', 1.5);
    sp('pro', 's2', '입론 2', 1.5); sp('con', 's2', '입론 2', 1.5);
    L.push({ id: 'huddle', t: '작전 회의', k: 'huddle', m: 1.5 });
    L.push({ id: 'free', t: '자유 공방', k: 'free', m: 5 });
    L.push({ id: 'jq', t: '배심원 질문', k: 'jq', m: 2.5 });
    sp('con', 'f1', '최종 변론', 1); sp('pro', 'f1', '최종 변론', 1);
  }
  L.push({ id: 'judge', t: '배심원 평의', k: 'judge', m: 2 }, { id: 'verdict', t: '판결 선고', k: 'verdict' }, { id: 'refl', t: '나의 AI 윤리 원칙', k: 'refl', m: 2 });
  return L;
}
const FMT = { quick: ['한 차시 재판', '45분', '팀마다 발언 4칸과 자유 공방'], full: ['정식 재판', '2차시', '반대신문식 토론 12단계, 팀마다 발언 6칸'] };
const slotsOf = (S, side) => S.filter(s => s.side === side && (s.k === 'sp' || s.k === 'cx'));
const caseOf = meta => meta.custom ? customCase(meta.custom) : CASES.find(c => c.id === meta.case) || CASES[0];
function customCase(x) {
  return { id: 'custom', name: x.name || '새봇', job: x.job || '인공지능', bot: { s: 'scroll', c: '#a9dcc3' }, tag: '우리 반 사건', title: x.title || '우리 반이 만든 사건', motion: x.motion,
    story: [['judge', `지금부터 재판을 시작합니다. 피고는 ${x.name || '새봇'}입니다.`], ['clerk', x.desc || '사건을 함께 살펴보겠습니다.'], ['judge', '찬성 측과 반대 측의 이야기를 들어 봅시다.']],
    warm: [], issues: x.issues.map(s => [s, `${s}: 어느 쪽이 더 설득력 있었나요?`]), ev: [], pro: [], con: [], qPro: [], qCon: [], custom: 1 };
}
const tally = (D, key) => { const v = vals(D.votes && D.votes[key]), h = (D.pub && D.pub.hand && D.pub.hand[key]) || {}; return { a: v.filter(x => x === 'a').length + (h.a || 0), b: v.filter(x => x === 'b').length + (h.b || 0), n: v.length }; };
const issueTally = (D, i) => { const v = vals(D.judge).map(x => x && x['i' + i]), h = (D.pub && D.pub.hand && D.pub.hand['i' + i]) || {}; return { a: v.filter(x => x === 'pro').length + (h.a || 0), b: v.filter(x => x === 'con').length + (h.b || 0) }; };
function verdictOf(D, c) {
  const iss = c.issues.map((x, i) => { const t = issueTally(D, i); return { n: x[0], a: t.a, b: t.b, w: t.a > t.b ? 'pro' : t.b > t.a ? 'con' : 'tie' }; });
  const wp = iss.filter(x => x.w === 'pro').length, wc = iss.filter(x => x.w === 'con').length, sc = Object.assign({ pro: 0, con: 0 }, D.score);
  const w = wp !== wc ? (wp > wc ? 'pro' : 'con') : sc.pro !== sc.con ? (sc.pro > sc.con ? 'pro' : 'con') : 'tie';
  const pre = tally(D, 'pre'), post = tally(D, 'post');
  let moved = 0, both = 0; for (const [u, v] of ents(D.votes && D.votes.pre)) { const p = D.votes.post && D.votes.post[u]; if (p) { both++; if (p !== v) moved++; } }
  return { iss, wp, wc, w, by: wp !== wc ? 'issue' : w === 'tie' ? 'tie' : 'score', pro: sc.pro, con: sc.con, pre: [pre.a, pre.b], post: [post.a, post.b], moved, both, t: Date.now() };
}

/* 입력 중인 글을 지키면서 화면을 바꿔요 (한글 조합 중에는 기다려요) */
let composing = false;
addEventListener('compositionstart', () => composing = true, true);
addEventListener('compositionend', () => { composing = false; document.dispatchEvent(new Event('composed')); }, true);
// 누르는 중인 버튼은 손을 뗄 때까지 바꾸지 않아요 (여럿이 한꺼번에 들어와도 눌린 것이 사라지지 않게)
let pressing = null;
addEventListener('pointerdown', e => pressing = e.target, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => setTimeout(() => { pressing = null; document.dispatchEvent(new Event('composed')); }, 60), true);
function patch(el, html, fill) {
  if (!el || el._h === html) return false;
  const act = document.activeElement;
  if ((composing && el.contains(act)) || (pressing && el.contains(pressing))) { el._late = [html, fill]; if (!el._w) { el._w = 1; document.addEventListener('composed', () => { el._w = 0; const l = el._late; el._late = null; if (l) setTimeout(() => patch(el, ...l), 0); }, { once: true }); } return false; }
  el._late = null;
  const keep = {}; $$('input[id],textarea[id]', el).forEach(i => keep[i.id] = i.value);
  const foc = el.contains(act) && act.id ? [act.id, act.selectionStart, act.selectionEnd] : null, sc = $$('[data-sc]', el).map(x => x.scrollTop);
  el.innerHTML = html; el._h = html;
  $$('input[id],textarea[id]', el).forEach(i => { i.value = i.id in keep ? keep[i.id] : (fill && fill(i.id)) || i.value || ''; });
  $$('[data-sc]', el).forEach((x, i) => x.scrollTop = sc[i] || 0);
  if (foc) { const f = el.querySelector('#' + foc[0]); if (f) { f.focus({ preventScroll: true }); try { f.setSelectionRange(foc[1], foc[2]); } catch (e) { } } }
  return true;
}
const btn = (act, t, cls = '', at = '') => `<button type="button" class="b ${cls}" data-a="${act}" ${at}>${t}</button>`;
const img = (who, mood, b, z = 2, flip) => `<img class="px${flip ? ' flip' : ''}" alt="" width="${48 * z}" height="${48 * z}" src="${SP.url(who, mood || {}, b)}">`;
const evCard = (e, i, on, act = 'ev') => `<button type="button" class="ev${on ? ' on' : ''}" data-a="${act}" data-i="${i}" aria-pressed="${!!on}"><span class="tag ${e.k === '사례' ? 'real' : ''}">${e.k === '사례' ? '실제 사례' : '생각 카드'}</span><b>${esc(e.t)}</b><span class="d">${esc(e.d)}</span><small>${esc(e.s)}</small></button>`;
const rulesHTML = () => `<ol class="rules">
<li><b>찬성 변호인단</b>은 논제가 맞다고, <b>반대 변호인단</b>은 틀렸다고 주장해요. 실제 내 생각과 달라도 괜찮아요.</li>
<li>발언은 <b>주장, 이유, 근거</b> 순서로 해요. 증거품을 보여 주면 팀이 5점을 얻어요.</li>
<li>상대 발언에 문제가 있으면 <b>이의 있음!</b>을 눌러요. 재판장이 인정하면 10점, 기각하면 점수가 없어요. 팀마다 쓸 수 있는 횟수가 정해져 있어요.</li>
<li><b>배심원</b>은 끝까지 듣고 쟁점마다 어느 쪽이 더 설득력 있었는지 골라요. 내 생각이 아니라 <b>변론</b>으로 판단해요.</li>
<li><b>속기사</b>는 질문과 답을 짧게 적어 법정 기록을 남겨요.</li>
<li>사람이 아니라 <b>의견</b>에 이의를 제기해요. 끼어들지 않고, 놀리지 않아요.</li></ol>`;

/* =====================================================================
   칠판(재판장) 화면
   ===================================================================== */
class Board {
  constructor(root, net, code, opt = {}) {
    Object.assign(this, { root, net, code, opt, R: 'rooms/' + code, D: null, line: 0, off: [], alive: true, seen: {}, say: null, gavel: 0, evi: null, warned: 0 });
    root.innerHTML = `<div class="board"><header class="hud"><div class="team pro" id="hP"></div><div class="mid"><div class="mt"><span id="hS"></span><strong id="hT"></strong></div><div class="gauge" id="hG"></div></div><div class="team con" id="hC"></div></header>
<main><section class="court"><canvas class="scene px" width="320" height="180" role="img" aria-label="도트로 그린 법정"></canvas><div class="toast2" id="ban" role="status"></div><div id="evi"></div><div id="dlg"></div></section><div id="pan"></div></main>
<nav class="bar" id="bar"></nav><div id="cut"></div><div id="sheet"></div></div>`;
    this.cv = $('.scene', root).getContext('2d'); this.t0 = performance.now();
    this.click = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.act(b.dataset.a, b.dataset, b); else if (e.target.classList.contains('veil')) this.sheet(''); };
    root.addEventListener('click', this.click);
    this.key = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !this.alive || $('.phone')) return; if (e.key === 'Escape') this.sheet(''); else if (e.target.tagName !== 'BUTTON' && e.key === ' ') { e.preventDefault(); this.act('run'); } else if (e.key === 'ArrowRight') this.act('next'); else if (e.key === 'ArrowLeft') this.act('prev'); };
    addEventListener('keydown', this.key);
    this.off.push(net.on(this.R, d => { if (!d || !d.meta) return; const first = !this.D; this.D = d; if (first) { this.c = caseOf(d.meta); this.S = stagesOf(d.meta.fmt, this.c); this.lastI = d.st.i; } this.watch(); this.render(); }));
    // 칠판이 열려 있는 동안에만 학생들이 기록을 볼 수 있어요 (rules.json의 meta/live)
    this.beat = () => net.set(this.R + '/meta/live', net.now()); if (!net.local) { this.beat(); this.hb = setInterval(this.beat, 600000); }
    this.iv = setInterval(() => this.tick(), 200);
    const loop = () => { if (!this.alive) return; const t = performance.now() - this.t0; if (!this.fr || t - this.fr > 90) { this.fr = t; if (this.D) this.draw(t); } requestAnimationFrame(loop); }; loop();
  }
  close() { this.alive = false; clearInterval(this.iv); clearInterval(this.hb); clearTimeout(this.vt); this.off.forEach(f => f()); removeEventListener('keydown', this.key); this.root.removeEventListener('click', this.click); this.root.innerHTML = ''; }
  get st() { return this.S[this.D.st.i]; }
  left() { const s = this.D.st; return s.dur ? Math.min(s.dur, s.run ? s.end - this.net.now() : s.left) : 0; }
  mem(side) { return ents(this.D.members).filter(([, m]) => m.role === side).sort((a, b) => a[1].t - b[1].t); }
  owner(slot) { const u = this.D.slots && this.D.slots[slot]; return u && this.D.members && this.D.members[u] ? this.D.members[u].name : ''; }
  draw(t) {
    const s = this.st, C = this.cv; let talk = this.say;
    if (!talk) talk = s.k === 'intro' ? (this.c.story[this.line] || [])[0] : s.side || (s.k === 'verdict' || s.k === 'judge' ? 'judge' : null);
    const mark = !!talk;
    SP.scene(C, { t, talk, angry: s.k === 'sp' || s.k === 'cx' ? s.side : null, bot: this.c.bot, gavel: this.gavel, mark, jurors: this.D.members ? this.mem('jury').length : 9 });
  }
  tick() {
    if (!this.D) return; const s = this.st, l = this.left(), e = $('#hT', this.root); if (!e) return;
    e.textContent = s.m ? mmss(l) : ''; e.classList.toggle('hot', !!s.m && l <= 30000 && s.m >= 1);
    if (s.m && this.D.st.run) {
      if (s.m >= 1 && l <= 30000 && l > 28000 && this.warned !== s.id + 30) { this.warned = s.id + 30; this.banner('30초 남았어요', 'warn'); Snd.warn(); }
      if (l <= 5000 && l > 0) { const k = Math.ceil(l / 1000); if (this.cd !== k) { this.cd = k; Snd.tick(); } }
      if (l <= 0) { this.net.update(this.R + '/st', { run: false, left: 0, end: null }); this.gavel = performance.now() - this.t0; Snd.gavel(); this.banner(s.k === 'sp' || s.k === 'cx' ? '시간 종료! 발언을 마무리해 주세요' : '시간 종료!', 'end'); }
    }
  }
  banner(t, c = '') { const b = $('#ban', this.root); b.textContent = t; b.className = 'toast2 on ' + c; clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), 2600); }
  // 학생이 보낸 이의·증거에 반응해요
  watch() {
    const D = this.D, o = D.obj;
    if (o && o.id !== this.seen.obj) { this.seen.obj = o.id; if (D.st.run) this.net.update(this.R + '/st', { run: false, left: this.left(), end: null, held: true }); this.cutin(o); }
    if (!o && $('#cut', this.root).firstChild) $('#cut', this.root).innerHTML = '';
    const q = D.cue; if (q && q.id !== this.seen.cue) { const first = this.seen.cue === undefined && !this.ready; this.seen.cue = q.id; if (!first) this.showEv(q); } if (!q) this.seen.cue = this.seen.cue || 0;
    const talk = ents(D.log).filter(([, l]) => ['q', 'a', 'n', 'jq'].includes(l.k)), last = talk[talk.length - 1];
    if (this.ready && last && last[0] !== this.seen.log) Snd.babble(last[1].side || 'jury', Math.min(12, Math.max(4, Math.round((last[1].text || '').length / 2.5)))); this.seen.log = last ? last[0] : 0;
    this.ready = 1;
    if (D.st.i !== this.lastI) { this.lastI = D.st.i; }
  }
  cutin(o) {
    Snd.objection();
    $('#cut', this.root).innerHTML = `<div class="cut ${o.side}" role="dialog" aria-label="이의 제기"><div class="rays"></div><div class="who">${img(o.side, { angry: 1, open: 1, point: 1 }, null, 1)}</div><div class="shout">이의 있음!</div>
<div class="why"><p><b>${esc(SIDE[o.side])} 측${o.name ? ' ' + esc(o.name) : ''}</b>${o.type ? `<span class="tag">${esc(o.type)}</span>` : ''}</p>${o.text ? `<p class="tx">${esc(o.text)}</p>` : '<p class="tx">이유를 말로 설명해 주세요.</p>'}<div class="row">${btn('rule', '이의 인정 +10', 'yes', 'data-ok="1"')}${btn('rule', '이의 기각', 'no', 'data-ok=""')}</div></div></div>`;
    const i = $('#cut img', this.root); i.removeAttribute('width'); i.removeAttribute('height');
  }
  async add(side, n) { const s = Object.assign({ pro: 0, con: 0 }, this.D.score); s[side] = Math.max(0, s[side] + n); await this.net.set(this.R + '/score', s); }
  log(o) { return this.net.push(this.R + '/log', Object.assign({ st: this.st.id, t: this.net.now(), uid: this.net.uid }, o)); }
  showEv(q) {
    const e = this.c.ev[q.i]; if (!e) return; this.evi = q; Snd.evidence();
    $('#evi', this.root).innerHTML = `<div class="evs ${q.side || ''}"><p class="cap">증거 제시!${q.side ? ` ${SIDE[q.side]} 측${q.name ? ' ' + esc(q.name) : ''}` : ''}</p><span class="tag ${e.k === '사례' ? 'real' : ''}">${e.k === '사례' ? '실제 사례' : '생각 카드'}</span><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p><small>출처: ${esc(e.s)}</small>${btn('evx', '닫기')}</div>`;
    if (q.side) { const dup = vals(this.D.log).some(l => l.k === 'ev' && l.side === q.side && l.i === q.i); this.log({ k: 'ev', side: q.side, uid: q.uid || this.net.uid, name: q.name || '', i: q.i, text: e.t, ok: !dup }); if (!dup) this.add(q.side, 5); }
  }
  async go(i) {
    if (i < 0 || i >= this.S.length || this.busy) return; this.busy = 1;
    const s = this.S[i], back = i < this.D.st.i, now = this.net.now(), dur = s.m ? s.m * 60000 : 0; this.line = 0; this.rev = 0; this.warned = 0; this.typed = ''; this.vs = 0; this.revealing = 0; clearTimeout(this.vt); $('#evi', this.root).innerHTML = '';
    if (s.k === 'sp') { const b = this.D.briefs && this.D.briefs[s.side] && this.D.briefs[s.side][s.id]; await this.net.set(this.R + '/shown/' + s.id, Object.assign({}, b, { name: this.owner(s.id) })); }
    if (s.k === 'verdict') this.revealing = 1; if (s.k === 'verdict' && !(back && this.D.pub && this.D.pub.result)) await this.net.set(this.R + '/pub/result', verdictOf(this.D, this.c));
    await this.net.update(this.R, { obj: null, cue: null, st: { i, dur, run: !!dur, end: dur ? now + dur + 1500 : null, left: dur } });
    this.busy = 0; scrollTo(0, 0);
    if (s.k === 'verdict') this.reveal(); else if (s.k === 'intro' || s.k === 'judge') { this.gavel = performance.now() - this.t0; Snd.gavel(); } else Snd.step();
    if (s.k === 'sp') setTimeout(() => this.alive && this.st.id === s.id && Snd.babble(s.side, 9), 450);
    if (s.k !== 'intro' && s.k !== 'lobby') this.banner(s.t);
    if (this.opt.demo) this.opt.demo.stage(s, this);
  }
  reveal() {
    this.vs = 0; this.revealing = 1; const n = this.c.issues.length; Snd.drum();
    const step = () => { if (!this.alive || this.st.k !== 'verdict') return; this.vs++; this.render(); if (this.vs <= n) { Snd.ok(); this.vt = setTimeout(() => { if (this.vs === n) Snd.drum(); step(); }, this.vs === n ? 1700 : 1300); } else { this.revealing = 0; this.gavel = performance.now() - this.t0; Snd.gavel(); setTimeout(() => Snd.win(), 600); } };
    this.vt = setTimeout(step, 1500); this.render();
  }
  async act(a, d = {}) {
    const N = this.net, R = this.R, D = this.D; if (!D) return;
    switch (a) {
      case 'next': if (D.obj) return; if (this.st.k === 'intro' && this.line < this.c.story.length - 1) { if (this.typing) { this.skip = 1; return; } this.line++; this.render(); return; } if (this.D.st.i < this.S.length - 1) this.go(D.st.i + 1); break;
      case 'prev': if (D.obj) return; if (this.st.k === 'intro' && this.line > 0) { this.line--; this.render(); return; } this.go(D.st.i - 1); break;
      case 'jump': this.sheet(''); this.go(+d.i); break;
      case 'run': if (!this.st.m || D.obj) return; if (D.st.run) N.update(R + '/st', { run: false, left: this.left(), end: null }); else { const l = D.st.left > 0 ? D.st.left : 30000; N.update(R + '/st', { run: true, end: N.now() + l, dur: Math.max(l, D.st.dur) }); } break;
      case 'more': if (!this.st.m) return; { const l = Math.max(0, this.left()) + 30000; this.warned = 0; N.update(R + '/st', D.st.run ? { end: N.now() + l, dur: Math.max(D.st.dur, l) } : { left: l, dur: Math.max(D.st.dur, l) }); } break;
      case 'obj': if (D.obj) return; N.set(R + '/obj', { id: 'T' + Date.now(), uid: N.uid, name: '', side: d.s, type: '', text: '', t: N.now() }); break;
      case 'rule': { const o = D.obj; if (!o) return; const ok = !!d.ok; await this.log({ k: 'obj', side: o.side, uid: o.uid, name: o.name, type: o.type, text: o.text, ok }); if (ok) await this.add(o.side, 10); const c = Object.assign({ pro: 0, con: 0 }, D.cnt); c[o.side]++; await N.set(R + '/cnt', c); const held = D.st.held; await N.update(R, { obj: null }); if (held) await N.update(R + '/st', { run: true, end: N.now() + D.st.left, held: null }); this.gavel = performance.now() - this.t0; ok ? Snd.ok() : Snd.no(); this.banner(ok ? `이의를 인정합니다. ${SIDE[o.side]} 측 +10` : '이의를 기각합니다.', ok ? o.side : ''); break; }
      case 'star': this.add(d.s, 5); Snd.ok(); this.log({ k: 'star', side: d.s, text: '재판장 칭찬', name: '' }); this.banner(`훌륭한 변론입니다. ${SIDE[d.s]} 측 +5`, d.s); break;
      case 'evx': $('#evi', this.root).innerHTML = ''; break;
      case 'evs': this.sheet(`<h2>증거품</h2><p class="sub">누르면 칠판에 크게 보여요.</p><div class="evg">${this.c.ev.map((e, i) => evCard(e, i, 0, 'evshow')).join('') || '<p>이 사건에는 준비된 증거품이 없어요.</p>'}</div>`, 1); break;
      case 'evshow': this.sheet(''); this.showEv({ i: +d.i, side: this.st.side && this.st.k === 'sp' ? this.st.side : '' }); break;
      case 'hand': { const h = Object.assign({ a: 0, b: 0 }, D.pub && D.pub.hand && D.pub.hand[d.k]); h[d.v] = Math.max(0, h[d.v] + +d.n); N.set(`${R}/pub/hand/${d.k}`, h); break; }
      case 'open': N.set(`${R}/pub/open/${d.k}`, true); Snd.ok(); break;
      case 'auto': this.auto(); break;
      case 'fill': this.fill(); break;
      case 'menu': this.menu(); break;
      case 'x': this.sheet(''); break;
      case 'rules': this.sheet(`<h2>재판 규칙</h2>${rulesHTML()}`, 1); break;
      case 'people': this.people(); break;
      case 'role': { const [u, r] = [d.u, d.r]; for (const [s, v] of ents(D.slots)) if (v === u) N.set(`${R}/slots/${s}`, null); await N.set(`${R}/members/${u}/role`, r); setTimeout(() => this.people(), 60); break; }
      case 'kick': for (const [s, v] of ents(D.slots)) if (v === d.u) N.set(`${R}/slots/${s}`, null); await N.set(`${R}/members/${d.u}`, null); setTimeout(() => this.people(), 60); break;
      case 'sample': this.sheet(`<h2>예시 변론</h2><p class="sub">토론이 막힐 때 한 가지만 골라 보여 주세요.</p><div class="two">${['pro', 'con'].map(s => `<div class="smp ${s}"><h3>${SIDE[s]} 측</h3>${this.c[s].map(x => `<p><b>${esc(x.c)}</b><br>${esc(x.r)}</p>`).join('') || '<p>직접 만든 사건에는 예시가 없어요.</p>'}</div>`).join('')}</div>`, 1); break;
      case 'steps': this.sheet(`<h2>재판 순서</h2><p class="sub">누르면 그 순서로 바로 가요.</p><ol class="steps">${this.S.map((s, i) => `<li><button type="button" data-a="jump" data-i="${i}" class="${i === D.st.i ? 'on' : i < D.st.i ? 'past' : ''}"><span>${esc(s.t)}</span><small>${s.m ? (s.m >= 1 ? Math.floor(s.m) + '분' : '') + (s.m % 1 ? ' ' + Math.round((s.m % 1) * 60) + '초' : '') : ''}</small></button></li>`).join('')}</ol>`, 1); break;
      case 'snd': Snd.toggle(); this.menu(); break;
      case 'bgm': Snd.bgm(); this.menu(); break;
      case 'full': try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch (e) { this.banner('이 화면에서는 전체 화면을 쓸 수 없어요'); } this.sheet(''); break;
      case 'paper': this.paper(); break;
      case 'print': window.print(); break;
      case 'csv': this.csv(); break;
      case 'copy': try { await navigator.clipboard.writeText(this.plain()); this.banner('판결문을 복사했어요'); } catch (e) { this.banner('복사하지 못했어요'); } break;
      case 'view': this.sheet(''); this.opt.preview(d.u); break;
      case 'quit': this.sheet(`<h2>재판을 끝낼까요?</h2><p class="sub">기록을 저장했는지 확인해 주세요. 끝내면 이 재판의 기록이 지워져요.</p><div class="row end">${btn('x', '계속하기')}${btn('bye', '끝내기', 'no')}</div>`); break;
      case 'bye': this.opt.exit(); break;
    }
  }
  sheet(h, wide) { const el = $('#sheet', this.root); el.innerHTML = h ? `<div class="veil"><div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${h}<button type="button" class="close" data-a="x" aria-label="닫기"></button></div></div>` : ''; if (h) $('.sheet', el).focus?.(); }
  menu() {
    const m = [['steps', '재판 순서'], ['rules', '규칙 보기'], ['people', '참가자'], ['sample', '예시 변론'], ['snd', '효과음 ' + (Snd.on ? '끄기' : '켜기')], ['bgm', '배경음 ' + (Snd.music ? '끄기' : '켜기')], ['full', '전체 화면'], ['paper', '판결문'], ['csv', '학생 기록'], ['quit', '재판 끝내기']];
    const demo = this.opt.demo ? `<h3>학생 화면 미리 보기</h3><div class="grid3">${this.opt.demo.views().map(([u, t]) => btn('view', t, 'y', `data-u="${u}"`)).join('')}</div>` : '';
    this.sheet(`<h2>메뉴</h2><div class="grid3">${m.map(([a, t]) => btn(a, t, a === 'quit' ? 'no' : '')).join('')}</div>${demo}`);
  }
  people() {
    const all = ents(this.D.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true }));
    this.sheet(`<h2>참가자 ${all.length}명</h2><p class="sub">역할을 누르면 바로 바뀌어요. 맡은 발언 칸은 비워져요.</p><ul class="ppl">${all.map(([u, m]) => `<li><b>${esc(m.name)}</b><span>${Object.keys(SIDE).map(r => `<button type="button" data-a="role" data-u="${esc(u)}" data-r="${r}" class="${r} ${m.role === r ? 'on' : ''}">${SIDE[r]}</button>`).join('')}<button type="button" data-a="kick" data-u="${esc(u)}">내보내기</button></span></li>`).join('') || '<li>아직 들어온 학생이 없어요.</li>'}</ul>`, 1);
  }
  async auto() {
    const ids = Object.keys(this.D.members || {}); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[ids[i], ids[j]] = [ids[j], ids[i]]; }
    const n = ids.length, team = n < 4 ? Math.floor(n / 2) : Math.max(1, Math.min(Math.round(n * .3), 10)), up = {};
    ids.forEach((u, i) => { up[`members/${u}/role`] = i < team ? 'pro' : i < team * 2 ? 'con' : i === team * 2 ? 'clerk' : 'jury'; }); if (n === team * 2 + 1) up[`members/${ids[n - 1]}/role`] = 'jury';
    for (const [p, v] of ents(up)) await this.net.set(this.R + '/' + p, v); await this.net.set(this.R + '/slots', null); this.fill(up); this.banner('역할을 나눴어요');
  }
  async fill() {
    await new Promise(r => setTimeout(r, 80));
    for (const side of ['pro', 'con']) { const ms = this.mem(side).map(x => x[0]); if (!ms.length) continue; const cnt = {}; vals(this.D.slots).forEach(u => cnt[u] = (cnt[u] || 0) + 1);
      for (const s of slotsOf(this.S, side)) if (!(this.D.slots && this.D.slots[s.id] && this.D.members[this.D.slots[s.id]])) { ms.sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0)); cnt[ms[0]] = (cnt[ms[0]] || 0) + 1; await this.net.set(`${this.R}/slots/${s.id}`, ms[0]); } }
    Snd.ok();
  }
  /* ---------- 그리기 ---------- */
  render() {
    if (!this.D || !this.alive) return; const D = this.D, s = this.st, r = this.root, sc = Object.assign({ pro: 0, con: 0 }, D.score), max = D.meta.obj, cn = Object.assign({ pro: 0, con: 0 }, D.cnt);
    $('.board', r).dataset.k = s.k;
    for (const [side, id] of [['pro', '#hP'], ['con', '#hC']]) patch($(id, r), `${img(side, {}, null, 1, side === 'con')}<div><b>${SIDE[side]} 측</b><strong>${sc[side]}<small>점</small></strong></div><div class="tk" title="남은 이의"><span>이의</span>${Array.from({ length: max }, (_, i) => `<i class="${i < max - cn[side] ? 'on' : ''}"></i>`).join('')}</div>${['sp', 'cx', 'free', 'jq'].includes(s.k) ? btn('star', '칭찬 +5', '', `data-s="${side}"`) : ''}`);
    patch($('#hS', r), esc(s.t));
    const tot = sc.pro + sc.con, p = tot ? Math.round(sc.pro / tot * 100) : 50; patch($('#hG', r), `<i style="width:${p}%"></i>`);
    const deb = ['sp', 'cx', 'free', 'jq'].includes(s.k);
    patch($('#bar', r), btn('prev', '이전', '', D.st.i ? '' : 'disabled') + (s.m ? btn('run', D.st.run ? '멈춤' : '시작') + btn('more', '+30초') : '') + (deb ? btn('obj', '찬성 이의', 'pro', 'data-s="pro"') + btn('obj', '반대 이의', 'con', 'data-s="con"') + btn('evs', '증거품') : '') + btn('menu', '메뉴') + (D.st.i < this.S.length - 1 ? btn('next', s.k === 'lobby' ? '재판 시작' : '다음', 'y') : btn('paper', '판결문 저장', 'y')));
    this.dialog(s); this.panel(s); this.tick();
  }
  dialog(s) {
    const el = $('#dlg', this.root), D = this.D; let h = '';
    if (s.k === 'intro') {
      const [w, t] = this.c.story[this.line], nm = { judge: '재판장 땅땅봇', clerk: '서기 햄서기', bot: `피고 ${this.c.name}`, pro: '찬성 측 멍변', con: '반대 측 토변' }[w];
      patch(el, `<div class="dlg ${w}"><div class="pt">${img(w, {}, this.c.bot, 2, w === 'con')}</div><div class="tx"><b class="nm">${esc(nm)}</b><p id="ty"></p></div></div>`);
      if (this.typed !== s.id + this.line) { this.typed = s.id + this.line; this.type(t, w); } return;
    }
    if (s.k === 'sp') {
      const b = (D.shown && D.shown[s.id]) || {}, e = b.ev ? String(b.ev).split(',').map(i => this.c.ev[i]).filter(Boolean) : [];
      const li = (k, t) => t ? `<p><em>${k}</em><span>${esc(t)}</span></p>` : '';
      const body = li(s.type === 'con' ? '주장' : s.type === 'reb' ? '반박' : '한마디', b.c) + li('이유', b.r) + li('근거', [e.map(x => x.t).join(', '), b.x].filter(Boolean).join(': ')) + li('원칙', b.p);
      h = `<div class="dlg ${s.side}"><div class="pt">${img(s.side, { angry: 1 }, null, 2, s.side === 'con')}</div><div class="tx"><b class="nm">${SIDE[s.side]} 측 ${esc(b.name || '변호인')}</b><div class="br">${body || `<p><span>${s.type === 'con' ? '주장, 이유, 근거 순서로 변론해 주세요.' : s.type === 'reb' ? '상대 주장 가운데 하나를 골라 왜 틀렸는지 말해 주세요.' : '가장 기억에 남기고 싶은 말로 마무리해 주세요.'}</span></p>`}</div></div></div>`;
    }
    if (s.k === 'cx' || s.k === 'jq' || s.k === 'free') {
      const L = ents(D.log).filter(([, l]) => l.st === s.id && ['q', 'a', 'n', 'jq'].includes(l.k)).slice(-3).map(x => x[1]);
      const tip = s.k === 'cx' ? `<b>${esc(this.owner(s.id) || SIDE[s.side] + ' 측')}</b> 질문, <b>${esc(this.owner(s.to) || SIDE[OTHER[s.side]] + ' 측')}</b> 답변. 짧게 묻고 짧게 답해요.` : s.k === 'free' ? '손을 들고 번갈아 말해요. 30초를 넘기지 않아요.' : '배심원이 궁금한 것을 묻고 두 팀이 답해요.';
      h = `<div class="dlg ${s.side || ''}"><div class="tx full"><p class="tip">${tip}</p>${L.map(l => `<p class="ln ${l.side || ''}"><em>${l.k === 'a' ? '답' : l.k === 'n' ? '말' : '질문'}</em><span>${l.name && l.k === 'jq' ? `<b>${esc(l.name)}</b> ` : ''}${esc(l.text)}</span></p>`).join('')}</div></div>`;
    }
    patch(el, h);
  }
  type(t, w) {
    const run = ++this.tn || (this.tn = 1); let i = 0; this.typing = true; this.skip = 0;
    const f = () => { const p = $('#ty', this.root); if (!p || run !== this.tn || !this.alive) return; i = this.skip ? t.length : i + 1; p.textContent = t.slice(0, i); if (i % 3 === 1 && /[^\s.,!?…"']/.test(t[i - 1] || ' ')) Snd.voice(w); if (i < t.length) setTimeout(f, 34); else this.typing = false; }; f();
  }
  steppers(k, a, b) { return `<div class="hands"><span>손들기로 세기</span>${[['a', a], ['b', b]].map(([v, t]) => `<span class="st"><button type="button" data-a="hand" data-k="${k}" data-v="${v}" data-n="-1" aria-label="${esc(t)} 한 명 빼기">−</button><em>${esc(t)}</em><button type="button" data-a="hand" data-k="${k}" data-v="${v}" data-n="1" aria-label="${esc(t)} 한 명 더하기">+</button></span>`).join('')}</div>`; }
  bars(t, a, b, show) {
    const n = t.a + t.b, pa = n ? Math.round(t.a / n * 100) : 0; return `<div class="ab"><div class="opt a"><b>${esc(a)}</b>${show ? `<strong>${t.a}명</strong><i style="height:${pa}%"></i>` : ''}</div><div class="opt b"><b>${esc(b)}</b>${show ? `<strong>${t.b}명</strong><i style="height:${n ? 100 - pa : 0}%"></i>` : ''}</div></div>`;
  }
  panel(s) {
    const D = this.D, c = this.c, el = $('#pan', this.root), op = (D.pub && D.pub.open) || {}, solo = !D.members; let h = '';
    if (s.k === 'lobby') {
      const url = location.host + location.pathname.replace(/index\.html$/, '');
      const col = side => `<div class="col ${side}"><h3>${SIDE[side]} 변호인단 <small>${this.mem(side).length}명</small></h3><ul>${slotsOf(this.S, side).map(x => `<li><span>${esc(x.short)}</span><b>${esc(this.owner(x.id)) || '<i>비어 있음</i>'}</b></li>`).join('')}</ul><p>${this.mem(side).map(x => esc(x[1].name)).join(', ')}</p></div>`;
      const others = `<div class="col etc"><h3>배심원 <small>${this.mem('jury').length}명</small></h3><p>${this.mem('jury').map(x => esc(x[1].name)).join(', ') || '아직 없어요'}</p><h3>속기사 <small>${this.mem('clerk').length}명</small></h3><p>${this.mem('clerk').map(x => esc(x[1].name)).join(', ') || '아직 없어요'}</p></div>`;
      h = `<div class="card lob"><div class="motion"><small>${esc(c.title)}</small><h2>${esc(c.motion)}</h2></div>${this.net.local && !this.opt.demo ? `<div class="soloh"><p>찬성 변호인단, 반대 변호인단, 배심원을 정하고 시작해 주세요. 이의 제기와 투표는 아래 버튼으로 직접 넣어요.</p>${rulesHTML()}</div>` : `<div class="join">${this.opt.demo ? '<p>체험 재판이라 가상의 학생 15명이 함께해요. 이름은 모두 예시예요.</p>' : `<div class="qr" id="qr"></div><p>주소 <b>${esc(url)}</b></p><p>입장 번호 <strong>${esc(this.code)}</strong></p>`}</div><div class="cols">${col('pro')}${col('con')}${others}</div><div class="row">${btn('auto', '역할 자동 나누기')}${btn('fill', '빈 발언 칸 채우기')}${btn('people', '참가자 고치기')}${btn('rules', '규칙 보기')}</div>`}</div>`;
      if (patch(el, h) && $('#qr', el) && window.qrcode) { const q = qrcode(0, 'M'); q.addData(location.href.split('#')[0].split('?')[0] + '#r' + this.code); q.make(); $('#qr', el).innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } return;
    }
    if (s.k === 'warm') {
      const w = c.warm[s.q], t = tally(D, s.id), show = op[s.id] || !D.st.run;
      h = `<div class="card warm"><h2>${esc(w.q)}</h2>${w.pic ? `<canvas class="road px" width="240" height="72" data-p="${esc(w.pic.join())}"></canvas>` : ''}${this.bars(t, w.a, w.b, show)}<div class="row mid2">${show ? '' : `<p class="wait">${t.a + t.b}명이 골랐어요</p>${btn('open', '결과 공개', 'y', `data-k="${s.id}"`)}`}${this.steppers(s.id, w.a, w.b)}</div></div>`;
    }
    if (s.k === 'vote') { const t = tally(D, 'pre'); h = `<div class="card warm"><small class="lead">변론을 듣기 전, 지금 내 생각은?</small><h2>${esc(c.motion)}</h2>${this.bars(t, '찬성', '반대', op.pre)}<div class="row mid2">${op.pre ? '' : `<p class="wait">${t.a + t.b}명이 투표했어요</p>${btn('open', '결과 공개', '', 'data-k="pre"')}`}${this.steppers('pre', '찬성', '반대')}</div></div>`; }
    if (s.k === 'prep' || s.k === 'huddle') {
      const done = (side, x) => { const b = D.briefs && D.briefs[side] && D.briefs[side][x.id]; return b && (b.c || b.q1); };
      h = `<div class="card prep"><h2>${esc(c.motion)}</h2><div class="cols">${['pro', 'con'].map(side => `<div class="col ${side}"><h3>${SIDE[side]} 변호인단</h3><ul>${slotsOf(this.S, side).map(x => `<li><span>${esc(x.short)}</span><b>${esc(this.owner(x.id)) || '<i>말로 준비</i>'}</b>${done(side, x) ? '<em class="ok">준비됨</em>' : ''}</li>`).join('')}</ul></div>`).join('')}<div class="col etc"><h3>배심원이 판단할 쟁점</h3><ul class="iss">${c.issues.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ul></div></div></div>`;
    }
    if (s.k === 'judge') {
      const n = ents(D.judge).filter(([, v]) => v && Object.keys(v).length >= c.issues.length).length, p = tally(D, 'post');
      h = `<div class="card jud"><small class="lead">배심원은 쟁점마다 더 설득력 있던 쪽을 골라 주세요</small>${c.issues.map((x, i) => { const t = issueTally(D, i); return `<div class="isr"><div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>${this.steppers('i' + i, '찬성 ' + (solo ? t.a : ''), '반대 ' + (solo ? t.b : ''))}</div>`; }).join('')}<div class="isr last"><div><b>모두의 두 번째 투표</b><span>변론을 듣고 난 지금, 논제에 대한 내 생각은?</span></div>${this.steppers('post', '찬성 ' + (solo ? p.a : ''), '반대 ' + (solo ? p.b : ''))}</div>${solo ? '' : `<p class="wait">배심원 ${n}/${this.mem('jury').length}명 판정 완료, 두 번째 투표 ${p.a + p.b}명 참여</p>`}</div>`;
    }
    if (s.k === 'verdict') {
      const v = D.pub && D.pub.result; if (v) { const k = this.revealing ? this.vs : 9, fin = k > v.iss.length; const tag = w => w === 'tie' ? '동점' : SIDE[w] + ' 우세';
        h = `<div class="card ver"><small class="lead">${esc(c.motion)}</small><div class="vis">${v.iss.map((x, i) => `<div class="vi ${i < k ? x.w : 'hid'}"><b>${esc(x.n)}</b><strong>${i < k ? tag(x.w) : '?'}</strong><span>${i < k ? `찬성 ${x.a} : 반대 ${x.b}` : ''}</span></div>`).join('')}</div>${fin ? `<div class="stamp ${v.w}"><small>주문</small><strong>${v.w === 'tie' ? '무승부' : SIDE[v.w] + ' 측 승'}</strong></div><p class="why2">${v.by === 'issue' ? `쟁점 ${v.iss.length}개 가운데 ${Math.max(v.wp, v.wc)}개에서 더 설득력 있었습니다.` : v.by === 'score' ? `쟁점은 비겼지만 법정 점수가 ${v.pro} : ${v.con}로 앞섰습니다.` : '쟁점도 점수도 똑같습니다. 두 팀 모두 훌륭했습니다.'} 어느 생각이 정답인지가 아니라 <b>누가 더 잘 설득했는지</b>에 대한 판결입니다.</p>${v.pre[0] + v.pre[1] + v.post[0] + v.post[1] ? `<div class="shift"><h3>우리 반의 생각은 이렇게 움직였어요</h3>${[['처음', v.pre], ['지금', v.post]].filter(x => x[1][0] + x[1][1]).map(([t, x]) => { const n = x[0] + x[1], w = n ? Math.round(x[0] / n * 100) : 50; return `<div class="sb"><span>${t}</span><div><i class="pro" style="width:${w}%">${x[0] ? '찬성 ' + x[0] : ''}</i><i class="con" style="width:${100 - w}%">${x[1] ? '반대 ' + x[1] : ''}</i></div></div>`; }).join('')}${v.both ? `<p>생각이 바뀐 사람 <b>${v.moved}명</b></p>` : ''}</div>` : ''}` : ''}</div>`; }
    }
    if (s.k === 'refl') {
      const L = ents(D.refl); h = `<div class="card ref"><h2>"나는 인공지능을 만들거나 쓸 때 ○○을 지키겠다."</h2><div class="notes" data-sc>${L.map(([u, t], i) => `<p class="n${i % 5}">${esc(t)}</p>`).join('') || `<div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div>`}</div><small>${PRINCIPLE_SRC}</small></div>`;
    }
    if (['sp', 'cx', 'free', 'jq'].includes(s.k)) {
      const L = ents(D.log).map(x => x[1]).filter(l => l.k !== 'jq' || l.st === 'jq').slice(-40).reverse();
      const jq = s.k === 'jq' ? ents(D.log).map(x => x[1]).filter(l => l.k === 'jq') : [];
      h = `<div class="rail" data-sc><h3>${s.k === 'jq' && jq.length ? '배심원 질문' : '법정 기록'}</h3>${(s.k === 'jq' && jq.length ? jq : L).map(l => `<p class="lg ${l.side || 'jury'}"><em>${{ q: '질문', a: '답변', n: '발언', obj: '이의 ' + (l.ok ? '인정' : '기각'), ev: '증거', jq: '질문', star: '칭찬' }[l.k]}</em>${l.name ? `<b>${esc(l.name)}</b> ` : ''}${esc(l.type && l.k === 'obj' ? l.type + (l.text ? ': ' : '') : '')}${esc(l.text)}</p>`).join('') || '<p class="none">이의, 증거, 질문과 답이 여기에 쌓여요.</p>'}</div>`;
    }
    if (patch(el, h)) { const r = $('.road', el); if (r) road(r); }
  }
  /* ---------- 판결문과 기록 ---------- */
  doc() {
    const D = this.D, c = this.c, v = (D.pub && D.pub.result) || verdictOf(D, c), d = new Date(D.meta.created), nm = r => this.mem(r).map(x => x[1].name).join(', ') || '-';
    const rows = this.S.filter(s => ['sp', 'cx', 'free', 'jq'].includes(s.k)).map(s => {
      const b = D.shown && D.shown[s.id], out = []; if (b) { if (b.c) out.push('주장: ' + b.c); if (b.r) out.push('이유: ' + b.r); const e = b.ev ? String(b.ev).split(',').map(i => c.ev[i]).filter(Boolean).map(x => `${x.t}(${x.s})`) : []; if (e.length || b.x) out.push('근거: ' + [e.join(', '), b.x].filter(Boolean).join(' / ')); if (b.p) out.push('윤리 원칙: ' + b.p); }
      vals(D.log).filter(l => l.st === s.id && l.k !== 'star').forEach(l => out.push(`[${{ q: '질문', a: '답변', n: '발언', obj: '이의 ' + (l.ok ? '인정' : '기각'), ev: '증거 제시', jq: '배심원 질문' }[l.k]}] ${l.side ? SIDE[l.side] + ' 측 ' : ''}${l.name || ''} ${l.type ? l.type + '. ' : ''}${l.text || ''}`)); return [s.t, this.owner(s.id) || '', out];
    });
    return { D, c, v, date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`, no: `${d.getFullYear()}윤리${this.code}`, nm, rows };
  }
  paper() {
    const { c, v, date, no, nm, rows, D } = this.doc();
    this.sheet(`<article class="paper"><p class="pc">AI 윤리 재판소</p><h1>판 결</h1><table class="inf"><tr><th>사건</th><td>${esc(no)} ${esc(c.title)}</td></tr><tr><th>피고</th><td>${esc(c.job)} ${esc(c.name)}</td></tr><tr><th>논제</th><td>${esc(c.motion)}</td></tr><tr><th>찬성 측</th><td>${esc(nm('pro'))}</td></tr><tr><th>반대 측</th><td>${esc(nm('con'))}</td></tr><tr><th>배심원</th><td>${esc(nm('jury'))}</td></tr><tr><th>속기사</th><td>${esc(nm('clerk'))}</td></tr><tr><th>날짜</th><td>${date}</td></tr></table>
<h2>주문</h2><p class="pw">${v.w === 'tie' ? '무승부로 한다.' : SIDE[v.w] + ' 측의 승리로 한다.'}</p><h2>이유</h2><h3>1. 쟁점 판정</h3><table><tr><th>쟁점</th><th>판정</th><th>찬성</th><th>반대</th></tr>${v.iss.map(x => `<tr><td>${esc(x.n)}</td><td>${x.w === 'tie' ? '동점' : SIDE[x.w] + ' 우세'}</td><td>${x.a}</td><td>${x.b}</td></tr>`).join('')}</table><p>법정 점수 찬성 ${v.pro}점, 반대 ${v.con}점. 처음 투표 찬성 ${v.pre[0]}, 반대 ${v.pre[1]}. 두 번째 투표 찬성 ${v.post[0]}, 반대 ${v.post[1]}.</p>
<h3>2. 변론 경과</h3><table class="lgs"><tr><th>순서</th><th>발언자</th><th>기록</th></tr>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${r[2].map(esc).join('<br>') || '-'}</td></tr>`).join('')}</table>${D.refl ? `<h3>3. 우리의 AI 윤리 원칙</h3><ul>${ents(D.refl).map(([u, t]) => `<li>${esc(t)}${D.members && D.members[u] ? ` (${esc(D.members[u].name)})` : ''}</li>`).join('')}</ul>` : ''}</article><div class="row end noprint">${HOSTED ? btn('copy', '글로 복사', 'y') : btn('print', '인쇄 또는 PDF 저장', 'y') + btn('copy', '글로 복사') + btn('csv', '학생 기록(엑셀용)')}</div>`, 1);
  }
  plain() { const { c, v, date, no, nm, rows } = this.doc(); return [`AI 윤리 재판소 판결문`, `사건: ${no} ${c.title}`, `논제: ${c.motion}`, `날짜: ${date}`, `찬성 측: ${nm('pro')}`, `반대 측: ${nm('con')}`, '', `주문: ${v.w === 'tie' ? '무승부' : SIDE[v.w] + ' 측 승'}`, ...v.iss.map(x => `- ${x.n}: 찬성 ${x.a}, 반대 ${x.b}`), '', ...rows.flatMap(r => [`[${r[0]}] ${r[1]}`, ...r[2].map(x => '  ' + x)])].join('\n'); }
  table() {
    const D = this.D, L = vals(D.log), ab = { a: '찬성', b: '반대' }; const head = ['번호·이름', '역할', '맡은 발언', '주장·질문 준비', '이의 제기', '이의 인정', '증거 제시', '질문·기록', '첫 투표', '두 번째 투표', '나의 AI 윤리 원칙'];
    return [head, ...ents(D.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true })).map(([u, m]) => { const mine = this.S.filter(s => D.slots && D.slots[s.id] === u), me = L.filter(l => l.uid === u); return [m.name, SIDE[m.role], mine.map(s => s.short).join(' / '), mine.map(s => { const b = D.briefs && D.briefs[s.side] && D.briefs[s.side][s.id]; return b ? [b.c, b.r, b.q1, b.q2, b.q3].filter(Boolean).join(' ') : ''; }).filter(Boolean).join(' / '), me.filter(l => l.k === 'obj').length, me.filter(l => l.k === 'obj' && l.ok).length, me.filter(l => l.k === 'ev').length, me.filter(l => ['q', 'a', 'n', 'jq'].includes(l.k)).length, ab[D.votes && D.votes.pre && D.votes.pre[u]] || '', ab[D.votes && D.votes.post && D.votes.post[u]] || '', (D.refl && D.refl[u]) || '']; })];
  }
  csv() {
    const T = this.table();
    if (HOSTED) { this.sheet(`<h2>학생 기록</h2><p class="sub">공개 주소에 올리면 엑셀용 파일로 내려받을 수 있어요.</p><div class="scroll"><table class="tb">${T.map((r, i) => `<tr>${r.map(x => i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`).join('')}</tr>`).join('')}</table></div>`, 1); return; }
    const safe = x => { x = String(x); if (/^[=+\-@]/.test(x)) x = "'" + x; return `"${x.replace(/"/g, '""')}"`; };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + T.map(r => r.map(safe).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `AI 윤리 재판 기록 ${this.code}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); this.banner('학생 기록을 내려받았어요');
  }
}
/* 트롤리 상황 그림 */
function road(cv) {
  const x = cv.getContext('2d'), [f, s] = cv.dataset.p.split(','), I = SP.INK, r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); }; x.imageSmoothingEnabled = false;
  r(0, 0, 240, 72, '#bfe8c4'); r(0, 34, 240, 30, '#8d86a8'); r(0, 33, 240, 1, I); r(0, 64, 240, 1, I);
  for (let i = 0; i < 240; i += 18) r(i, 48, 9, 2, '#fff');
  const up = s !== 'wall'; if (up) { x.fillStyle = '#8d86a8'; x.beginPath(); x.moveTo(74, 34); x.lineTo(110, 4); x.lineTo(240, 4); x.lineTo(240, 27); x.lineTo(126, 27); x.lineTo(112, 40); x.fill(); r(112, 3, 128, 1, I); r(126, 27, 114, 1, I); for (let i = 124; i < 240; i += 18) r(i, 15, 9, 2, '#fff'); }
  else { r(120, 5, 60, 24, '#d99669'); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) r(120 + i * 10 + (j % 2) * 5, 5 + j * 6, 9, 5, '#e9b98e'); r(119, 4, 62, 1, I); r(119, 29, 62, 1, I); r(119, 4, 1, 26, I); r(180, 4, 1, 26, I); }
  x.drawImage(SP.get('bot', {}, { s: 'car', c: '#6fa8ff' }), 18, 18);
  const man = (a, b, c) => { r(a - 1, b - 1, 8, 16, I); r(a, b, 6, 6, '#ffe3bd'); r(a, b, 6, 2, '#6b4a3a'); r(a, b + 6, 6, 5, c); r(a, b + 11, 2, 3, '#4a3a78'); r(a + 4, b + 11, 2, 3, '#4a3a78'); r(a + 1, b + 3, 1, 1, I); r(a + 4, b + 3, 1, 1, I); };
  const C = ['#ff8fa8', '#ffd35c', '#8fb3fa', '#8fe0c2', '#c9b9f3']; for (let i = 0; i < +f; i++) man(168 + i * 12, 42 + (i % 2) * 4, C[i]); if (up) for (let i = 0; i < +s; i++) man(196 + i * 12, 8, C[2]);
}

/* =====================================================================
   학생 화면
   ===================================================================== */
class Student {
  constructor(root, net, code, exit) {
    Object.assign(this, { root, net, code, exit, R: 'rooms/' + code, u: net.uid, D: {}, off: [], alive: true, tab: 'do', drafts: {}, prep: {} });
    root.innerHTML = `<div class="stu"><header id="sH"></header><nav id="sN" class="tabs"></nav><section id="sM"></section><section id="sO"></section><section id="sL"></section><div class="toast" id="sT" role="status"></div></div>`;
    this.click = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.act(b.dataset.a, b.dataset); }; root.addEventListener('click', this.click);
    this.input = e => { const t = e.target; if (t.dataset.f) this.save(t.dataset.f, t.value); }; root.addEventListener('input', this.input);
    const paths = ['meta', 'st', 'members', 'slots', 'score', 'cnt', 'pub', 'shown', 'log', 'obj'];
    paths.forEach(k => this.sub(k, k));
    this.sub('judge/' + this.u, 'jm'); this.sub('refl/' + this.u, 'rm');
    this.iv = setInterval(() => this.tick(), 250);
  }
  sub(p, k) { this.off.push(this.net.on(this.R + '/' + p, v => { this.D[k] = v; this.queue(); })); }
  queue() { if (this.q) return; this.q = 1; setTimeout(() => { this.q = 0; if (this.alive) this.render(); }, 30); }
  close() { this.alive = false; clearInterval(this.iv); this.off.forEach(f => f()); this.root.removeEventListener('click', this.click); this.root.removeEventListener('input', this.input); this.root.innerHTML = ''; }
  get me() { return this.D.members && this.D.members[this.u]; }
  toast(t) { const e = $('#sT', this.root); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2200); }
  tick() { const s = this.D.st, e = $('#sTm', this.root); if (!s || !e) return; const l = s.dur ? Math.min(s.dur, s.run ? s.end - this.net.now() : s.left) : 0; e.textContent = s.dur ? mmss(l) : ''; e.classList.toggle('hot', !!s.dur && s.run && l < 30000); }
  save(f, v) { this.drafts[f] = v; clearTimeout(this['t' + f]); this['t' + f] = setTimeout(async () => { const [slot, k] = f.split('.'); const ok = await this.net.set(`${this.R}/briefs/${this.me.role}/${slot}/${k}`, v || null); this.toast(ok ? '저장됐어요' : '저장하지 못했어요. 연결을 확인해 주세요'); }, 700); }
  async act(a, d) {
    const N = this.net, R = this.R, D = this.D, me = this.me;
    if (a === 'tab') { this.tab = d.t; this.render(); return; }
    if (a === 'exit') { this.exit && this.exit(); return; }
    if (a === 'role') { const old = me && me.role; if (old && old !== d.r) for (const [s, v] of ents(D.slots)) if (v === this.u) await N.set(`${R}/slots/${s}`, null); if (!await N.set(`${R}/members/${this.u}`, { name: this.name || me.name, role: d.r, t: N.now() })) this.toast('지금은 역할을 바꿀 수 없어요'); return; }
    if (a === 'slot') { const v = D.slots && D.slots[d.s]; if (v === this.u) return void N.set(`${R}/slots/${d.s}`, null); if (v) return this.toast('다른 친구가 맡은 칸이에요'); if (vals(D.slots).filter(x => x === this.u).length >= 2) return this.toast('한 사람은 두 칸까지 맡을 수 있어요'); if (!await N.claim(`${R}/slots/${d.s}`, this.u)) this.toast('방금 다른 친구가 골랐어요'); return; }
    if (a === 'vote') { this['v_' + d.k] = d.v; if (await N.set(`${R}/votes/${d.k}/${this.u}`, d.v)) this.toast('투표했어요'); this.render(); return; }
    if (a === 'jud') { N.set(`${R}/judge/${this.u}/${d.k}`, d.v); return; }
    if (a === 'pick') { const s = d.s, cur = this.brief(s), L = cur.ev ? String(cur.ev).split(',') : [], i = d.i; const n = L.includes(i) ? L.filter(x => x !== i) : [...L, i].slice(-2); N.set(`${R}/briefs/${me.role}/${s}/ev`, n.join(',') || null); return; }
    if (a === 'prin') { const cur = this.brief(d.s); N.set(`${R}/briefs/${me.role}/${d.s}/p`, cur.p === d.v ? null : d.v); return; }
    if (a === 'cue') { if (await N.set(`${R}/cue`, { id: this.u.slice(0, 4) + Date.now(), uid: this.u, name: me.name, side: me.role, i: +d.i, t: N.now() })) this.toast('칠판에 증거를 띄웠어요'); return; }
    if (a === 'ot') { this.ot = d.v; this.render(); return; }
    if (a === 'object') { const el = $('#obx', this.root), text = el.value.trim(); if (!this.ot) return this.toast('어떤 문제인지 골라 주세요'); const ok = await N.claim(`${R}/obj`, { id: this.u.slice(0, 4) + Date.now(), uid: this.u, name: me.name, side: me.role, type: this.ot, text: text.slice(0, 200), t: N.now() }); if (ok) { el.value = ''; this.ot = ''; this.toast('이의 있음!'); this.render(); } else this.toast('다른 이의를 살펴보는 중이에요'); return; }
    const send = async (id, path, o) => { const el = $(id, this.root), text = el.value.trim(); if (!text) return this.toast('내용을 적어 주세요'); if (await N.push(`${R}/${path}`, Object.assign({ uid: this.u, name: me.name, t: N.now(), text: text.slice(0, 200) }, o))) { el.value = ''; el.focus(); return true; } this.toast('보내지 못했어요'); };
    if (a === 'chat') return void send('#chx', 'chat/' + me.role, {});
    if (a === 'jq') { if (await send('#jqx', 'log', { k: 'jq', st: this.st.id })) this.toast('질문을 보냈어요'); return; }
    if (a === 'ck') { this.ck = d.v; this.render(); return; }
    if (a === 'cs') { this.cs = d.v; this.render(); return; }
    if (a === 'rec') { const s = this.st, k = this.ck || (s.k === 'cx' ? 'q' : 'n'), side = s.k === 'cx' ? (k === 'q' ? s.side : OTHER[s.side]) : s.side || this.cs || 'pro', u = D.slots && D.slots[s.k === 'cx' ? (k === 'q' ? s.id : s.to) : s.id]; if (await send('#rcx', 'log', { k, side, st: s.id, who: u && D.members[u] ? D.members[u].name : '', name: u && D.members[u] ? D.members[u].name : SIDE[side] + ' 측' })) { this.ck = s.k === 'cx' ? (k === 'q' ? 'a' : 'q') : k; this.render(); } return; }
    if (a === 'refl') { const t = $('#rfx', this.root).value.trim(); if (!t) return this.toast('한 줄을 적어 주세요'); this.toast(await N.set(`${R}/refl/${this.u}`, t.slice(0, 200)) ? '칠판에 붙였어요' : '보내지 못했어요'); }
  }
  get st() { return this.S[this.D.st.i]; }
  brief(s) { const me = this.me; return (this.D.briefs && this.D.briefs[s]) || {}; }
  render() {
    const D = this.D, r = this.root, me = this.me; if (!D.meta || !D.st) return;
    if (!this.S) { this.c = caseOf(D.meta); this.S = stagesOf(D.meta.fmt, this.c); }
    if (!me) { patch($('#sM', r), '<div class="box"><p>재판장이 역할을 정리하고 있어요. 다시 입장해 주세요.</p>' + btn('exit', '다시 입장하기', 'y') + '</div>'); return; }
    this.name = me.name;
    if ((me.role === 'pro' || me.role === 'con') && this.sideSub !== me.role) { this.sideSub = me.role; if (this.sOff) this.sOff.forEach(f => f()); D.briefs = D.chat = null; this.sOff = [['briefs', 'briefs'], ['chat', 'chat']].map(([p, k]) => this.net.on(`${this.R}/${p}/${me.role}`, v => { this.D[k] = v; this.queue(); })); this.off.push(...this.sOff); }
    const s = this.st, c = this.c, team = me.role === 'pro' || me.role === 'con', sc = Object.assign({ pro: 0, con: 0 }, D.score);
    if (this.sid !== s.id) { this.sid = s.id; this.ck = ''; this.tab = 'do'; r.scrollTop = 0; if (r.id === 'app') scrollTo(0, 0); }
    patch($('#sH', r), `<div class="me ${me.role}">${img(me.role === 'jury' ? 'judge' : me.role, {}, null, 1)}<div><b>${esc(me.name)}</b><span>${SIDE[me.role]}${team ? ' 변호인' : ''}</span></div></div><div class="now"><span>${esc(s.t)}</span><strong id="sTm"></strong></div>`);
    patch($('#sN', r), [['do', '할 일'], ['ev', '증거품'], ['log', '법정 기록'], ['rule', '규칙']].map(([k, t]) => `<button type="button" data-a="tab" data-t="${k}" class="${this.tab === k ? 'on' : ''}">${t}</button>`).join(''));
    const mine = this.S.filter(x => D.slots && D.slots[x.id] === this.u);
    let m = '', o = '', l = '';
    if (this.tab === 'ev') m = `<div class="box"><h2>증거품</h2><div class="evg">${c.ev.map((e, i) => evCard(e, i, 0, 'none')).join('') || '<p>직접 자료를 찾아 보세요.</p>'}</div><h2>AI 윤리 7대 원칙</h2><div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div><small>${PRINCIPLE_SRC}</small></div>`;
    else if (this.tab === 'rule') m = `<div class="box"><h2>재판 규칙</h2>${rulesHTML()}</div>`;
    else if (this.tab === 'log') m = `<div class="box">${this.record()}</div>`;
    else {
      const mot = `<div class="mot"><small>논제</small><b>${esc(c.motion)}</b></div>`;
      if (s.k === 'lobby') {
        const n = k => vals(D.members).filter(x => x.role === k).length;
        const desc = { pro: '논제가 맞다고 주장해요', con: '논제가 틀렸다고 주장해요', jury: '끝까지 듣고 판결해요', clerk: '질문과 답을 기록해요' };
        m = `${mot}<div class="box"><h2>역할 고르기</h2><div class="roles">${Object.keys(SIDE).map(k => `<button type="button" data-a="role" data-r="${k}" class="role ${k} ${me.role === k ? 'on' : ''}">${img(k === 'jury' ? 'judge' : k, {}, null, 1)}<b>${SIDE[k]}</b><span>${desc[k]}</span><em>${n(k)}명</em></button>`).join('')}</div></div>${team ? `<div class="box"><h2>발언 칸 고르기 <small>한 사람 두 칸까지</small></h2><div class="slots">${slotsOf(this.S, me.role).map(x => { const u = D.slots && D.slots[x.id]; return `<button type="button" data-a="slot" data-s="${x.id}" class="slot ${u === this.u ? 'on' : u ? 'tk' : ''}"><b>${esc(x.short)}</b><span>${u === this.u ? '내가 맡음' : u && D.members[u] ? esc(D.members[u].name) : '비어 있음'}</span></button>`; }).join('')}</div><p class="sub">발언을 맡지 않아도 이의 제기와 작전 쪽지로 함께해요.</p></div>` : ''}`;
      } else if (s.k === 'intro') m = `${mot}<div class="box ctr">${img('bot', {}, c.bot, 3)}<h2>${esc(c.title)}</h2><p>피고는 <b>${esc(c.job)} ${esc(c.name)}</b>. 칠판을 보며 사건을 들어 보세요.</p></div>`;
      else if (s.k === 'warm' || s.k === 'vote') { const w = s.k === 'warm' ? c.warm[s.q] : { q: c.motion, a: '찬성', b: '반대' }, k = s.id, v = this['v_' + k]; m = `<div class="box ctr"><small class="lead">${s.k === 'vote' ? '변론을 듣기 전, 지금 내 생각은?' : '정답은 없어요. 하나만 골라요'}</small><h2 class="big">${esc(w.q)}</h2><div class="pick2">${['a', 'b'].map(x => `<button type="button" data-a="vote" data-k="${k}" data-v="${x}" class="${x} ${v === x ? 'on' : ''}">${esc(w[x])}</button>`).join('')}</div>${v ? '<p class="sub">다른 쪽을 누르면 바꿀 수 있어요.</p>' : ''}</div>`; }
      else if ((s.k === 'prep' || s.k === 'huddle') && team) m = mot + this.prepHTML(mine);
      else if (s.k === 'prep' || s.k === 'huddle') m = `${mot}<div class="box"><h2>${me.role === 'jury' ? '이 쟁점을 살펴 들어요' : '기록할 준비를 해요'}</h2><ul class="iss">${c.issues.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ul>${me.role === 'jury' ? '<p>증거품을 읽어 두고, 두 팀에게 물어볼 질문을 생각해 두세요. 배심원 질문 시간에 물어볼 수 있어요.</p>' : '<p>말한 그대로가 아니라 핵심만 한 문장으로 적으면 돼요.</p>'}</div>`;
      else if (s.k === 'judge') { const j = D.jm || {}, v = this.v_post; m = `${me.role === 'jury' ? `<div class="box"><h2>쟁점 판정</h2><p class="sub">내 생각이 아니라 변론을 듣고 판단해요.</p>${c.issues.map((x, i) => `<div class="jr"><p><b>${esc(x[0])}</b>${esc(x[1])}</p><div class="pick2 s">${['pro', 'con'].map(w => `<button type="button" data-a="jud" data-k="i${i}" data-v="${w}" class="${w === 'pro' ? 'a' : 'b'} ${j['i' + i] === w ? 'on' : ''}">${SIDE[w]} 우세</button>`).join('')}</div></div>`).join('')}</div>` : ''}<div class="box ctr"><small class="lead">변론을 듣고 난 지금, 내 진짜 생각은?</small><h2>${esc(c.motion)}</h2><div class="pick2">${['a', 'b'].map(x => `<button type="button" data-a="vote" data-k="post" data-v="${x}" class="${x} ${v === x ? 'on' : ''}">${x === 'a' ? '찬성' : '반대'}</button>`).join('')}</div></div>`; }
      else if (s.k === 'verdict') m = `<div class="box ctr">${img('judge', { open: 1 }, null, 3)}<h2>판결을 선고합니다</h2><p>칠판을 봐 주세요!</p></div>`;
      else if (s.k === 'refl') m = `<div class="box"><h2>나의 AI 윤리 원칙</h2><p>재판을 하며 든 생각을 한 줄로 남겨요. 칠판에는 이름 없이 보여요.</p><textarea id="rfx" rows="3" maxlength="200" placeholder="나는 인공지능을 쓸 때"></textarea>${btn('refl', D.rm ? '고쳐서 다시 붙이기' : '칠판에 붙이기', 'y')}</div><div class="box"><div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div></div>`;
      else {
        const my = mine.find(x => x.id === s.id), ans = s.k === 'cx' && mine.find(x => x.id === s.to);
        if (my) { const b = this.brief(s.id), ev = b.ev ? String(b.ev).split(',') : []; m = `<div class="box turn ${me.role}"><h2>지금 내 차례예요!</h2>${s.k === 'cx' ? [b.q1, b.q2, b.q3].filter(Boolean).map((q, i) => `<p class="tele"><em>질문 ${i + 1}</em>${esc(q)}</p>`).join('') || '<p>상대 주장에서 이상한 점을 짧게 물어보세요.</p>' : [[s.type === 'final' ? '한마디' : s.type === 'reb' ? '반박' : '주장', b.c], ['이유', b.r], ['근거', b.x], ['원칙', b.p]].filter(x => x[1]).map(x => `<p class="tele"><em>${x[0]}</em>${esc(x[1])}</p>`).join('') || '<p>주장, 이유, 근거 순서로 말해 보세요.</p>'}<h3>증거 제시하기</h3><div class="evb">${c.ev.map((e, i) => ({ e, i })).sort((a, z) => ev.includes('' + z.i) - ev.includes('' + a.i)).map(({ e, i }) => btn('cue', esc(e.t), ev.includes('' + i) ? 'y' : '', `data-i="${i}"`)).join('')}</div></div>`; }
        else if (ans) m = `<div class="box turn ${me.role}"><h2>질문에 답할 차례예요!</h2><p>"예, 아니요"로 먼저 답하고 이유를 한 문장 덧붙여요. 모르면 "확인이 필요합니다"라고 말해도 괜찮아요.</p></div>`;
        else { const nx = mine.map(x => this.S.indexOf(x)).filter(i => i > D.st.i)[0]; m = `<div class="box"><h2>${s.k === 'free' ? '자유 공방 시간이에요' : s.k === 'jq' ? '배심원 질문 시간이에요' : `${SIDE[s.side]} 측 발언을 들어요`}</h2><p>${s.k === 'free' && team ? '손을 들고 말할 기회를 얻어요. 상대의 말에 문제가 있으면 이의를 제기해요.' : me.role === 'jury' ? '쟁점마다 어느 쪽이 더 설득력 있는지 생각하며 들어요.' : team ? '다음에 어떻게 말할지 쪽지로 의논해요.' : '핵심만 짧게 적어 주세요.'}</p>${nx ? `<p class="nx">내 다음 발언: <b>${esc(this.S[nx].short)}</b></p>` : ''}${s.k === 'jq' && me.role === 'jury' ? `<textarea id="jqx" rows="2" maxlength="200" placeholder="두 팀에게 묻고 싶은 것"></textarea>${btn('jq', '질문 보내기', 'y')}` : ''}</div>`; }
        if (me.role === 'clerk') { const cx = s.k === 'cx', k = this.ck || (cx ? 'q' : 'n'); m += `<div class="box"><h2>기록하기</h2>${cx ? `<div class="seg">${[['q', '질문'], ['a', '답변']].map(([v, t]) => `<button type="button" data-a="ck" data-v="${v}" class="${k === v ? 'on' : ''}">${t}</button>`).join('')}</div>` : !s.side ? `<div class="seg">${['pro', 'con'].map(v => `<button type="button" data-a="cs" data-v="${v}" class="${(this.cs || 'pro') === v ? 'on' : ''}">${SIDE[v]} 측 말</button>`).join('')}</div>` : ''}<textarea id="rcx" rows="3" maxlength="200" placeholder="핵심만 한 문장으로"></textarea>${btn('rec', '법정 화면에 올리기', 'y')}</div>`; }
        if (team) {
          const max = D.meta.obj, used = (D.cnt && D.cnt[me.role]) || 0, can = (s.k === 'free' || s.k === 'jq' || (s.k === 'sp' && s.side !== me.role) || s.k === 'cx');
          if (can && !my) o = `<div class="box objb"><h2>이의 있음! <small>남은 횟수 ${Math.max(0, max - used)}번</small></h2>${D.obj ? `<p>재판장이 ${SIDE[D.obj.side]} 측의 이의를 살펴보고 있어요.</p>` : used >= max ? '<p>우리 팀의 이의를 모두 썼어요.</p>' : `<div class="ots">${OBJ_TYPES.map(([t, h]) => `<button type="button" data-a="ot" data-v="${esc(t)}" class="${this.ot === t ? 'on' : ''}"><b>${t}</b><span>${h}</span></button>`).join('')}</div><input id="obx" maxlength="200" placeholder="한 문장으로 이유 쓰기 (선택)">${btn('object', '이의 있음!', 'shoutb ' + me.role)}`}</div>`;
        }
      }
      if (team && s.k !== 'lobby' && !['intro', 'warm', 'vote', 'verdict', 'refl', 'judge'].includes(s.k)) l = `<div class="box"><h2>작전 쪽지 <small>우리 팀만 보여요</small></h2><div class="chat">${vals(D.chat).slice(-12).map(x => `<p class="${x.uid === this.u ? 'mine' : ''}"><b>${esc(x.name)}</b>${esc(x.text)}</p>`).join('') || '<p class="none">첫 쪽지를 남겨 보세요.</p>'}</div><div class="inl"><input id="chx" maxlength="200" placeholder="팀에게 알려 주기">${btn('chat', '보내기')}</div></div>`;
      else if (!team && ['sp', 'cx', 'free', 'jq'].includes(s.k)) l = `<div class="box">${this.record()}</div>`;
    }
    const fill = id => { const e = this.root.querySelector('#' + id); if (id === 'rfx') return D.rm || ''; const f = e && e.dataset.f; if (!f) return ''; if (f in this.drafts) return this.drafts[f]; const [slot, k] = f.split('.'); return this.brief(slot)[k] || ''; };
    patch($('#sM', r), m, fill); patch($('#sO', r), o); patch($('#sL', r), l, () => ''); this.tick();
  }
  record() {
    const D = this.D, c = this.c, out = [];
    this.S.forEach(s => { const b = D.shown && D.shown[s.id], L = vals(D.log).filter(x => x.st === s.id && x.k !== 'star'); if (!b && !L.length) return; out.push(`<h3 class="${s.side || ''}">${esc(s.t)}${b && b.name ? ` (${esc(b.name)})` : ''}</h3>${b && b.c ? `<p class="lg ${s.side}"><b>${esc(b.c)}</b> ${esc(b.r || '')}</p>` : ''}${L.map(l => `<p class="lg ${l.side || 'jury'}"><em>${{ q: '질문', a: '답변', n: '발언', obj: '이의 ' + (l.ok ? '인정' : '기각'), ev: '증거', jq: '배심원' }[l.k]}</em>${esc([l.type, l.text].filter(Boolean).join(': '))}</p>`).join('')}`); });
    return `<h2>법정 기록</h2>${out.reverse().join('') || '<p class="none">변론이 시작되면 여기에 쌓여요.</p>'}`;
  }
  prepHTML(mine) {
    const c = this.c, role = this.me.role, D = this.D, ta = (s, k, label, ph, rows = 2) => `<label for="f-${s}-${k}">${label}</label><textarea id="f-${s}-${k}" data-f="${s}.${k}" rows="${rows}" maxlength="${k === 'x' ? 200 : 300}" placeholder="${ph}"></textarea>`;
    const forms = mine.map(x => { const b = this.brief(x.id), ev = b.ev ? String(b.ev).split(',') : [];
      if (x.k === 'cx') return `<div class="box fm"><h2>${esc(x.short)}</h2><p class="sub">상대 팀에게 물어볼 질문이에요. "예, 아니요"로 답할 수 있으면 좋아요.</p>${[1, 2, 3].map(i => ta(x.id, 'q' + i, '질문 ' + i, i === 1 ? '~라고 하셨는데, 그렇다면 ~인가요?' : '이어서 물어볼 것')).join('')}</div>`;
      const L = { con: ['주장', '우리는 ~해야 한다고 생각합니다.', '이유', '왜냐하면 ~이기 때문입니다.'], reb: ['반박할 상대 주장', '상대 팀은 ~라고 했습니다.', '반박하는 이유', '하지만 ~이기 때문에 받아들일 수 없습니다.'], final: ['기억에 남길 한마디', '인공지능 시대에 우리가 지켜야 할 것은 ~입니다.', '이유', '오늘 재판에서 ~가 밝혀졌기 때문입니다.'] }[x.type];
      return `<div class="box fm"><h2>${esc(x.short)}</h2>${ta(x.id, 'c', L[0], L[1])}${ta(x.id, 'r', L[2], L[3], 3)}<p class="lb">증거품 고르기 <small>두 개까지</small></p><div class="evg">${c.ev.map((e, i) => evCard(e, i, ev.includes('' + i), 'pick').replace('data-i=', `data-s="${x.id}" data-i=`)).join('')}</div>${ta(x.id, 'x', '근거 덧붙이기', '이 증거가 왜 우리 주장을 뒷받침하나요? 직접 찾은 자료는 출처도 써요.')}<p class="lb">관련된 AI 윤리 원칙</p><div class="chips">${PRINCIPLES.map(p => `<button type="button" data-a="prin" data-s="${x.id}" data-v="${p[0]}" class="${b.p === p[0] ? 'on' : ''}">${p[0]}</button>`).join('')}</div></div>`; }).join('');
    const mates = slotsOf(this.S, role).filter(x => !mine.includes(x)).map(x => { const b = this.brief(x.id), u = D.slots && D.slots[x.id]; return `<p><b>${esc(x.short)} ${u && D.members[u] ? esc(D.members[u].name) : ''}</b>${esc([b.c, b.r, b.q1, b.q2, b.q3].filter(Boolean).join(' ')) || '<i>아직 준비 중</i>'}</p>`; }).join('');
    const free = slotsOf(this.S, role).filter(x => this.S.indexOf(x) > D.st.i && !(D.slots && D.slots[x.id] && D.members[D.slots[x.id]]));
    const open = free.length && mine.length < 2 ? `<div class="box"><h2>비어 있는 발언 칸 <small>지금 맡을 수 있어요</small></h2><div class="slots">${free.map(x => `<button type="button" data-a="slot" data-s="${x.id}" class="slot"><b>${esc(x.short)}</b><span>내가 맡기</span></button>`).join('')}</div></div>` : '';
    const ask = c[role === 'pro' ? 'qPro' : 'qCon'];
    return `${open}${forms || '<div class="box"><h2>작전 지원</h2><p>증거품을 읽고, 발언을 맡은 친구에게 쓸 만한 이유와 증거를 쪽지로 알려 주세요.</p></div>'}${ask.length ? `<div class="box"><h2>상대가 이렇게 물을지도 몰라요</h2><ul class="qs">${ask.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div>` : ''}<div class="box"><h2>우리 팀 작전판</h2><div class="mates">${mates}</div></div>`;
  }
}

/* =====================================================================
   체험 재판: 가상의 학생들
   ===================================================================== */
class Demo {
  constructor(code, c, fmt) { this.R = 'rooms/' + code; this.c = c; this.S = stagesOf(fmt, c); this.names = ['1 김하늘', '2 이도윤', '3 박서연', '4 정민준', '5 최지우', '6 윤아린', '7 한예준', '8 강수아', '9 오유나', '10 신주원', '11 임채원', '12 조은호', '13 문가온', '14 배시우', '15 서다인']; this.role = i => i < 4 ? 'pro' : i < 8 ? 'con' : i === 8 ? 'clerk' : 'jury'; this.tm = []; }
  net(i) { return Local.as('demo' + i); }
  views() { return [['demo0', '찬성'], ['demo4', '반대'], ['demo9', '배심원'], ['demo8', '속기사']]; }
  async seed() {
    const N = this.net(0), t = Date.now();
    for (let i = 0; i < 15; i++) await N.set(`${this.R}/members/demo${i}`, { name: this.names[i], role: this.role(i), t: t + i });
    for (const [side, b] of [['pro', 0], ['con', 4]]) { slotsOf(this.S, side).forEach((s, i) => N.set(`${this.R}/slots/${s.id}`, 'demo' + (b + i % 4))); }
  }
  stage(s, B) {
    this.tm.forEach(clearTimeout); this.tm = []; const N = this.net(0), R = this.R, c = this.c, say = (ms, f) => this.tm.push(setTimeout(() => B.alive && f(), ms)), rnd = p => Math.random() < p, human = i => this.watching === 'demo' + i;
    const all = Array.from({ length: 15 }, (_, i) => i).filter(i => !human(i));
    if (s.k === 'warm' || s.k === 'vote') all.forEach(i => say(700 + Math.random() * 6000, () => N.set(`${R}/votes/${s.id}/demo${i}`, rnd(s.k === 'vote' ? .55 : .5) ? 'a' : 'b')));
    if (s.k === 'prep') ['pro', 'con'].forEach(side => slotsOf(this.S, side).forEach((x, i) => { const u = side === 'pro' ? i % 4 : 4 + i % 4; if (human(u)) return; const A = c[side], a = A[i % Math.max(1, A.length)], q = c[side === 'pro' ? 'qCon' : 'qPro']; say(1200 + i * 900, () => N.set(`${R}/briefs/${side}/${x.id}`, x.k === 'cx' ? { q1: q[0] || '근거가 무엇인가요?', q2: q[1] || null } : x.type === 'final' ? { c: side === 'pro' ? '두려워서 멈추기보다, 규칙을 만들며 함께 나아가야 합니다.' : '할 수 있다고 해서 모두 해도 되는 것은 아닙니다.', r: '오늘 증거들이 그것을 보여 주었습니다.', p: PRINCIPLES[side === 'pro' ? 3 : 0][0] } : a ? { c: a.c, r: a.r, ev: '' + a.e, p: PRINCIPLES[a.p][0] } : { c: '논제에 대한 우리 팀의 주장입니다.', r: '여러 이유가 있습니다.' })); }));
    if (s.k === 'sp' && s.type === 'con') { const a = c[s.side][+s.id.slice(-1) - 1]; const u = B.D.slots[s.id]; if (a && this.watching !== u) say(5000, () => N.set(`${R}/cue`, { id: 'd' + Date.now(), uid: u, name: B.owner(s.id), side: s.side, i: a.e, t: Date.now() })); }
    if (s.id === 'cons2' || s.id === 'pros1') say(11000, () => { const side = OTHER[s.side], i = side === 'pro' ? 2 : 6; if (!B.D.obj) N.claim(`${R}/obj`, { id: 'd' + Date.now(), uid: 'demo' + i, name: this.names[i], side, type: '지나친 일반화', text: '모든 경우에 그렇다고 말할 근거가 있나요?', t: Date.now() }); });
    if (s.k === 'cx' && !human(8)) { const q = c[s.side === 'pro' ? 'qCon' : 'qPro']; [['q', q[0]], ['a', '상황에 따라 다르지만, 기준은 미리 정해야 한다고 생각합니다.'], ['q', q[1]]].forEach(([k, t], i) => t && say(2500 + i * 4000, () => N.push(`${R}/log`, { k, st: s.id, side: k === 'q' ? s.side : OTHER[s.side], uid: 'demo8', name: B.owner(k === 'q' ? s.id : s.to), text: t, t: Date.now() }))); }
    if (s.k === 'free' && !human(8)) [['pro', '사람도 실수합니다. 그래서 기준이 더 필요합니다.'], ['con', '기준을 만든 사람이 틀렸다면 모두가 피해를 봅니다.']].forEach(([side, t], i) => say(3500 + i * 4500, () => N.push(`${R}/log`, { k: 'n', st: s.id, side, uid: 'demo8', name: SIDE[side] + ' 측', text: t, t: Date.now() })));
    if (s.k === 'jq') [[10, '두 팀이 모두 동의할 수 있는 규칙은 무엇인가요?'], [12, '10년 뒤에도 같은 주장을 하실 건가요?']].forEach(([i, t], n) => !human(i) && say(2000 + n * 2500, () => N.push(`${R}/log`, { k: 'jq', st: 'jq', uid: 'demo' + i, name: this.names[i], text: t, t: Date.now() })));
    if (s.k === 'judge') { all.forEach(i => say(500 + Math.random() * 6000, () => { N.set(`${R}/votes/post/demo${i}`, rnd(.45) ? 'a' : 'b'); if (i > 8) c.issues.forEach((_, k) => N.set(`${R}/judge/demo${i}/i${k}`, rnd([.35, .65, .42][k % 3]) ? 'pro' : 'con')); })); }
    if (s.k === 'refl') ['AI의 답을 그대로 믿지 않고 한 번 더 확인하겠다.', '친구의 얼굴이나 정보를 허락 없이 AI에 넣지 않겠다.', '누군가 불리해지지 않는지 먼저 살펴보겠다.', 'AI를 썼으면 썼다고 솔직하게 말하겠다.', '마지막 결정은 내가 책임지겠다.'].forEach((t, i) => say(1200 + i * 1100, () => N.set(`${R}/refl/demo${i + 9 > 14 ? i : i + 9}`, t)));
  }
}

/* =====================================================================
   첫 화면
   ===================================================================== */
const App = (() => {
  const root = $('#app'); let view = null, tm = 0;
  const shut = () => { clearInterval(tm); if (view) { view.close(); view = null; } document.body.className = ''; };
  function home() {
    shut(); document.body.className = 'home';
    root.innerHTML = `<div class="hm"><canvas class="px hero" width="320" height="180" aria-hidden="true"></canvas><div class="ttl"><h1><span>AI 윤리</span> 재판소</h1><p>피고는 인공지능, 판결은 우리 반이 내려요</p></div>
<div class="go">${btn('join', '학생 입장', 'y')}${btn('teach', '선생님')}${btn('demo', '체험 재판')}</div><div id="hx"></div></div>`;
    const cv = $('.hero').getContext('2d'); let k = 0; const f = () => { k += 110; const w = ['pro', 'con', 'bot', 'judge'][Math.floor(k / 3300) % 4], c = CASES[Math.floor(k / 13200) % CASES.length]; SP.scene(cv, { t: k, talk: w, angry: w, bot: c.bot, jurors: 9 }); }; f(); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) tm = setInterval(f, 110);
    const code = (location.hash.match(/^#r(\d{4})$/) || [])[1]; if (code) joinBox(code);
  }
  const msg = t => { const e = $('#hx .msg'); if (e) e.textContent = t; };
  function joinBox(code = '') {
    if (!Fire.ready()) { $('#hx').innerHTML = `<div class="box pop"><h2>학생 입장</h2><p>이 화면은 미리 보기라 학생 접속이 안 돼요. 수업에서는 <a href="https://jyc0333-cloud.github.io/ai-court/" target="_blank" rel="noopener">jyc0333-cloud.github.io/ai-court</a>에서 열어 주세요.</p>${btn('demo', '체험 재판 열기', 'y')}</div>`; return; }
    const s = store.get('me', {}); $('#hx').innerHTML = `<form class="box pop" id="jf"><h2>재판소 입장</h2><label for="jc">입장 번호</label><input id="jc" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required placeholder="네 자리 숫자"><div class="inl2"><div><label for="jn">번호</label><input id="jn" inputmode="numeric" maxlength="2" required placeholder="7"></div><div><label for="jm">이름</label><input id="jm" maxlength="10" autocomplete="off" required placeholder="이름"></div></div><p class="msg" role="status"></p><button class="b y">입장</button></form>`;
    $('#jc').value = code; $('#jn').value = s.n || ''; $('#jm').value = s.m || '';
    $('#jf').onsubmit = async e => {
      e.preventDefault(); const c = $('#jc').value.trim(), n = $('#jn').value.trim(), m = $('#jm').value.trim(); msg('들어가는 중이에요');
      try { const net = await Fire.start(), meta = await net.get(`rooms/${c}/meta`); if (!meta) return msg('그런 입장 번호가 없어요. 칠판을 다시 확인해 주세요.');
        store.set('me', { n, m }); const old = await net.get(`rooms/${c}/members/${net.uid}`); if (!old && !await net.set(`rooms/${c}/members/${net.uid}`, { name: `${n} ${m}`, role: 'jury', t: net.now() })) return msg('아직 재판이 열리지 않았어요. 칠판이 켜져 있는지 확인해 주세요.');
        shut(); document.body.className = 'student'; view = new Student(root, net, c, home);
      } catch (err) { msg('연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'); }
    };
  }
  let pick = { case: 'trolley', fmt: 'quick', obj: 3 };
  function setup(demo) {
    shut(); document.body.className = 'setup'; const cs = store.get('custom', null);
    const all = [...CASES, ...(cs ? [customCase(cs)] : [])];
    root.innerHTML = `<div class="set"><header><h1>${demo ? '체험 재판' : '재판 준비'}</h1>${btn('home', '처음으로')}</header>
<h2>어떤 사건을 다룰까요?</h2><div class="cases">${all.map(c => `<button type="button" class="cs ${pick.case === c.id ? 'on' : ''}" data-a="case" data-i="${c.id}" aria-pressed="${pick.case === c.id}">${img('bot', {}, c.bot, 2)}<span class="tag">${esc(c.tag)}</span><b>${esc(c.title)}</b><span class="d">${esc(c.motion)}</span></button>`).join('')}${demo ? '' : `<button type="button" class="cs new" data-a="new"><strong>+</strong><b>${cs ? '우리 반 사건 고치기' : '사건 직접 만들기'}</b><span class="d">원하는 논제와 쟁점으로 재판을 열어요</span></button>`}</div>
<div class="opts"><div><h2>재판 방식</h2><div class="fm2">${ents(FMT).map(([k, f]) => `<button type="button" class="${pick.fmt === k ? 'on' : ''}" data-a="fmt" data-i="${k}"><b>${f[0]} <small>${f[1]}</small></b><span>${f[2]}</span></button>`).join('')}</div></div><div><h2>팀마다 이의 횟수</h2><div class="fm2 n">${[2, 3, 5].map(n => `<button type="button" class="${pick.obj === n ? 'on' : ''}" data-a="on" data-i="${n}"><b>${n}번</b></button>`).join('')}</div></div></div>
<div class="start">${demo ? btn('startdemo', '체험 재판 열기', 'y') : `${btn('startnet', '학생 노트북과 함께', 'y', Fire.ready() ? '' : 'disabled')}${btn('startsolo', '칠판만으로 진행')}`}</div>${!demo && !Fire.ready() ? '<p class="sub c">이 화면은 미리 보기예요. 학생 노트북과 함께하려면 <a href="https://jyc0333-cloud.github.io/ai-court/" target="_blank" rel="noopener">jyc0333-cloud.github.io/ai-court</a>에서 열어 주세요.</p>' : ''}<p class="msg sub c" role="status"></p><div id="hx"></div></div>`; setup.demo = demo;
  }
  function maker() {
    const s = store.get('custom', {}) || {}; $('#hx').innerHTML = `<div class="veil"><form class="sheet" id="mk"><h2>사건 직접 만들기</h2><label for="m1">논제 (찬성 측이 주장할 문장)</label><textarea id="m1" rows="2" maxlength="120" required placeholder="~해야 한다. / ~해도 된다."></textarea><label for="m2">사건 이름</label><input id="m2" maxlength="30" placeholder="멈추지 않는 로봇"><label for="m3">피고 AI 이름</label><input id="m3" maxlength="10" placeholder="새봇"><label for="m4">사건 설명</label><textarea id="m4" rows="3" maxlength="200" placeholder="무슨 일이 있었나요?"></textarea><label for="m5">배심원이 판단할 쟁점 세 가지 (쉼표로 구분)</label><input id="m5" maxlength="60" placeholder="안전, 공정함, 책임"><div class="row end">${btn('mx', '취소')}<button class="b y">저장</button></div></form></div>`;
    $('#m1').value = s.motion || ''; $('#m2').value = s.title || ''; $('#m3').value = s.name || ''; $('#m4').value = s.desc || ''; $('#m5').value = (s.issues || []).join(', ');
    $('#mk').onsubmit = e => { e.preventDefault(); const is = $('#m5').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 3); store.set('custom', { motion: $('#m1').value.trim(), title: $('#m2').value.trim(), name: $('#m3').value.trim(), desc: $('#m4').value.trim(), issues: is.length ? is : ['이익', '위험', '책임'] }); pick.case = 'custom'; setup(false); };
  }
  const meta = net => ({ owner: net.uid, case: pick.case, fmt: pick.fmt, obj: pick.obj, created: net.now(), live: net.now(), custom: pick.case === 'custom' ? store.get('custom', null) : null });
  const fresh = m => ({ meta: m, st: { i: 0, run: false, dur: 0, left: 0 }, score: { pro: 0, con: 0 }, cnt: { pro: 0, con: 0 } });
  function board(net, code, opt) { shut(); scrollTo(0, 0); document.body.className = 'bd'; view = new Board(root, net, code, Object.assign({ exit: async () => { await net.set('rooms/' + code, null); Local.forget('aicourt-solo'); store.set('room', null); if (Snd.music) Snd.bgm(); home(); } }, opt)); }
  async function start(kind) {
    if (kind === 'solo') { Local.reset(); Local.persist('aicourt-solo'); const n = Local.as('teacher'); await n.set('rooms/0000', fresh(meta(n))); board(n, '0000'); }
    if (kind === 'demo') { Local.reset(); const n = Local.as('teacher'), m = meta(n), d = new Demo('2027', caseOf(m), m.fmt); await n.set('rooms/2027', fresh(m)); await d.seed(); board(n, '2027', { demo: d, preview: u => preview(d, u) }); }
    if (kind === 'net') { $('.msg').textContent = '법정을 여는 중이에요'; try { const n = await Fire.start(); for (let k = 0; k < 12; k++) { const code = String(1000 + Math.floor(Math.random() * 9000)); if (await n.set('rooms/' + code, fresh(meta(n)))) { store.set('room', code); return board(n, code); } } throw 0; } catch (e) { $('.msg').textContent = '연결하지 못했어요. 인터넷을 확인하거나 칠판만으로 진행해 주세요.'; } }
  }
  let pv = null;
  function preview(d, u) {
    d.watching = u; const el = document.createElement('div'); el.className = 'phone'; el.innerHTML = `<div class="lap"><div class="lh"><b>${esc(d.views().find(x => x[0] === u)[1])} 학생 화면</b><button type="button" class="b">닫기</button></div><div class="lb2"></div></div>`; document.body.appendChild(el);
    pv = new Student($('.lb2', el), Local.as(u), '2027'); $('.lh button', el).onclick = () => { pv.close(); pv = null; d.watching = ''; el.remove(); };
  }
  function askResume(t, go) { root.insertAdjacentHTML('beforeend', `<div class="veil" id="rs"><div class="sheet"><h2>진행하던 재판이 있어요</h2><p class="sub">${t}</p><div class="row end"><button type="button" class="b" id="rn">새로 시작</button><button type="button" class="b y" id="ry">이어서 하기</button></div></div></div>`); $('#rn').onclick = () => { $('#rs').remove(); Local.forget('aicourt-solo'); store.set('room', null); }; $('#ry').onclick = go; }
  async function teach() {
    setup(false); const solo = Local.restore('aicourt-solo'); if (solo) return askResume('칠판만으로 진행하던 재판을 이어서 할 수 있어요.', () => board(Local.as('teacher'), solo));
    const code = store.get('room', null); if (code && Fire.ready()) { try { const n = await Fire.start(), m = await n.get(`rooms/${code}/meta`); if (m && m.owner === n.uid) askResume(`입장 번호 ${esc(code)} 재판을 이어서 할 수 있어요.`, () => board(n, code)); } catch (e) { } }
  }
  root.addEventListener('click', e => {
    if (view) return; const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const i = b.dataset.i;
    ({ join: () => joinBox(), teach, demo: () => setup(true), home, new: maker, mx: () => $('#hx').innerHTML = '', case: () => { pick.case = i; reset(); }, fmt: () => { pick.fmt = i; reset(); }, on: () => { pick.obj = +i; reset(); }, startdemo: () => start('demo'), startsolo: () => start('solo'), startnet: () => start('net') }[b.dataset.a] || (() => { }))();
  });
  const reset = () => { const y = scrollY; setup(setup.demo); scrollTo(0, y); };
  home();
  // 링크 모음에서 바로 여는 주소: #teacher, #demo
  const go = location.hash; if (go === '#teacher' || go === '#demo') { history.replaceState(null, '', location.pathname); go === '#demo' ? setup(true) : teach(); }
  return { home, get view() { return view; } };
})();

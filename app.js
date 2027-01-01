/* AI 윤리 재판소 — 진행 화면(칠판)과 학생 화면 */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vals = o => o ? Object.values(o) : [], ents = o => o ? Object.entries(o) : [];
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const SIDE = { pro: '찬성', con: '반대', jury: '배심원', clerk: '속기사' }, OTHER = { pro: 'con', con: 'pro' };
const HOSTED = /claude/.test(location.hostname) || !!window.claude; // 아티팩트 안에서는 인쇄와 내려받기가 막혀 있어요
const store = { get(k, d) { try { const v = localStorage.getItem('aicourt-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('aicourt-' + k, JSON.stringify(v)); } catch (e) { } } };

/* ---------- 재판 순서 ---------- */
/* 쉬운 재판: 주장 네 번, 자유 공방, 투표, 판결. g가 있으면 조별 재판에서 그 조의 순서예요 */
function easyOf(c, g) {
  const L = [], P = g == null ? '' : 'g' + g, one = o => L.push(g == null ? o : Object.assign(o, { g })), sp = (side, id, t) => one({ id: P + side + id, t: `${SIDE[side]} ${t}`, short: t, k: 'sp', side, m: 1, type: 'con' });
  one({ id: P + 'intro', t: '사건 개요', k: 'intro' });
  if (g == null) { if (c.warm[0]) one({ id: 'w0', t: '몸풀기 딜레마', k: 'warm', q: 0, m: .75 }); }
  one({ id: P + 'pre', t: '첫 번째 투표', k: 'vote', m: .5 });
  one(g == null ? { id: 'prep', t: '변론 준비', k: 'prep', m: 10 } : { id: P + 'huddle', t: '마지막 준비', k: 'huddle', m: 1.5 });
  sp('pro', 's1', '첫 번째 주장'); sp('con', 's1', '첫 번째 주장'); sp('pro', 's2', '두 번째 주장'); sp('con', 's2', '두 번째 주장');
  one({ id: P + 'free', t: '자유 공방', k: 'free', m: 4 });
  one({ id: P + 'judge', t: '배심원 투표', k: 'judge', m: 2.5 }); one({ id: P + 'verdict', t: '판결 선고', k: 'verdict' });
  return L;
}
const isGroup = m => m.way === 'group';
/* 학생 수에서 나오는 값: 반 전체 재판의 한 팀 인원, 조마다 들어갈 인원, 한 조의 최대 인원 */
const teamOf = n => n < 4 ? Math.floor(n / 2) : Math.max(1, Math.min(Math.round(n * .3), 10));
const sizesOf = (n, gn) => { const a = Array(gn).fill(0); for (let i = 0; i < n; i++) a[Math.floor(i / 2) % gn]++; return a; };
const groupCase = (m, g) => { const id = String(m.gc || '').split(',')[g || 0]; return id === 'custom' && m.custom ? customCase(m.custom) : CASES.find(c => c.id === id) || CASES[0]; };
function stagesFor(m) {
  const L = stages0(m); if (!m.best) return L;
  // 판결 바로 뒤에 '오늘의 변호인' 투표를 넣어요 (m.best가 없는 예전 재판은 그대로)
  return L.flatMap(s => s.k === 'verdict' ? [s, { id: s.id.replace('verdict', 'best'), t: '오늘의 변호인', k: 'best', m: .75, g: s.g }] : [s]);
}
function stages0(m) {
  const end = { id: 'refl', t: '나의 AI 윤리 원칙', k: 'refl', m: 2 };
  if (isGroup(m)) return [{ id: 'lobby', t: '입장', k: 'lobby' }, { id: 'gprep', t: '조별 변론 준비', k: 'prep', m: 20, all: 1 }, ...Array.from({ length: m.gn }, (_, g) => easyOf(groupCase(m, g), g)).flat(), end];
  if (m.fmt === 'easy') return [{ id: 'lobby', t: '입장', k: 'lobby' }, ...easyOf(caseOf(m)), end];
  return stagesOf(m.fmt, caseOf(m));
}
/* 조 자리: slots/seat_조_편_번호 = 학생 */
const seatKey = (g, side, i) => `seat_${g}_${side}_${i}`, seatOf = (D, u) => { for (const [k, v] of ents(D.slots)) if (v === u && k.startsWith('seat_')) { const [, g, side] = k.split('_'); return { k, g: +g, side }; } return null; };
const seated = (D, g, side) => ents(D.slots).filter(([k, u]) => k.startsWith(`seat_${g}_${side}_`) && D.members && D.members[u]).sort().map(([, u]) => u);
/* 배심원 조: 조별 재판은 원래 조, 반 전체 재판은 slots/seat_조_jury_번호 (한 조 최대 6명) */
const JMAX = 6, juryOf = (D, u) => { const m = D.members && D.members[u], t = m && m.role === 'jury' && seatOf(D, u); return t && (isGroup(D.meta) || t.side === 'jury') ? t.g : null; };
const juryIn = (D, g) => ents(D.members).filter(([u]) => juryOf(D, u) === g).map(x => x[0]);
const juryGroups = D => { if (isGroup(D.meta)) return D.meta.gn; const n = D.meta.n || 0, plan = n ? n - teamOf(n) * 2 - (D.meta.fmt === 'easy' ? 0 : 1) : 0, now = vals(D.members).filter(m => m.role === 'jury').length; return Math.max(1, Math.ceil(Math.max(plan, now) / JMAX)); };
/* 출석: pub/abs/학생 = 결석 표시. 조별 재판에서 자기 차례에 결석하면 자리를 비우고, 돌아오면 남은 조 가운데 가장 적은 조로 가요 */
const isAbs = (D, u) => !!(D.pub && D.pub.abs && D.pub.abs[u] != null);
const nextGroups = (D, st) => { const from = st.k === 'refl' ? 99 : st.g == null ? 0 : st.g + 1; return Array.from({ length: D.meta.gn }, (_, g) => g).filter(g => g >= from); };
const attend = (D, st, u) => !isGroup(D.meta) ? (isAbs(D, u) ? (st.k === 'refl' || st.k === 'best' || st.k === 'verdict' ? '결시' : '결석') : '') : seatOf(D, u) ? (isAbs(D, u) ? '결석' : '') : nextGroups(D, st).length ? (isAbs(D, u) ? '결석' : '조 없음') : '결시';
/* 배심원 한 줄 이유: chat/jury 안에 why 표시로 저장. 다시 쓰면 마지막 것만 써요 */
const whyOf = (D, u, P) => vals(D.chat && D.chat.jury).filter(x => x && x.why && x.uid === u && (x.p || '') === P).sort((a, b) => a.t - b.t).pop();
const whysOf = (D, P) => ents(D.members).map(([u, m]) => [m.name, whyOf(D, u, P)]).filter(x => x[1]).map(([n, x]) => ({ n, x: x.text }));
/* 오늘의 변호인: votes/(조)best_후보/투표한 학생. 한 사람은 팀마다 한 표, 자기 자신에게는 못 줘요 */
const bestCands = (D, side) => ents(D.members).filter(([u, m]) => m.role === side && !isAbs(D, u)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true })).map(x => x[0]);
function bestOf(D, side, P) {
  const used = {}, n = bestCands(D, side).map(c => [c, ents(D.votes && D.votes[P + 'best_' + c]).filter(([u]) => u !== c && D.members[u] && !used[u] && (used[u] = 1)).length]), top = Math.max(0, ...n.map(x => x[1]));
  return { win: top ? n.filter(x => x[1] === top).map(x => x[0]) : [], voters: Object.keys(used) };
}
/* 채팅: 전체 채팅은 칠판이 모아서 pub/chat에 올리고, 조별 채팅은 chat/역할 안에서 조 번호로 나눠요 */
const TALK = ['sp', 'cx', 'free', 'jq', 'judge'], chatMode = m => m.chat || 'off';
const BAD = /시발|씨발|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새|새끼|지랄|ㅈㄹ|좆|존나|ㅈㄴ|꺼져|닥쳐|미친놈|미친년|느금|애미|엿먹/;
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
  L.push({ id: 'judge', t: '배심원 평의', k: 'judge', m: 2.5 }, { id: 'verdict', t: '판결 선고', k: 'verdict' }, { id: 'refl', t: '나의 AI 윤리 원칙', k: 'refl', m: 2 });
  return L;
}
const CHATS = [['both', '전체와 조별', '칠판에도 보여요'], ['group', '조별만', '조끼리만 봐요'], ['off', '끄기', '채팅이 없어요']];
const FMT = { easy: ['쉬운 재판', '처음이라면 추천', '주장 말하기, 자유 공방, 투표, 판결만 해요'], quick: ['한 차시 재판', '45분', '팀마다 발언 4칸과 자유 공방'], full: ['정식 재판', '2차시', '반대신문식 토론 12단계, 팀마다 발언 6칸'] };
const slotsOf = (S, side, g) => S.filter(s => s.side === side && s.g === (g == null ? undefined : g) && (s.k === 'sp' || s.k === 'cx'));
const caseOf = meta => meta.custom ? customCase(meta.custom) : CASES.find(c => c.id === meta.case) || CASES[0];
function customCase(x) {
  return { id: 'custom', name: x.name || '새봇', job: x.job || '인공지능', bot: { s: 'scroll', c: '#a9dcc3' }, tag: '우리 반 사건', title: x.title || '우리 반이 만든 사건', motion: x.motion,
    story: [['judge', `지금부터 재판을 시작합니다. 피고는 ${x.name || '새봇'}입니다.`], ['clerk', x.desc || '사건을 함께 살펴보겠습니다.'], ['judge', '찬성 측과 반대 측의 이야기를 들어 봅시다.']],
    warm: [], issues: x.issues.map(s => [s, `${s}: 어느 쪽이 더 설득력 있었나요?`]), ev: [], pro: [], con: [], qPro: [], qCon: [], custom: 1 };
}
const tally = (D, key) => { const v = vals(D.votes && D.votes[key]), h = (D.pub && D.pub.hand && D.pub.hand[key]) || {}; return { a: v.filter(x => x === 'a').length + (h.a || 0), b: v.filter(x => x === 'b').length + (h.b || 0), n: v.length }; };
const issueTally = (D, i, P = '') => { const v = ents(D.judge).filter(([u]) => !D.members || D.members[u]).map(([, x]) => x && x[P + 'i' + i]), h = (D.pub && D.pub.hand && D.pub.hand[P + 'i' + i]) || {}; return { a: v.filter(x => x === 'pro').length + (h.a || 0), b: v.filter(x => x === 'con').length + (h.b || 0) }; };
/* 배심원 조마다 한 표: 조 안에서 더 많이 고른 쪽. 조 안이 동점이면 그 조는 표가 없어요 */
function groupTally(D, i, P = '') {
  const by = {}; for (const [u, x] of ents(D.judge)) { const g = juryOf(D, u), w = x && x[P + 'i' + i]; if (g == null || !w) continue; (by[g] = by[g] || { pro: 0, con: 0 })[w]++; }
  const L = vals(by); return { n: L.length, a: L.filter(x => x.pro > x.con).length, b: L.filter(x => x.con > x.pro).length };
}
function verdictOf(D, c, P = '') {
  const more = (a, b) => a > b ? 'pro' : b > a ? 'con' : 'tie', win = D.meta && D.meta.win === 'group';
  const iss = c.issues.map((x, i) => { const t = issueTally(D, i, P); const g = win ? groupTally(D, i, P) : null, by = g && g.a !== g.b; return Object.assign({ n: x[0], a: t.a, b: t.b, w: by ? more(g.a, g.b) : more(t.a, t.b) }, g && g.n ? { ga: g.a, gb: g.b } : null); });
  const wp = iss.filter(x => x.w === 'pro').length, wc = iss.filter(x => x.w === 'con').length, sc = Object.assign({ pro: 0, con: 0 }, D.score);
  const va = iss.reduce((n, x) => n + x.a, 0), vb = iss.reduce((n, x) => n + x.b, 0), votes = win && va !== vb;
  const w = wp !== wc ? more(wp, wc) : votes ? more(va, vb) : more(sc.pro, sc.con);
  const pre = tally(D, P + 'pre'), post = tally(D, P + 'post'), V = D.votes || {};
  let moved = 0, both = 0; for (const [u, v] of ents(V[P + 'pre'])) { const p = V[P + 'post'] && V[P + 'post'][u]; if (p) { both++; if (p !== v) moved++; } }
  return { iss, wp, wc, w, win: win && iss.some(x => x.ga != null) ? 1 : 0, va, vb, by: wp !== wc ? 'issue' : votes ? 'votes' : w === 'tie' ? 'tie' : 'score', pro: sc.pro, con: sc.con, pre: [pre.a, pre.b], post: [post.a, post.b], moved, both, t: Date.now() };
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
<li><b>채팅</b>에는 재판 이야기만 써요. 이름이 함께 보이고, 선생님이 모두 볼 수 있어요.</li>
<li><b>결석</b>: 조별 재판에서 우리 조 차례에 결석하면 다음에 재판할 조로 옮겨요. 남은 조가 없으면 결시예요.</li>
<li><b>속기사</b>는 질문과 답을 짧게 적어 법정 기록을 남겨요.</li>
<li>사람이 아니라 <b>의견</b>에 이의를 제기해요. 끼어들지 않고, 놀리지 않아요.</li></ol>`;

/* 역할마다 하는 방법 (그림 3장) */
const HOW = {
  team: [['준비해요', '주장, 이유, 증거품을 한 문장씩 써요. 막히면 힌트를 눌러요.', { blink: 1 }], ['말해요', '내 차례가 되면 화면에 뜬 내 글을 보고 읽어요.', { open: 1 }], ['이의 있음!', '상대 말에 근거가 없거나 사실과 다르면 눌러요.', { point: 1, angry: 1, open: 1 }]],
  jury: [['들어요', '두 팀의 말을 끝까지 들어요. 느낀 점은 채팅으로 나눠요.', {}], ['골라요', '우리 조와 의논한 뒤 각자 투표하고, 이유를 한 줄 써요.', { blink: 1 }], ['판결해요', '우리가 고른 결과가 칠판에 판결로 나와요.', { open: 1 }]],
  clerk: [['들어요', '질문과 답에서 중요한 말을 찾아요.', {}], ['적어요', '말한 그대로가 아니라 한 문장으로 줄여요.', { blink: 1 }], ['올려요', '버튼을 누르면 칠판에 바로 떠요.', { open: 1 }]],
};
const howCards = role => `<div class="how">${(HOW[role] || HOW.team).map(([t, d, m], i) => `<div>${m.point ? `<img class="px pt" alt="" src="${SP.url(role, m)}">` : img(role === 'jury' ? 'judge' : role, m, null, 1.5)}<b>${i + 1}. ${t}</b><span>${d}</span></div>`).join('')}</div>`;
/* 학생 화면 맨 위의 '지금 할 일' 한 줄 */
function nowLine(s, role, my, ans) {
  const t = role === 'pro' || role === 'con';
  if (my) return s.k === 'cx' ? '지금 내 차례! 상대에게 질문하세요.' : '지금 내 차례! 아래 글을 보고 말하세요.';
  if (ans) return '상대 질문에 짧게 답하세요.';
  return { lobby: '역할을 고르고 기다려요.', intro: '칠판을 보며 사건을 들어요.', warm: '하나만 골라 누르세요.', vote: '찬성과 반대 중 지금 내 생각을 누르세요.', prep: t ? '아래 칸에 주장과 이유를 쓰세요.' : '쟁점을 읽어 두세요.', huddle: t ? '말할 내용을 마지막으로 고치세요.' : '곧 시작해요. 쟁점을 읽어 두세요.', sp: t && s.side !== role ? '잘 듣고, 문제가 있으면 이의를 제기하세요.' : role === 'clerk' ? '중요한 말을 적으세요.' : '발언을 잘 들으세요.', cx: role === 'clerk' ? '질문과 답을 적으세요.' : '질문과 답을 잘 들으세요.', free: t ? '손을 들고 말하세요.' : role === 'clerk' ? '중요한 말을 적으세요.' : '두 팀의 말을 잘 들으세요.', jq: role === 'jury' ? '궁금한 것을 물어보세요.' : t ? '배심원 질문에 답하세요.' : '질문과 답을 적으세요.', judge: role === 'jury' ? '우리 조와 의논한 뒤 쟁점마다 고르고, 이유를 한 줄 쓰세요.' : '변론을 듣고 난 지금의 내 생각을 투표하세요.', verdict: '칠판에서 판결을 확인하세요.', best: '칭찬하고 싶은 변호인을 팀마다 한 명씩 고르세요.', refl: '나의 다짐을 한 줄 쓰고 칠판에 붙이세요.' }[s.k];
}
/* 선생님 진행 도우미: [이렇게 말해요, 이걸 눌러요] */
function helpLine(s, D, grp) {
  const j = D.meta.judge === 'jury', oj = j ? '이의가 나오면 배심원이 투표해요. 결과만 확인하세요.' : '이의가 나오면 이유가 말이 될 때만 인정하세요. 애매하면 기각해도 돼요.';
  return { lobby: ['칠판의 주소로 들어와서 입장 번호와 번호, 이름을 쓰세요.', grp ? '다 들어오면 [조 자동 편성], 그다음 [준비 시작]' : '다 들어오면 [역할 자동 나누기], 그다음 [재판 시작]'],
    intro: ['어떤 사건인지 같이 읽어 봅시다.', (D.members ? '결석한 학생이 있으면 먼저 [출석]. ' : '') + '한 줄 읽을 때마다 [다음]'], warm: ['정답은 없어요. 내 생각대로 하나만 누르세요.', '다 고르면 [결과 공개], 한두 명에게 이유를 묻고 [다음]'], vote: ['토론을 듣기 전 지금 생각을 투표하세요.', '투표가 모이면 바로 [다음]. 결과는 나중에 보여 주는 게 더 재미있어요'],
    prep: ['주장 한 문장, 이유 한 문장, 증거품 하나면 충분해요.', (grp ? '초록색이 아닌 학생만' : "'준비됨'이 안 뜬 학생만") + " 도와주세요. 일찍 끝나면 " + (grp ? '[1조 재판 시작]. 수업이 끝났으면 창을 닫아도 다음 시간에 이어져요' : '[다음]')], huddle: ['말할 사람은 내 글을 한 번 소리 내어 읽어 보세요.', '시간이 끝나면 [다음]'],
    sp: [`${SIDE[s.side]} 측, 시작하세요. 다른 사람은 끝까지 들어 줍니다.`, '말이 끝나면 [다음]. ' + oj], cx: ['짧게 묻고, 짧게 답하세요.', '끝나면 [다음]. ' + oj], free: ['찬성과 반대가 번갈아 한 명씩 말합니다.', '조용하면 [메뉴 → 예시 변론]에서 하나를 읽어 주세요. ' + oj], jq: ['배심원, 궁금한 것을 물어보세요.', '질문을 읽어 주고 답할 사람을 정한 뒤 [다음]'],
    judge: ['조끼리 채팅으로 의논한 뒤, 투표는 각자 하세요. 누가 더 잘 설득했는지만 봅니다.', '투표가 다 모이면 [다음]. 승패는 앱이 계산해요'], verdict: ['판결이 나왔습니다. 두 팀 모두에게 박수!', D.meta.best ? '생각이 바뀐 학생에게 이유를 묻고 [다음]. 이어서 오늘의 변호인을 뽑아요' : grp ? '[다음]을 누르면 다음 조로 넘어가요. 수업이 끝났으면 그냥 창을 닫아도 이어서 할 수 있어요' : '생각이 바뀐 학생에게 이유를 묻고 [다음]'], best: ['이긴 팀도 진 팀도, 가장 잘한 변호인을 한 명씩 골라 주세요.', D.pub && D.pub['best' + (s.g == null ? '' : 'g' + s.g)] ? '박수 치고 [다음]. ' + (grp ? '수업이 끝났으면 그냥 창을 닫아도 이어서 할 수 있어요' : '') : D.members ? '투표가 모이면 [결과 공개]' : '손을 들어 한 명씩 뽑고 [다음]'], refl: ['오늘 느낀 점을 한 줄로 남겨 주세요.', '[판결문 저장]과 [메뉴 → 학생 기록]을 눌러 저장하세요'] }[s.k] || ['', ''];
}
const teachHow = `<div class="how t4">${[['judge', '고르기', '사건과 재판 방식을 골라요. 처음이면 쉬운 재판이 좋아요.'], ['clerk', '모으기', '칠판에 뜬 주소와 입장 번호를 보여 주고, 다 들어오면 자동으로 나눠요.'], ['pro', '넘기기', '순서가 끝나면 [다음]만 눌러요. 할 말과 누를 버튼은 진행 도우미가 알려 줘요.'], ['con', '판결 보기', '승패는 배심원 투표로 앱이 정해요. 선생님은 누가 맞는지 평가하지 않아도 돼요.']].map(([w, t, d], i) => `<div>${img(w, {}, null, 1.5)}<b>${i + 1}. ${t}</b><span>${d}</span></div>`).join('')}</div>`;

/* =====================================================================
   칠판(재판장) 화면
   ===================================================================== */
class Board {
  constructor(root, net, code, opt = {}) {
    Object.assign(this, { root, net, code, opt, R: 'rooms/' + code, D: null, line: 0, off: [], alive: true, seen: {}, say: null, gavel: 0, evi: null, warned: 0 });
    root.innerHTML = `<div class="board"><header class="hud"><div class="team pro" id="hP"></div><div class="mid"><div class="mt"><span id="hS"></span><strong id="hT"></strong></div><div class="gauge" id="hG"></div></div><div class="team con" id="hC"></div></header>
<main><section class="court"><canvas class="scene px" width="320" height="180" role="img" aria-label="도트로 그린 법정"></canvas><div class="toast2" id="ban" role="status"></div><div id="evi"></div><div id="dlg"></div></section><div id="pan"></div></main>
<div id="help"></div><nav class="bar" id="bar"></nav><div id="cut"></div><div id="sheet"></div></div>`;
    this.cv = $('.scene', root).getContext('2d'); this.t0 = performance.now();
    this.click = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.act(b.dataset.a, b.dataset, b); else if (e.target.classList.contains('veil')) this.sheet(''); };
    root.addEventListener('click', this.click);
    root.onchange = async e => { const u = e.target.dataset.seat; if (!u) return; await this.seat(u, e.target.value); this.banner('조를 바꿨어요'); };
    this.key = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !this.alive || $('.phone')) return; if (e.key === 'Escape') this.sheet(''); else if (e.target.tagName !== 'BUTTON' && e.key === ' ') { e.preventDefault(); this.act('run'); } else if (e.key === 'ArrowRight') this.act('next'); else if (e.key === 'ArrowLeft') this.act('prev'); };
    addEventListener('keydown', this.key);
    this.off.push(net.on(this.R, d => { if (!d || !d.meta) return; const first = !this.D; this.D = d; if (first) { this.S = stagesFor(d.meta); this.lastI = d.st.i; this.help = store.get('help', true); } this.watch(); this.render(); }));
    // 칠판이 열려 있는 동안에만 학생들이 기록을 볼 수 있어요 (rules.json의 meta/live)
    this.beat = () => net.set(this.R + '/meta/live', net.now()); if (!net.local) { this.beat(); this.hb = setInterval(this.beat, 600000); }
    this.iv = setInterval(() => this.tick(), 200);
    const loop = () => { if (!this.alive) return; const t = performance.now() - this.t0; if (!this.fr || t - this.fr > 90) { this.fr = t; if (this.D) this.draw(t); } requestAnimationFrame(loop); }; loop();
  }
  close() { this.alive = false; clearInterval(this.iv); clearInterval(this.hb); clearTimeout(this.vt); this.off.forEach(f => f()); removeEventListener('keydown', this.key); this.root.removeEventListener('click', this.click); this.root.innerHTML = ''; }
  get st() { return this.S[this.D.st.i]; }
  get grp() { return isGroup(this.D.meta); }
  get c() { return this.grp ? groupCase(this.D.meta, this.st.g) : this.c0 || (this.c0 = caseOf(this.D.meta)); }
  get P() { return this.st.g == null ? '' : 'g' + this.st.g; }
  get byJury() { return this.D.meta.judge === 'jury'; }
  left() { const s = this.D.st; return s.dur ? Math.min(s.dur, s.run ? s.end - this.net.now() : s.left) : 0; }
  mem(side) { return ents(this.D.members).filter(([, m]) => m.role === side).sort((a, b) => a[1].t - b[1].t); }
  owner(slot) { const u = this.D.slots && this.D.slots[slot]; return u && this.D.members && this.D.members[u] ? this.D.members[u].name : ''; }
  draw(t) {
    const s = this.st, C = this.cv; let talk = this.say;
    if (!talk) talk = s.k === 'intro' ? (this.c.story[this.line] || [])[0] : s.side || (s.k === 'verdict' || s.k === 'judge' || s.k === 'best' ? 'judge' : null);
    const mark = !!talk;
    SP.scene(C, { t, talk, angry: s.k === 'sp' || s.k === 'cx' ? s.side : null, bot: this.c.bot, gavel: this.gavel, mark, jurors: this.D.members ? this.mem('jury').length : 9 });
  }
  tick() {
    if (!this.D) return; if (this.D.obj) this.why(this.D.obj); const s = this.st, l = this.left(), e = $('#hT', this.root); if (!e) return;
    e.textContent = s.m ? mmss(l) : ''; e.classList.toggle('hot', !!s.m && l <= 30000 && s.m >= 1);
    if (s.m && this.D.st.run) {
      if (s.m >= 1 && l <= 30000 && l > 28000 && this.warned !== s.id + 30) { this.warned = s.id + 30; this.banner('30초 남았어요', 'warn'); Snd.warn(); }
      if (l <= 5000 && l > 0) { const k = Math.ceil(l / 1000); if (this.cd !== k) { this.cd = k; Snd.tick(); } }
      if (l <= 0) { this.net.update(this.R + '/st', { run: false, left: 0, end: null }); this.gavel = performance.now() - this.t0; Snd.gavel(); this.banner(s.k === 'sp' || s.k === 'cx' ? '시간 종료! 발언을 마무리해 주세요' : '시간 종료!', 'end'); }
    }
  }
  banner(t, c = '') { const b = $('#ban', this.root); b.textContent = t; b.className = 'toast2 on ' + c; clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), 2600); }
  // 조별 재판: 지금 재판하는 조만 변호인, 나머지는 배심원이 되게 맞춰요
  sync() {
    const D = this.D, N = this.net; if (!D.members) return;
    // 같은 번호와 이름으로 다시 들어오면 자리를 이어 줘요
    const by = {}; for (const [u, m] of ents(D.members)) (by[m.name] = by[m.name] || []).push([u, m]);
    for (const L of Object.values(by)) if (L.length > 1) { L.sort((a, b) => a[1].t - b[1].t); const [old, om] = L[0], nu = L[L.length - 1][0], up = {}; for (const [k, v] of ents(D.slots)) if (v === old) up['slots/' + k] = nu; up['members/' + nu + '/role'] = om.role; up['members/' + old] = null;
      if (D.judge && D.judge[old]) { if (!D.judge[nu]) up['judge/' + nu] = D.judge[old]; up['judge/' + old] = null; }
      for (const [q, v] of ents(D.votes)) if (v && v[old]) { if (!v[nu]) up[`votes/${q}/${nu}`] = v[old]; up[`votes/${q}/${old}`] = null; }
      if (isAbs(D, old)) { up['pub/abs/' + nu] = D.pub.abs[old]; up['pub/abs/' + old] = null; }
      N.update(this.R, up); return; }
    if (!this.grp) { if (D.st.i > 0) this.autoJury(); return; } const g = this.st.g, up = {};
    for (const [u, m] of ents(D.members)) { const t = seatOf(D, u), want = t && (g == null || t.g === g) ? t.side : 'jury'; if (m.role !== want) up[`members/${u}/role`] = want; }
    if (Object.keys(up).length) N.update(this.R, up);
  }
  // 반 전체 재판: 조가 없는 배심원을 인원이 적은 조에 넣어요
  async autoJury() {
    const D = this.D, none = this.mem('jury').filter(([u]) => juryOf(D, u) == null); if (!none.length) return;
    const size = Array.from({ length: juryGroups(D) }, (_, g) => juryIn(D, g).length), up = {}, busy = k => up['slots/' + k] || (D.slots && D.slots[k] && D.members[D.slots[k]]);
    for (const [u] of none) { const g = size.indexOf(Math.min(...size)); size[g]++; for (const [k, v] of ents(D.slots)) if (v === u && k.startsWith('seat_')) up['slots/' + k] = null; let i = 0; while (busy(seatKey(g, 'jury', i))) i++; up['slots/' + seatKey(g, 'jury', i)] = u; }
    await this.net.update(this.R, up);
  }
  // 배심원 이유를 이름 없이 모두가 볼 수 있는 곳에 올려요
  pubWhy(P) { const L = whysOf(this.D, P).map(x => x.x).slice(0, 40); return this.net.set(this.R + '/pub/why' + P, L.length ? L : null); }
  get decided() { const g = this.st.g; return ['verdict', 'best'].includes(this.st.k) || (g != null && !!(this.D.pub && this.D.pub['resultg' + g])); }
  // 결석: 자기 조 차례면 자리를 비우고 같은 팀이 발언을 이어받아요. 아직 차례 전이면 표시만 해 둬요
  async absent(u) {
    const D = this.D, t = this.grp ? seatOf(D, u) : null; await this.net.set(`${this.R}/pub/abs/${u}`, t ? t.g : -1);
    // 사건 개요까지는 잘못 눌러도 되돌릴 수 있게 표시만 하고, 그다음 순서로 갈 때 자리를 비워요
    if (['lobby', 'intro'].includes(this.st.k) || this.decided) return;
    if (!this.grp || (t && t.g === this.st.g)) { await this.clearAbs(this.grp ? t.g : null); await this.fill(1); }
  }
  async clearAbs(g) { const up = {}, D = this.D; for (const u of g == null ? Object.keys(D.members || {}) : [...seated(D, g, 'pro'), ...seated(D, g, 'con')]) if (isAbs(D, u)) for (const [k, v] of ents(D.slots)) if (v === u && (g != null || !k.startsWith('seat_'))) up['slots/' + k] = null; if (Object.keys(up).length) await this.net.update(this.R, up); }
  // 돌아온 학생: 자리가 남아 있으면 그대로, 없으면 아직 재판하지 않은 조 가운데 인원이 가장 적은 조로
  async present(u) {
    const D = this.D, was = D.pub && D.pub.abs ? D.pub.abs[u] : null; await this.net.set(`${this.R}/pub/abs/${u}`, null); if (!this.grp) { await this.fill(1); return; } if (seatOf(D, u)) return;
    const n = (g, x) => seated(D, g, x).filter(v => !isAbs(D, v)).length, size = g => n(g, 'pro') + n(g, 'con'), L = nextGroups(D, this.st);
    if (!L.length) { this.banner('남은 조가 없어서 결시로 기록해요'); return; }
    const g = L.reduce((a, b) => size(b) < size(a) ? b : a); await this.seat(u, `${g}_${n(g, 'con') < n(g, 'pro') ? 'con' : 'pro'}`); if (was != null && was >= 0) await this.net.set(`${this.R}/pub/mv/${u}`, was);
    await this.fill(1); this.banner(`${D.members[u].name}, ${g + 1}조로 들어가요`);
  }
  att() {
    const D = this.D, st = this.st, one = u => { const a = attend(D, st, u), sit = !this.grp || seatOf(D, u); return `<button type="button" data-a="attend" data-u="${esc(u)}" class="${a ? 'away' : ''}" ${a === '결시' && !(sit || isAbs(D, u)) ? 'disabled' : ''}><b>${esc(D.members[u].name)}</b><span>${a || '출석'}</span></button>`; };
    const all = ents(D.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true })).map(x => x[0]), sec = (t, L) => L.length ? `<h3>${t}</h3><div class="att">${L.map(one).join('')}</div>` : '';
    const body = this.grp ? sec('조가 없는 학생 <small>온 학생을 누르면 조에 들어가요</small>', all.filter(u => !seatOf(D, u))) + Array.from({ length: D.meta.gn }, (_, g) => sec(`${g + 1}조 ${g < (st.k === 'refl' ? 99 : st.g == null ? 0 : st.g) || (g === st.g && this.decided) ? '<small>재판 끝</small>' : g === st.g ? '<small>지금 차례</small>' : ''}`, all.filter(u => { const t = seatOf(D, u); return t && t.g === g; }))).join('') : sec('우리 반', all);
    this.sheet(`<h2>출석 확인</h2><p class="sub">${this.grp ? '결석한 학생을 누르세요. 우리 조 차례에 빠지면 같은 팀이 발언을 이어받아요. 다음에 왔을 때 다시 누르면 남은 조 중 인원이 가장 적은 조로 들어가고, 남은 조가 없으면 결시예요.' : '결석한 학생을 누르면 맡은 발언을 같은 팀이 이어받아요. 다시 누르면 출석이에요.'}</p>${body || '<p class="none">아직 들어온 학생이 없어요.</p>'}`, 1);
  }
  async showBest() {
    const D = this.D, P = this.P, o = { t: Date.now() }; for (const x of ['pro', 'con']) { const w = bestOf(D, x, P).win; if (w.length) { o[x] = w.map(u => D.members[u].name); o[x + 'u'] = w; } }
    await this.net.set(this.R + '/pub/best' + P, o); this.gavel = performance.now() - this.t0; Snd.gavel3(); setTimeout(() => Snd.win(), 1350);
  }
  // 전체 채팅을 모아서 모두가 볼 수 있는 곳에 올려요. 지운 말은 여기서도 사라져요
  relay() {
    const D = this.D, on = chatMode(D.meta) === 'both' && TALK.includes(this.st.k), L = [];
    if (on) for (const [r, M] of ents(D.chat)) for (const [k, x] of ents(M)) if (x && x.all && (x.p || '') === this.P && D.members && D.members[x.uid]) L.push({ k, r, t: x.t || 0, n: D.members[x.uid].name, x: String(x.text || '').slice(0, 100), g: juryOf(D, x.uid) });
    L.sort((a, b) => a.t - b.t); const M = L.slice(-30), sig = M.map(x => x.k).join(), cur = vals(D.pub && D.pub.chat).map(x => x.k).join();
    if (sig !== cur && sig !== this.sentChat) { this.sentChat = sig; this.net.set(this.R + '/pub/chat', M.length ? M : null).then(() => { this.sentChat = null; }); }
  }
  chats() {
    const D = this.D, m = chatMode(D.meta), C = {}; for (const [r, M] of ents(D.chat)) for (const [k, x] of ents(M)) { const t = x.why ? `배심원 한 줄 이유${x.p ? ` (${+x.p.slice(1) + 1}조 재판)` : ''}` : x.all ? '전체 채팅' : r === 'jury' ? `배심원 ${(x.g || 0) + 1}조` : `${x.g == null ? '' : x.g + 1 + '조 '}${SIDE[r]} 작전 쪽지`; (C[t] = C[t] || []).push([r, k, x]); }
    this.sheet(`<h2>채팅 관리</h2><div class="fm2 n3">${CHATS.map(([v, t, d]) => `<button type="button" class="${m === v ? 'on' : ''}" data-a="chmode" data-v="${v}"><b>${t}</b><span>${d}</span></button>`).join('')}</div><p class="sub">조별 채팅도 여기에 모두 나와요. 칠판에 비치고 있으면 학생들도 보게 돼요.</p><div class="row end">${btn('chats', '새로고침')}</div>${ents(C).sort((a, b) => a[0].localeCompare(b[0], 'ko')).map(([t, L]) => `<h3>${esc(t)}</h3><ul class="ppl">${L.sort((a, b) => b[2].t - a[2].t).map(([r, k, x]) => `<li><span><b>${esc(x.name)}</b> ${esc(x.text)}</span><button type="button" data-a="chdel" data-r="${esc(r)}" data-k="${esc(k)}" data-m="1">지우기</button></li>`).join('')}</ul>`).join('') || '<p class="none">아직 채팅이 없어요.</p>'}`, 1);
  }
  // 학생이 보낸 이의·증거에 반응해요
  watch() {
    this.sync(); this.relay(); const D = this.D, o = D.obj; if (o && this.seen.obj === o.id) this.why(o);
    if (o && o.id !== this.seen.obj) { this.seen.obj = o.id; if (D.st.run) this.net.update(this.R + '/st', { run: false, left: this.left(), end: null, held: true }); this.cutin(o); }
    if (!o && $('#cut', this.root).firstChild) $('#cut', this.root).innerHTML = '';
    const q = D.cue; if (q && q.id !== this.seen.cue) { const first = this.seen.cue === undefined && !this.ready; this.seen.cue = q.id; if (!first) this.showEv(q); } if (!q) this.seen.cue = this.seen.cue || 0;
    const talk = ents(D.log).filter(([, l]) => ['q', 'a', 'n', 'jq'].includes(l.k)), last = talk[talk.length - 1];
    if (this.ready && last && last[0] !== this.seen.log) Snd.babble(last[1].side || 'jury', Math.min(12, Math.max(4, Math.round((last[1].text || '').length / 2.5)))); this.seen.log = last ? last[0] : 0;
    this.ready = 1;
    if (D.st.i !== this.lastI) { this.lastI = D.st.i; }
  }
  cutin(o) {
    Snd.objection(o.side); this.objT = Date.now() + 20000; this.objDone = 0;
    $('#cut', this.root).innerHTML = `<div class="cut ${o.side}" role="dialog" aria-label="이의 제기"><div class="rays"></div><div class="who">${img(o.side, { angry: 1, open: 1, point: 1 }, null, 1)}</div><div class="shout">이의 있음!</div><div class="why" id="why"></div></div>`;
    const i = $('#cut img', this.root); i.removeAttribute('width'); i.removeAttribute('height'); this.why(o);
  }
  // 이의 내용과 판정 버튼. 배심원 판정이면 투표를 모아서 보여 줘요
  why(o) {
    const el = $('#why', this.root); if (!el) return; const jury = this.byJury && this.mem('jury').filter(x => !isAbs(this.D, x[0])).length, t = tally(this.D, 'o' + o.id), n = t.a + t.b;
    const head = `<p><b>${esc(SIDE[o.side])} 측${o.name ? ' ' + esc(o.name) : ''}</b>${o.type ? `<span class="tag">${esc(o.type)}</span>` : ''}</p><p class="tx">${o.text ? esc(o.text) : '이유를 말로 설명해 주세요.'}</p>`;
    const two = `<div class="row">${btn('rule', '이의 인정 +10', 'yes', 'data-ok="1"')}${btn('rule', '이의 기각', 'no', 'data-ok=""')}</div>`;
    if (!jury) { patch(el, head + (this.byJury ? '<p class="jv">배심원은 손을 들어 주세요. 더 많은 쪽을 눌러요.</p>' : '') + two); return; }
    if (n >= jury || Date.now() > this.objT) this.objDone = 1;
    const ok = t.a > t.b, sec = Math.max(0, Math.ceil((this.objT - Date.now()) / 1000));
    patch(el, head + (this.objDone ? `<p class="jv big">배심원 판정: 인정 ${t.a} : 기각 ${t.b}</p><div class="row">${btn('rule', ok ? '이의를 인정합니다 +10' : '이의를 기각합니다', ok ? 'yes' : 'no', `data-ok="${ok ? 1 : ''}"`)}</div>` : `<p class="jv">배심원 투표 중 ${n}/${jury}명, ${sec}초</p><div class="row">${btn('ruleend', '투표 마치기')}</div>`));
  }
  async add(side, n) { const s = Object.assign({ pro: 0, con: 0 }, this.D.score); s[side] = Math.max(0, s[side] + n); await this.net.set(this.R + '/score', s); }
  log(o) { return this.net.push(this.R + '/log', Object.assign({ st: this.st.id, t: this.net.now(), uid: this.net.uid }, o)); }
  showEv(q) {
    const e = this.c.ev[q.i]; if (!e) return; this.evi = q; Snd.evidence();
    $('#evi', this.root).innerHTML = `<div class="evs ${q.side || ''}"><p class="cap">증거 제시!${q.side ? ` ${SIDE[q.side]} 측${q.name ? ' ' + esc(q.name) : ''}` : ''}</p><span class="tag ${e.k === '사례' ? 'real' : ''}">${e.k === '사례' ? '실제 사례' : '생각 카드'}</span><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p><small>출처: ${esc(e.s)}</small>${btn('evx', '닫기')}</div>`;
    if (q.side) { const dup = vals(this.D.log).some(l => l.k === 'ev' && l.side === q.side && l.i === q.i); this.log({ k: 'ev', side: q.side, uid: q.uid || this.net.uid, name: q.name || '', i: q.i, text: e.t, ok: !dup }); if (!dup) this.add(q.side, 5); }
  }
  async go(i) {
    if (i < 0 || i >= this.S.length || this.busy) return; this.busy = 1; const D0 = this.D;
    const s = this.S[i], back = i < this.D.st.i, now = this.net.now(), dur = s.m ? s.m * 60000 : 0; this.line = 0; this.rev = 0; this.warned = 0; this.typed = ''; this.vs = 0; this.revealing = 0; clearTimeout(this.vt); $('#evi', this.root).innerHTML = '';
    if (s.k === 'sp') { const b = this.D.briefs && this.D.briefs[s.side] && this.D.briefs[s.side][s.id]; await this.net.set(this.R + '/shown/' + s.id, Object.assign({}, b, { name: this.owner(s.id) })); }
    if (s.k === 'verdict') this.revealing = 1; if (s.k === 'verdict') await this.pubWhy(s.g == null ? '' : 'g' + s.g); const RP = s.g == null ? '' : 'g' + s.g; if (s.k === 'verdict' && !(back && this.D.pub && this.D.pub['result' + RP])) await this.net.set(this.R + '/pub/result' + RP, verdictOf(this.D, s.g == null ? this.c : groupCase(this.D.meta, s.g), RP));
    if (this.grp && s.g !== this.st.g) { const up = { score: { pro: 0, con: 0 }, cnt: { pro: 0, con: 0 } }; if (this.st.g != null) up['pub/sc/' + this.st.g] = { s: this.D.score, n: this.D.cnt }; const kept = s.g != null && this.D.pub && this.D.pub.sc && this.D.pub.sc[s.g]; if (kept) { up.score = kept.s; up.cnt = kept.n; } await this.net.update(this.R, up); if (s.g != null) await this.fill(1); } else if (s.all) await this.fill(1);
    if (D0.members && !['lobby', 'intro', 'refl'].includes(s.k) && (!this.grp || s.g != null) && !(D0.pub && D0.pub['result' + RP]) && Object.keys((D0.pub && D0.pub.abs) || {}).length) { await this.clearAbs(this.grp ? s.g : null); await this.fill(1); }
    await this.net.update(this.R, { obj: null, cue: null, st: { i, dur, run: !!dur, end: dur ? now + dur + 1500 : null, left: dur } });
    this.busy = 0; scrollTo(0, 0);
    if (s.k === 'verdict') this.reveal(); else if (s.k === 'intro' || s.k === 'judge') { this.gavel = performance.now() - this.t0; Snd.gavel(); } else Snd.step();
    if (s.k === 'sp') setTimeout(() => this.alive && this.st.id === s.id && Snd.babble(s.side, 9), 450);
    if (s.g != null && s.k === 'intro') this.banner(`${s.g + 1}조 재판을 시작합니다`); else if (s.k !== 'intro' && s.k !== 'lobby') this.banner(s.t);
    if (['sp', 'cx', 'free', 'jq'].includes(s.k)) Snd.ready();
    if (this.opt.demo) this.opt.demo.stage(s, this);
  }
  reveal() {
    this.vs = 0; this.revealing = 1; const n = this.c.issues.length; Snd.drum();
    const step = () => { if (!this.alive || this.st.k !== 'verdict') return; this.vs++; this.render(); if (this.vs <= n) { Snd.ok(); this.vt = setTimeout(() => { if (this.vs === n) Snd.drum(); step(); }, this.vs === n ? 1700 : 1300); } else { this.revealing = 0; this.gavel = performance.now() - this.t0; Snd.gavel3(); setTimeout(() => Snd.win(), 1350); } };
    this.vt = setTimeout(step, 1500); this.render();
  }
  async act(a, d = {}) {
    const N = this.net, R = this.R, D = this.D; if (!D) return;
    switch (a) {
      case 'next': if (D.obj) return; if (this.st.k === 'intro' && this.line < this.c.story.length - 1) { if (this.typing) { this.skip = 1; return; } this.line++; this.render(); return; } if (this.st.k === 'best' && D.members && !(D.pub && D.pub['best' + this.P])) { this.showBest(); return; } if (this.D.st.i < this.S.length - 1) this.go(D.st.i + 1); break;
      case 'prev': if (D.obj) return; if (this.st.k === 'intro' && this.line > 0) { this.line--; this.render(); return; } this.go(D.st.i - 1); break;
      case 'jump': this.sheet(''); this.go(+d.i); break;
      case 'run': if (!this.st.m || D.obj) return; if (D.st.run) N.update(R + '/st', { run: false, left: this.left(), end: null }); else { const l = D.st.left > 0 ? D.st.left : 30000; N.update(R + '/st', { run: true, end: N.now() + l, dur: Math.max(l, D.st.dur) }); } break;
      case 'more': if (!this.st.m) return; { const l = Math.max(0, this.left()) + 30000; this.warned = 0; N.update(R + '/st', D.st.run ? { end: N.now() + l, dur: Math.max(D.st.dur, l) } : { left: l, dur: Math.max(D.st.dur, l) }); } break;
      case 'obj': if (D.obj) return; N.set(R + '/obj', { id: 'T' + Date.now(), uid: N.uid, name: '', side: d.s, type: '', text: '', t: N.now() }); break;
      case 'rule': { const o = D.obj; if (!o) return; const ok = !!d.ok; await this.log({ k: 'obj', side: o.side, uid: o.uid, name: o.name, type: o.type, text: o.text, ok }); if (ok) await this.add(o.side, 10); const c = Object.assign({ pro: 0, con: 0 }, D.cnt); c[o.side]++; await N.set(R + '/cnt', c); const held = D.st.held; await N.update(R, { obj: null }); if (held) await N.update(R + '/st', { run: true, end: N.now() + D.st.left, held: null }); this.gavel = performance.now() - this.t0; Snd.gavel(); setTimeout(() => ok ? Snd.ok() : Snd.no(), 620); this.banner(ok ? `이의를 인정합니다. ${SIDE[o.side]} 측 +10` : '이의를 기각합니다.', ok ? o.side : ''); break; }
      case 'star': this.add(d.s, 5); Snd.ok(); this.log({ k: 'star', side: d.s, text: '재판장 칭찬', name: '' }); this.banner(`훌륭한 변론입니다. ${SIDE[d.s]} 측 +5`, d.s); break;
      case 'ruleend': this.objDone = 1; this.why(D.obj); break;
      case 'help': this.help = !this.help; store.set('help', this.help); this.sheet(''); this.render(); break;
      case 'jmode': await N.set(R + '/meta/judge', this.byJury ? 'teacher' : 'jury'); setTimeout(() => this.menu(), 60); break;
      case 'how': this.sheet(`<h2>선생님용 하는 방법</h2>${teachHow}<h2>학생용 하는 방법</h2>${['pro', 'jury'].map(x => `<h3>${x === 'pro' ? '변호인단 (찬성, 반대)' : '배심원'}</h3>${howCards(x)}`).join('')}`, 1); break;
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
      case 'att': this.att(); break;
      case 'attend': if (isAbs(D, d.u) || (this.grp && !seatOf(D, d.u))) await this.present(d.u); else await this.absent(d.u); setTimeout(() => $('.att', this.root) && this.att(), 80); break;
      case 'chats': this.chats(); break;
      case 'chmode': await N.set(R + '/meta/chat', d.v); setTimeout(() => this.chats(), 60); break;
      case 'chdel': { const x = D.chat && D.chat[d.r] && D.chat[d.r][d.k]; await N.set(`${R}/chat/${d.r}/${d.k}`, null); if (x && x.why && D.pub && D.pub['why' + (x.p || '')]) setTimeout(() => this.pubWhy(x.p || ''), 60); } if (d.m) setTimeout(() => this.chats(), 60); break;
      case 'role': { const [u, r] = [d.u, d.r]; for (const [s, v] of ents(D.slots)) if (v === u) N.set(`${R}/slots/${s}`, null); await N.set(`${R}/members/${u}/role`, r); setTimeout(() => this.people(), 60); break; }
      case 'kick': for (const [s, v] of ents(D.slots)) if (v === d.u) N.set(`${R}/slots/${s}`, null); await N.set(`${R}/members/${d.u}`, null); setTimeout(() => this.people(), 60); break;
      case 'sample': this.sheet(`<h2>예시 변론</h2><p class="sub">토론이 막힐 때 한 가지만 골라 보여 주세요.</p><div class="two">${['pro', 'con'].map(s => `<div class="smp ${s}"><h3>${SIDE[s]} 측</h3>${this.c[s].map(x => `<p><b>${esc(x.c)}</b><br>${esc(x.r)}</p>`).join('') || '<p>직접 만든 사건에는 예시가 없어요.</p>'}</div>`).join('')}</div>`, 1); break;
      case 'steps': this.sheet(`<h2>재판 순서</h2><p class="sub">누르면 그 순서로 바로 가요.</p><ol class="steps">${this.S.map((s, i) => `<li><button type="button" data-a="jump" data-i="${i}" class="${i === D.st.i ? 'on' : i < D.st.i ? 'past' : ''}"><span>${esc(s.t)}</span><small>${s.m ? (s.m >= 1 ? Math.floor(s.m) + '분' : '') + (s.m % 1 ? ' ' + Math.round((s.m % 1) * 60) + '초' : '') : ''}</small></button></li>`).join('')}</ol>`, 1); break;
      case 'snd': Snd.toggle(); this.menu(); break;
      case 'sndt': if (!Snd.on) Snd.toggle(); Snd.gavel3(); setTimeout(() => Snd.objection('pro'), 1700); setTimeout(() => Snd.objection('con'), 4700); this.menu(); break;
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
    const m = [['how', '하는 방법'], ['help', '진행 도우미 ' + (this.help ? '끄기' : '켜기')], ['jmode', '이의 판정: ' + (this.byJury ? '배심원' : '선생님')], ['steps', '재판 순서'], ['rules', '규칙 보기'], ['att', '출석 확인'], ['people', '참가자'], ['chats', '채팅 관리'], ['sample', '예시 변론'], ['snd', '효과음 ' + (Snd.on ? '끄기' : '켜기')], ['sndt', '소리 들어 보기'], ['bgm', '배경음 ' + (Snd.music ? '끄기' : '켜기')], ['full', '전체 화면'], ['paper', '판결문'], ['csv', '학생 기록'], ['quit', '재판 끝내기']];
    const demo = this.opt.demo ? `<h3>학생 화면 미리 보기</h3><div class="grid3">${this.opt.demo.views(this).map(([u, t]) => btn('view', t, 'y', `data-u="${u}"`)).join('')}</div>` : '';
    this.sheet(`<h2>메뉴</h2><div class="grid3">${m.map(([a, t]) => btn(a, t, a === 'quit' ? 'no' : '')).join('')}</div>${demo}`);
  }
  people() {
    const all = ents(this.D.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true }));
    this.sheet(`<h2>참가자 ${all.length}명</h2><p class="sub">${this.grp ? '조를 고르면 바로 바뀌어요.' : '역할을 누르면 바로 바뀌어요. 맡은 발언 칸은 비워져요.'}</p><ul class="ppl">${all.map(([u, m]) => `<li><b>${esc(m.name)}</b><span>${this.grp ? `<select data-seat="${esc(u)}" aria-label="${esc(m.name)} 조"><option value="">조 없음</option>${Array.from({ length: this.D.meta.gn }, (_, g) => ['pro', 'con'].map(x => { const t = seatOf(this.D, u); return `<option value="${g}_${x}" ${t && t.g === g && t.side === x ? 'selected' : ''}>${g + 1}조 ${SIDE[x]}</option>`; }).join('')).join('')}</select>` : (m.role === 'jury' ? `<select data-seat="${esc(u)}" aria-label="${esc(m.name)} 배심원 조"><option value="">조 없음</option>${Array.from({ length: juryGroups(this.D) }, (_, g) => `<option value="${g}_jury" ${juryOf(this.D, u) === g ? 'selected' : ''}>${g + 1}조</option>`).join('')}</select>` : '') + Object.keys(SIDE).map(r => `<button type="button" data-a="role" data-u="${esc(u)}" data-r="${r}" class="${r} ${m.role === r ? 'on' : ''}">${SIDE[r]}</button>`).join('')}<button type="button" data-a="kick" data-u="${esc(u)}">내보내기</button></span></li>`).join('') || '<li>아직 들어온 학생이 없어요.</li>'}</ul>`, 1);
  }
  // 학생 한 명을 조에 앉혀요 (v: '조_편', 빈 값이면 조에서 빼기)
  async seat(u, v) {
    const up = {}, D = this.D; for (const [k, x] of ents(D.slots)) if (x === u) up['slots/' + k] = null;
    if (v) { const [g, side] = v.split('_'); let i = 0; while (D.slots && D.slots[seatKey(g, side, i)] && D.members[D.slots[seatKey(g, side, i)]]) i++; up['slots/' + seatKey(g, side, i)] = u; }
    await this.net.update(this.R, up);
  }
  // 조 자동 편성: 이미 고른 자리는 두고, 나머지를 앞 조부터 고르게 채워요
  async autoSeat() {
    const D = this.D, { gn, gs } = D.meta, half = gs / 2, left = Object.keys(D.members || {}).filter(u => !seatOf(D, u)); for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[left[i], left[j]] = [left[j], left[i]]; }
    const up = {}, used = k => D.slots && D.slots[k] && D.members[D.slots[k]];
    for (let i = 0; i < 20 && left.length; i++) for (let g = 0; g < gn && left.length; g++) for (const side of ['pro', 'con']) { const k = seatKey(g, side, i); if (left.length && !used(k)) up['slots/' + k] = left.pop(); }
    await this.net.update(this.R, up); this.banner('조를 나눴어요');
  }
  async auto() {
    if (this.grp) return this.autoSeat();
    const ids = Object.keys(this.D.members || {}); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[ids[i], ids[j]] = [ids[j], ids[i]]; }
    const n = ids.length, team = teamOf(n), up = {};
    ids.forEach((u, i) => { up[`members/${u}/role`] = i < team ? 'pro' : i < team * 2 ? 'con' : i === team * 2 && this.D.meta.fmt !== 'easy' ? 'clerk' : 'jury'; }); if (n === team * 2 + 1) up[`members/${ids[n - 1]}/role`] = 'jury';
    for (const [p, v] of ents(up)) await this.net.set(this.R + '/' + p, v); await this.net.set(this.R + '/slots', null); this.banner('역할을 나눴어요'); this.fill();
  }
  async fill(quiet) {
    await new Promise(r => setTimeout(r, 80));
    for (const g of this.grp ? Array.from({ length: this.D.meta.gn }, (_, i) => i) : [null]) for (const side of ['pro', 'con']) { const ms = (g == null ? this.mem(side).map(x => x[0]) : seated(this.D, g, side)).filter(u => !isAbs(this.D, u)); if (!ms.length) continue; const cnt = {}; ents(this.D.slots).forEach(([k, u]) => { if (!k.startsWith('seat_')) cnt[u] = (cnt[u] || 0) + 1; });
      for (const s of slotsOf(this.S, side, g)) if (!(this.D.slots && this.D.slots[s.id] && this.D.members[this.D.slots[s.id]])) { ms.sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0)); cnt[ms[0]] = (cnt[ms[0]] || 0) + 1; await this.net.set(`${this.R}/slots/${s.id}`, ms[0]); } }
    if (!quiet) Snd.ok();
  }
  /* ---------- 그리기 ---------- */
  render() {
    if (!this.D || !this.alive) return; const D = this.D, s = this.st, r = this.root, sc = Object.assign({ pro: 0, con: 0 }, D.score), max = D.meta.obj, cn = Object.assign({ pro: 0, con: 0 }, D.cnt);
    $('.board', r).dataset.k = s.k;
    for (const [side, id] of [['pro', '#hP'], ['con', '#hC']]) patch($(id, r), `${img(side, {}, null, 1, side === 'con')}<div><b>${SIDE[side]} 측</b><strong>${sc[side]}<small>점</small></strong></div><div class="tk" title="남은 이의"><span>이의</span>${Array.from({ length: max }, (_, i) => `<i class="${i < max - cn[side] ? 'on' : ''}"></i>`).join('')}</div>${['sp', 'cx', 'free', 'jq'].includes(s.k) ? btn('star', '칭찬 +5', '', `data-s="${side}"`) : ''}`);
    patch($('#hS', r), (s.g == null ? '' : `${s.g + 1}조 `) + esc(s.t));
    { const [say, press] = helpLine(s, D, this.grp); patch($('#help', r), this.help ? `<div class="helpb">${img('judge', {}, null, 1)}<p><em>이렇게 말해요</em>${esc(say)}</p><p><em>이걸 눌러요</em>${esc(press)}</p>${btn('help', '도우미 끄기')}</div>` : ''); }
    const tot = sc.pro + sc.con, p = tot ? Math.round(sc.pro / tot * 100) : 50; patch($('#hG', r), `<i style="width:${p}%"></i>`);
    const deb = ['sp', 'cx', 'free', 'jq'].includes(s.k);
    patch($('#bar', r), btn('prev', '이전', '', D.st.i ? '' : 'disabled') + (s.m ? btn('run', D.st.run ? '멈춤' : '시작') + btn('more', '+30초') : '') + (deb ? btn('obj', '찬성 이의', 'pro', 'data-s="pro"') + btn('obj', '반대 이의', 'con', 'data-s="con"') + btn('evs', '증거품') : '') + (D.members && s.k === 'intro' ? btn('att', '출석') : '') + btn('menu', '메뉴') + (D.st.i < this.S.length - 1 ? btn('next', s.k === 'lobby' ? (this.grp ? '준비 시작' : '재판 시작') : s.k === 'best' && D.members && !(D.pub && D.pub['best' + this.P]) ? '결과 공개' : this.grp && this.S[D.st.i + 1].g != null && this.S[D.st.i + 1].g !== s.g ? `${this.S[D.st.i + 1].g + 1}조 재판 시작` : '다음', 'y') : btn('paper', '판결문 저장', 'y')));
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
    if (this.grp && (s.k === 'lobby' || s.all)) {
      const lob = s.k === 'lobby', m = D.meta, url = location.host + location.pathname.replace(/index\.html$/, ''), none = this.mem('jury').filter(([u]) => !seatOf(D, u));
      const nm = (g, side) => seated(D, g, side).map(u => { const sl = slotsOf(this.S, side, g).filter(x => D.slots[x.id] === u), ok = sl.length && sl.every(x => { const b = D.briefs && D.briefs[side] && D.briefs[side][x.id]; return b && b.c; }); return `<span class="${ok ? 'rdy' : ''}">${esc(D.members[u].name)}</span>`; }).join('') || '<i>비어 있음</i>';
      h = `<div class="card lob grp">${lob ? (this.net.local && !this.opt.demo ? '<div class="motion"><h2>조를 정하고 시작해 주세요</h2></div>' : `<div class="join">${this.opt.demo ? '<p>체험 재판이라 가상의 학생들이 함께해요. 이름은 모두 예시예요.</p>' : `<div class="qr" id="qr"></div><p>주소 <b>${esc(url)}</b></p><p>입장 번호 <strong>${esc(this.code)}</strong></p>`}</div>`) : '<div class="motion"><h2>우리 조 사건을 읽고 변론을 준비해요</h2></div>'}
<div class="gs">${Array.from({ length: m.gn }, (_, g) => { const c = groupCase(m, g); return `<div class="g1"><h3>${g + 1}조 <small>${esc(c.tag)}</small></h3><p class="gm">${esc(c.motion)}</p><div class="gp"><b>찬성</b>${nm(g, 'pro')}</div><div class="gp con"><b>반대</b>${nm(g, 'con')}</div></div>`; }).join('')}</div>
<p class="wait">${lob ? `모두 ${Object.keys(D.members || {}).length}명${none.length ? `, 아직 조가 없는 학생 ${none.length}명: ${none.map(x => esc(x[1].name)).join(', ')}` : ''}` : '초록색은 준비가 끝난 학생이에요'}</p>${D.members || lob ? `<div class="row">${btn('auto', '조 자동 편성')}${btn('att', '출석 확인')}${btn('people', '참가자 고치기')}${btn('how', '하는 방법')}${btn('rules', '규칙 보기')}</div>` : ''}</div>`;
      if (patch(el, h) && $('#qr', el) && window.qrcode) { const q = qrcode(0, 'M'); q.addData(location.href.split('#')[0].split('?')[0] + '#r' + this.code); q.make(); $('#qr', el).innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } return;
    }
    if (s.k === 'lobby') {
      const url = location.host + location.pathname.replace(/index\.html$/, '');
      const col = side => `<div class="col ${side}"><h3>${SIDE[side]} 변호인단 <small>${this.mem(side).length}명</small></h3><ul>${slotsOf(this.S, side).map(x => `<li><span>${esc(x.short)}</span><b>${esc(this.owner(x.id)) || '<i>비어 있음</i>'}</b></li>`).join('')}</ul><p>${this.mem(side).map(x => esc(x[1].name)).join(', ')}</p></div>`;
      const others = `<div class="col etc"><h3>배심원 <small>${this.mem('jury').length}명</small></h3>${this.mem('jury').length ? [...Array.from({ length: juryGroups(D) }, (_, g) => [`${g + 1}조`, juryIn(D, g)]), ['조 고르는 중', this.mem('jury').map(x => x[0]).filter(u => juryOf(D, u) == null)]].filter(x => x[1].length).map(([t, L]) => `<p><b>${t}</b> ${L.map(u => esc(D.members[u].name)).join(', ')}</p>`).join('') : '<p>아직 없어요</p>'}${D.meta.fmt === 'easy' ? '' : `<h3>속기사 <small>${this.mem('clerk').length}명</small></h3><p>${this.mem('clerk').map(x => esc(x[1].name)).join(', ') || '아직 없어요'}</p>`}</div>`;
      h = `<div class="card lob"><div class="motion"><small>${esc(c.title)}</small><h2>${esc(c.motion)}</h2></div>${this.net.local && !this.opt.demo ? `<div class="soloh"><p>찬성 변호인단, 반대 변호인단, 배심원을 정하고 시작해 주세요. 이의 제기와 투표는 아래 버튼으로 직접 넣어요.</p>${rulesHTML()}</div>` : `<div class="join">${this.opt.demo ? '<p>체험 재판이라 가상의 학생들이 함께해요. 이름은 모두 예시예요.</p>' : `<div class="qr" id="qr"></div><p>주소 <b>${esc(url)}</b></p><p>입장 번호 <strong>${esc(this.code)}</strong></p>`}</div><div class="cols">${col('pro')}${col('con')}${others}</div><div class="row">${btn('auto', '역할 자동 나누기')}${btn('fill', '빈 발언 칸 채우기')}${btn('people', '참가자 고치기')}${btn('how', '하는 방법')}${btn('rules', '규칙 보기')}</div>`}</div>`;
      if (patch(el, h) && $('#qr', el) && window.qrcode) { const q = qrcode(0, 'M'); q.addData(location.href.split('#')[0].split('?')[0] + '#r' + this.code); q.make(); $('#qr', el).innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } return;
    }
    if (s.k === 'warm') {
      const w = c.warm[s.q], t = tally(D, s.id), show = op[s.id] || !D.st.run;
      h = `<div class="card warm"><h2>${esc(w.q)}</h2>${w.pic ? `<canvas class="road px" width="240" height="72" data-p="${esc(w.pic.join())}"></canvas>` : ''}${this.bars(t, w.a, w.b, show)}<div class="row mid2">${show ? '' : `<p class="wait">${t.a + t.b}명이 골랐어요</p>${btn('open', '결과 공개', 'y', `data-k="${s.id}"`)}`}${this.steppers(s.id, w.a, w.b)}</div></div>`;
    }
    if (s.k === 'vote') { const t = tally(D, s.id); h = `<div class="card warm"><small class="lead">변론을 듣기 전, 지금 내 생각은?</small><h2>${esc(c.motion)}</h2>${this.bars(t, '찬성', '반대', op[s.id])}<div class="row mid2">${op[s.id] ? '' : `<p class="wait">${t.a + t.b}명이 투표했어요</p>${btn('open', '결과 공개', '', `data-k="${s.id}"`)}`}${this.steppers(s.id, '찬성', '반대')}</div></div>`; }
    if (s.k === 'prep' || s.k === 'huddle') {
      const done = (side, x) => { const b = D.briefs && D.briefs[side] && D.briefs[side][x.id]; return b && (b.c || b.q1); };
      h = `<div class="card prep"><h2>${esc(c.motion)}</h2><div class="cols">${['pro', 'con'].map(side => `<div class="col ${side}"><h3>${SIDE[side]} 변호인단</h3><ul>${slotsOf(this.S, side, s.g).map(x => `<li><span>${esc(x.short)}</span><b>${esc(this.owner(x.id)) || '<i>말로 준비</i>'}</b>${done(side, x) ? '<em class="ok">준비됨</em>' : ''}</li>`).join('')}</ul></div>`).join('')}<div class="col etc"><h3>배심원이 판단할 쟁점</h3><ul class="iss">${c.issues.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ul></div></div></div>`;
    }
    if (s.k === 'judge') {
      const n = ents(D.judge).filter(([, v]) => v && c.issues.every((_, i) => v[this.P + 'i' + i])).length, p = tally(D, this.P + 'post');
      h = `<div class="card jud"><small class="lead">배심원은 쟁점마다 더 설득력 있던 쪽을 골라 주세요</small>${c.issues.map((x, i) => { const t = issueTally(D, i, this.P); return `<div class="isr"><div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>${this.steppers(this.P + 'i' + i, '찬성 ' + (solo ? t.a : ''), '반대 ' + (solo ? t.b : ''))}</div>`; }).join('')}<div class="isr last"><div><b>모두의 두 번째 투표</b><span>변론을 듣고 난 지금, 논제에 대한 내 생각은?</span></div>${this.steppers(this.P + 'post', '찬성 ' + (solo ? p.a : ''), '반대 ' + (solo ? p.b : ''))}</div>${solo ? '' : `<p class="wait jg">${Array.from({ length: juryGroups(D) }, (_, g) => [g, juryIn(D, g).filter(u => !isAbs(D, u))]).filter(x => x[1].length).map(([g, L]) => { const k = L.filter(u => D.judge && D.judge[u] && c.issues.every((_, i) => D.judge[u][this.P + 'i' + i])).length; return `<span class="${k === L.length ? 'ok' : ''}">${g + 1}조 ${k}/${L.length}</span>`; }).join('')}</p><p class="wait">배심원 ${n}/${this.mem('jury').filter(x => !isAbs(D, x[0])).length}명 판정 완료, 이유 ${whysOf(D, this.P).length}명, 두 번째 투표 ${p.a + p.b}명 참여</p>`}</div>`;
    }
    if (s.k === 'verdict') {
      const v = D.pub && D.pub['result' + this.P]; if (v) { const k = this.revealing ? this.vs : 9, fin = k > v.iss.length; const tag = w => w === 'tie' ? '동점' : SIDE[w] + ' 우세';
        h = `<div class="card ver"><small class="lead">${esc(c.motion)}</small><div class="vis">${v.iss.map((x, i) => `<div class="vi ${i < k ? x.w : 'hid'}"><b>${esc(x.n)}</b><strong>${i < k ? tag(x.w) : '?'}</strong><span>${i < k ? (x.ga != null ? `조 ${x.ga} : ${x.gb}<br>` : '') + (x.ga != null ? `개인 ${x.a} : ${x.b}` : `찬성 ${x.a} : 반대 ${x.b}`) : ''}</span></div>`).join('')}</div>${fin ? `<div class="stamp ${v.w}"><small>주문</small><strong>${v.w === 'tie' ? '무승부' : SIDE[v.w] + ' 측 승'}</strong></div><p class="why2">${v.by === 'issue' ? `쟁점 ${v.iss.length}개 가운데 ${Math.max(v.wp, v.wc)}개에서 더 설득력 있었습니다.` : v.by === 'votes' ? `쟁점은 비겼지만 개인 표를 모두 더하니 ${v.va} : ${v.vb}로 앞섰습니다.` : v.by === 'score' ? `쟁점은 비겼지만 법정 점수가 ${v.pro} : ${v.con}로 앞섰습니다.` : '쟁점도 점수도 똑같습니다. 두 팀 모두 훌륭했습니다.'}${v.win ? ' 쟁점은 배심원 조마다 한 표로 정하고, 같으면 개인 표로 정했습니다.' : ''} 어느 생각이 정답인지가 아니라 <b>누가 더 잘 설득했는지</b>에 대한 판결입니다.</p>${v.pre[0] + v.pre[1] + v.post[0] + v.post[1] ? `<div class="shift"><h3>우리 반의 생각은 이렇게 움직였어요</h3>${[['처음', v.pre], ['지금', v.post]].filter(x => x[1][0] + x[1][1]).map(([t, x]) => { const n = x[0] + x[1], w = n ? Math.round(x[0] / n * 100) : 50; return `<div class="sb"><span>${t}</span><div><i class="pro" style="width:${w}%">${x[0] ? '찬성 ' + x[0] : ''}</i><i class="con" style="width:${100 - w}%">${x[1] ? '반대 ' + x[1] : ''}</i></div></div>`; }).join('')}${v.both ? `<p>생각이 바뀐 사람 <b>${v.moved}명</b></p>` : ''}</div>` : ''}` : ''}</div>`; }
    }
    if (s.k === 'best') {
      const b = D.pub && D.pub['best' + this.P], V = solo ? [] : [...new Set(['pro', 'con'].flatMap(x => bestOf(D, x, this.P).voters))], tot = ents(D.members).filter(([u]) => !isAbs(D, u)).length;
      h = `<div class="card bst"><small class="lead">${b ? '모두의 박수를 받은' : '이긴 팀에서도 진 팀에서도 한 명씩'}</small><h2>오늘의 변호인</h2><div class="two">${['pro', 'con'].map(x => { const W = b ? vals(b[x]) : []; return `<div class="bs ${x} ${b ? 'won' : ''}">${img(x, b ? { open: 1 } : {}, null, 3, x === 'con')}<h3>${SIDE[x]} 측</h3>${b ? `<strong>${W.map(esc).join(', ') || '모두 수고했어요'}</strong>` : `<p>${solo ? '손을 들어 한 명을 뽑아 주세요' : bestCands(D, x).map(u => esc(D.members[u].name)).join(', ')}</p>`}</div>`; }).join('')}</div>${solo || b ? '' : `<p class="wait">${V.length}/${tot}명 투표했어요</p>`}</div>`;
    }
    if (s.k === 'refl') {
      const L = ents(D.refl); h = `<div class="card ref"><h2>"나는 인공지능을 만들거나 쓸 때 ○○을 지키겠다."</h2><div class="notes" data-sc>${L.map(([u, t], i) => `<p class="n${i % 5}">${esc(t)}</p>`).join('') || `<div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div>`}</div><small>${PRINCIPLE_SRC}</small></div>`;
    }
    if (['sp', 'cx', 'free', 'jq'].includes(s.k)) {
      const L = ents(D.log).map(x => x[1]).filter(l => l.k !== 'jq' || l.st === 'jq').filter(l => !this.P || String(l.st).startsWith(this.P)).slice(-40).reverse();
      const jq = s.k === 'jq' ? ents(D.log).map(x => x[1]).filter(l => l.k === 'jq') : [];
      const live = D.members && chatMode(D.meta) === 'both', T = vals(D.pub && D.pub.chat).slice().reverse();
      h = `<div class="rails ${live ? 'two2' : ''}"><div class="rail" data-sc><h3>${s.k === 'jq' && jq.length ? '배심원 질문' : '법정 기록'}</h3>${(s.k === 'jq' && jq.length ? jq : L).map(l => `<p class="lg ${l.side || 'jury'}"><em>${{ q: '질문', a: '답변', n: '발언', obj: '이의 ' + (l.ok ? '인정' : '기각'), ev: '증거', jq: '질문', star: '칭찬' }[l.k]}</em>${l.name ? `<b>${esc(l.name)}</b> ` : ''}${esc(l.type && l.k === 'obj' ? l.type + (l.text ? ': ' : '') : '')}${esc(l.text)}</p>`).join('') || '<p class="none">이의, 증거, 질문과 답이 여기에 쌓여요.</p>'}</div>${live ? `<div class="rail" data-sc><h3>전체 채팅</h3>${T.map(x => `<p class="lg ct ${x.r}"><span><b>${x.g == null || x.r !== 'jury' ? '' : x.g + 1 + '조 '}${esc(x.n)}</b> ${esc(x.x)}</span><button type="button" data-a="chdel" data-r="${x.r}" data-k="${esc(x.k)}" aria-label="${esc(x.n)}의 말 지우기">지우기</button></p>`).join('') || '<p class="none">배심원의 말이 여기에 떠요.</p>'}</div>` : ''}</div>`;
    }
    if (patch(el, h)) { const r = $('.road', el); if (r) road(r); }
  }
  /* ---------- 판결문과 기록 ---------- */
  doc(g) {
    const D = this.D, gp = g != null, P = gp ? 'g' + g : '', c = gp ? groupCase(D.meta, g) : this.c, v = (D.pub && D.pub['result' + P]) || verdictOf(D, c, P), d = new Date(D.meta.created);
    const nm = r => (gp ? (r === 'jury' ? ents(D.members).filter(([u]) => { const t = seatOf(D, u); return !t || t.g !== g; }).map(x => x[1].name) : r === 'clerk' ? [] : seated(D, g, r).map(u => D.members[u].name)) : this.mem(r).map(x => x[1].name)).join(', ') || '-';
    const rows = this.S.filter(s => s.g === (gp ? g : undefined) && ['sp', 'cx', 'free', 'jq'].includes(s.k)).map(s => {
      const b = D.shown && D.shown[s.id], out = []; if (b) { if (b.c) out.push('주장: ' + b.c); if (b.r) out.push('이유: ' + b.r); const e = b.ev ? String(b.ev).split(',').map(i => c.ev[i]).filter(Boolean).map(x => `${x.t}(${x.s})`) : []; if (e.length || b.x) out.push('근거: ' + [e.join(', '), b.x].filter(Boolean).join(' / ')); if (b.p) out.push('윤리 원칙: ' + b.p); }
      vals(D.log).filter(l => l.st === s.id && l.k !== 'star').forEach(l => out.push(`[${{ q: '질문', a: '답변', n: '발언', obj: '이의 ' + (l.ok ? '인정' : '기각'), ev: '증거 제시', jq: '배심원 질문' }[l.k]}] ${l.side ? SIDE[l.side] + ' 측 ' : ''}${l.name || ''} ${l.type ? l.type + '. ' : ''}${l.text || ''}`)); return [s.t, this.owner(s.id) || '', out];
    });
    return { D, c, v, date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`, no: `${d.getFullYear()}윤리${this.code}`, nm, rows };
  }
  docs() { if (!this.grp) return [null]; if (this.st.g != null) return [this.st.g]; const L = Array.from({ length: this.D.meta.gn }, (_, g) => g).filter(g => this.D.pub && this.D.pub['resultg' + g]); return L.length ? L : [0]; }
  paper() {
    this.sheet(this.docs().map(g => { const { c, v, date, no, nm, rows, D } = this.doc(g), P = g == null ? '' : 'g' + g, best = D.pub && D.pub['best' + P], W = whysOf(D, P); return `<article class="paper"><p class="pc">AI 윤리 재판소</p><h1>판 결</h1><table class="inf"><tr><th>사건</th><td>${esc(no)} ${esc(c.title)}</td></tr><tr><th>피고</th><td>${esc(c.job)} ${esc(c.name)}</td></tr><tr><th>논제</th><td>${esc(c.motion)}</td></tr><tr><th>찬성 측</th><td>${esc(nm('pro'))}</td></tr><tr><th>반대 측</th><td>${esc(nm('con'))}</td></tr><tr><th>배심원</th><td>${esc(nm('jury'))}</td></tr><tr><th>속기사</th><td>${esc(nm('clerk'))}</td></tr><tr><th>날짜</th><td>${date}</td></tr></table>
<h2>주문</h2><p class="pw">${v.w === 'tie' ? '무승부로 한다.' : SIDE[v.w] + ' 측의 승리로 한다.'}</p><h2>이유</h2><h3>1. 쟁점 판정</h3><table><tr><th>쟁점</th><th>판정</th>${v.win ? '<th>조 (찬성 : 반대)</th>' : ''}<th>찬성</th><th>반대</th></tr>${v.iss.map(x => `<tr><td>${esc(x.n)}</td><td>${x.w === 'tie' ? '동점' : SIDE[x.w] + ' 우세'}</td>${v.win ? `<td>${x.ga || 0} : ${x.gb || 0}</td>` : ''}<td>${x.a}</td><td>${x.b}</td></tr>`).join('')}</table><p>법정 점수 찬성 ${v.pro}점, 반대 ${v.con}점. 처음 투표 찬성 ${v.pre[0]}, 반대 ${v.pre[1]}. 두 번째 투표 찬성 ${v.post[0]}, 반대 ${v.post[1]}.</p>${best ? `<p>오늘의 변호인: 찬성 ${esc(vals(best.pro).join(', ') || '-')}, 반대 ${esc(vals(best.con).join(', ') || '-')}</p>` : ''}
<h3>2. 변론 경과</h3><table class="lgs"><tr><th>순서</th><th>발언자</th><th>기록</th></tr>${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${r[2].map(esc).join('<br>') || '-'}</td></tr>`).join('')}</table>${W.length ? `<h3>3. 배심원의 한 줄 이유</h3><ul>${W.map(x => `<li>${esc(x.x)} (${esc(x.n)})</li>`).join('')}</ul>` : ''}${D.refl ? `<h3>${W.length ? 4 : 3}. 우리의 AI 윤리 원칙</h3><ul>${ents(D.refl).map(([u, t]) => `<li>${esc(t)}${D.members && D.members[u] ? ` (${esc(D.members[u].name)})` : ''}</li>`).join('')}</ul>` : ''}</article>`; }).join('') + `<div class="row end noprint">${HOSTED ? btn('copy', '글로 복사', 'y') : btn('print', '인쇄 또는 PDF 저장', 'y') + btn('copy', '글로 복사') + btn('csv', '학생 기록(엑셀용)')}</div>`, 1);
  }
  plain() { return this.docs().map(g => { const { c, v, date, no, nm, rows } = this.doc(g); return [`AI 윤리 재판소 판결문`, `사건: ${no} ${c.title}`, `논제: ${c.motion}`, `날짜: ${date}`, `찬성 측: ${nm('pro')}`, `반대 측: ${nm('con')}`, '', `주문: ${v.w === 'tie' ? '무승부' : SIDE[v.w] + ' 측 승'}`, ...v.iss.map(x => `- ${x.n}: 찬성 ${x.a}, 반대 ${x.b}`), '', ...rows.flatMap(r => [`[${r[0]}] ${r[1]}`, ...r[2].map(x => '  ' + x)])].join('\n'); }).join('\n\n\n'); }
  table() {
    const D = this.D, L = vals(D.log), ab = { a: '찬성', b: '반대' }; const Ps = this.grp ? Array.from({ length: D.meta.gn }, (_, g) => 'g' + g) : [''], vt = (u, k) => Ps.map(P => ab[D.votes && D.votes[P + k] && D.votes[P + k][u]]).filter(Boolean).join(' / ');
    const head = ['번호·이름', '역할', '맡은 발언', '주장·질문 준비', '이의 제기', '이의 인정', '증거 제시', '질문·기록', '채팅', '첫 투표', '두 번째 투표', '배심원 한 줄 이유', '오늘의 변호인', '나의 AI 윤리 원칙', '출석'];
    return [head, ...ents(D.members).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ko', { numeric: true })).map(([u, m]) => { const mine = this.S.filter(s => D.slots && D.slots[s.id] === u), me = L.filter(l => l.uid === u); const t = this.grp && seatOf(D, u); return [m.name, this.grp ? (t ? `${t.g + 1}조 ${SIDE[t.side]}` : '배심원') : SIDE[m.role] + (juryOf(D, u) == null ? '' : ` ${juryOf(D, u) + 1}조`), mine.map(s => s.short).join(' / '), mine.map(s => { const b = D.briefs && D.briefs[s.side] && D.briefs[s.side][s.id]; return b ? [b.c, b.r, b.q1, b.q2, b.q3].filter(Boolean).join(' ') : ''; }).filter(Boolean).join(' / '), me.filter(l => l.k === 'obj').length, me.filter(l => l.k === 'obj' && l.ok).length, me.filter(l => l.k === 'ev').length, me.filter(l => ['q', 'a', 'n', 'jq'].includes(l.k)).length, vals(D.chat).flatMap(M => vals(M)).filter(x => x && !x.why && (x.uid === u || x.name === m.name)).length, vt(u, 'pre'), vt(u, 'post'), Ps.map(P => { const w = whyOf(D, u, P); return w ? w.text : ''; }).filter(Boolean).join(' / '), Ps.some(P => { const b = D.pub && D.pub['best' + P]; return b && [...vals(b.prou), ...vals(b.conu)].includes(u); }) ? '뽑힘' : '', (D.refl && D.refl[u]) || '', [attend(D, this.st, u), D.pub && D.pub.mv && D.pub.mv[u] != null ? `${D.pub.mv[u] + 1}조에서 옮김` : ''].filter(Boolean).join(', ')]; })];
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
    this.keyd = e => { if (e.key === 'Enter' && e.target.id === 'chx' && !e.isComposing) { e.preventDefault(); this.act('chat', {}); } }; root.addEventListener('keydown', this.keyd);
    const paths = ['meta', 'st', 'members', 'slots', 'score', 'cnt', 'pub', 'shown', 'log', 'obj'];
    paths.forEach(k => this.sub(k, k));
    this.sub('judge/' + this.u, 'jm'); this.sub('refl/' + this.u, 'rm');
    this.iv = setInterval(() => this.tick(), 250);
  }
  sub(p, k) { this.off.push(this.net.on(this.R + '/' + p, v => { this.D[k] = v; this.queue(); })); }
  queue() { if (this.q) return; this.q = 1; setTimeout(() => { this.q = 0; if (this.alive) this.render(); }, 30); }
  close() { this.alive = false; clearInterval(this.iv); this.off.forEach(f => f()); this.root.removeEventListener('click', this.click); this.root.removeEventListener('input', this.input); this.root.removeEventListener('keydown', this.keyd); this.root.innerHTML = ''; }
  get me() { return this.D.members && this.D.members[this.u]; }
  toast(t) { const e = $('#sT', this.root); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2200); }
  tick() { const s = this.D.st, e = $('#sTm', this.root); if (!s || !e) return; const l = s.dur ? Math.min(s.dur, s.run ? s.end - this.net.now() : s.left) : 0; e.textContent = s.dur ? mmss(l) : ''; e.classList.toggle('hot', !!s.dur && s.run && l < 30000); }
  save(f, v) { this.drafts[f] = v; clearTimeout(this['t' + f]); this['t' + f] = setTimeout(async () => { const [slot, k] = f.split('.'); const ok = await this.net.set(`${this.R}/briefs/${this.me.role}/${slot}/${k}`, v || null); this.toast(ok ? '저장됐어요' : '저장하지 못했어요. 연결을 확인해 주세요'); }, 700); }
  async act(a, d) {
    const N = this.net, R = this.R, D = this.D, me = this.me;
    if (a === 'tab') { this.tab = d.t; this.render(); return; }
    if (a === 'exit') { this.exit && this.exit(); return; }
    if (a === 'role') { const old = me && me.role; if (old && old !== d.r) for (const [s, v] of ents(D.slots)) if (v === this.u) await N.set(`${R}/slots/${s}`, null); if (!await N.set(`${R}/members/${this.u}`, { name: this.name || me.name, role: d.r, t: N.now() })) this.toast('지금은 역할을 바꿀 수 없어요'); return; }
    if (a === 'slot') { const v = D.slots && D.slots[d.s]; if (v === this.u) return void N.set(`${R}/slots/${d.s}`, null); if (v) return this.toast('다른 친구가 맡은 칸이에요'); if (ents(D.slots).filter(([k, x]) => x === this.u && !k.startsWith('seat_')).length >= 2) return this.toast('한 사람은 두 칸까지 맡을 수 있어요'); if (!await N.claim(`${R}/slots/${d.s}`, this.u)) this.toast('방금 다른 친구가 골랐어요'); return; }
    if (a === 'hint') { this.hint = !this.hint; this.render(); return; }
    if (a === 'seat') { const [g, side] = d.v.split('_'), t = this.seat; if (t && t.g === +g && t.side === side) return void N.set(`${R}/slots/${t.k}`, null); const old = t && t.k; for (let i = 0; i < D.meta.gs / 2; i++) if (await N.claim(`${R}/slots/${seatKey(g, side, i)}`, this.u)) { if (old) N.set(`${R}/slots/${old}`, null); return; } return this.toast('자리가 다 찼어요'); }
    if (a === 'vote') { this['v_' + d.k] = d.v; if (await N.set(`${R}/votes/${d.k}/${this.u}`, d.v)) this.toast('투표했어요'); this.render(); return; }
    if (a === 'why') { const t = $('#whx', this.root).value; if (BAD.test(t.replace(/\s/g, ''))) return this.toast('고운 말로 바꿔 써 주세요'); if (t.trim().length < 5) return this.toast('이유를 조금 더 적어 주세요'); this.toast(await N.push(`${R}/chat/jury`, { uid: this.u, name: me.name, t: N.now(), text: t.trim().slice(0, 100), why: 1, p: this.P }) ? '이유를 냈어요' : '보내지 못했어요'); return; }
    if (a === 'best') { const P = this.P, k = P + d.s, old = (this.bv = this.bv || {})[k]; for (const c of old ? [old] : bestCands(D, d.s)) if (c !== d.u) N.set(`${R}/votes/${P}best_${c}/${this.u}`, null); this.bv[k] = d.u; if (await N.set(`${R}/votes/${P}best_${d.u}/${this.u}`, 'a')) this.toast('투표했어요'); else { this.bv[k] = null; this.toast('투표하지 못했어요'); } this.render(); return; }
    if (a === 'jud') { N.set(`${R}/judge/${this.u}/${d.k}`, d.v); return; }
    if (a === 'pick') { const s = d.s, cur = this.brief(s), L = cur.ev ? String(cur.ev).split(',') : [], i = d.i; const n = L.includes(i) ? L.filter(x => x !== i) : [...L, i].slice(-2); N.set(`${R}/briefs/${me.role}/${s}/ev`, n.join(',') || null); return; }
    if (a === 'prin') { const cur = this.brief(d.s); N.set(`${R}/briefs/${me.role}/${d.s}/p`, cur.p === d.v ? null : d.v); return; }
    if (a === 'cue') { if (await N.set(`${R}/cue`, { id: this.u.slice(0, 4) + Date.now(), uid: this.u, name: me.name, side: me.role, i: +d.i, t: N.now() })) this.toast('칠판에 증거를 띄웠어요'); return; }
    if (a === 'ot') { this.ot = d.v; this.render(); return; }
    if (a === 'object') { const el = $('#obx', this.root), text = el.value.trim(); if (!this.ot) return this.toast('어떤 문제인지 골라 주세요'); const ok = await N.claim(`${R}/obj`, { id: this.u.slice(0, 4) + Date.now(), uid: this.u, name: me.name, side: me.role, type: this.ot, text: text.slice(0, 200), t: N.now() }); if (ok) { el.value = ''; this.ot = ''; this.toast('이의 있음!'); this.render(); } else this.toast('다른 이의를 살펴보는 중이에요'); return; }
    const send = async (id, path, o) => { const el = $(id, this.root), text = el.value.trim(); if (!text) return this.toast('내용을 적어 주세요'); if (await N.push(`${R}/${path}`, Object.assign({ uid: this.u, name: me.name, t: N.now(), text: text.slice(0, 200) }, o))) { el.value = ''; el.focus(); return true; } this.toast('보내지 못했어요'); };
    if (a === 'ch') { this.ch = d.v; this.render(); return; }
    if (a === 'chip') { const el = $('#chx', this.root); el.value = d.v; el.focus(); return; }
    if (a === 'jg') { const g = +d.v, old = seatOf(D, this.u); if (old && old.g === g && old.side === 'jury') return; for (let i = 0; i < JMAX; i++) if (await N.claim(`${R}/slots/${seatKey(g, 'jury', i)}`, this.u)) { if (old) N.set(`${R}/slots/${old.k}`, null); return; } return this.toast('그 조는 자리가 다 찼어요'); }
    if (a === 'chat') {
      const all = this.chan === 'all', team = me.role === 'pro' || me.role === 'con', g = team ? (this.grp ? this.g : null) : juryOf(D, this.u), t = $('#chx', this.root).value.replace(/\s/g, '');
      if (BAD.test(t)) return this.toast('고운 말로 바꿔 써 주세요'); if (this.chT && Date.now() - this.chT < 1500) return this.toast('조금 천천히 보내 주세요');
      if (await send('#chx', 'chat/' + me.role, all ? { all: 1, p: this.P } : g == null ? {} : { g })) this.chT = Date.now(); return;
    }
    if (a === 'jq') { if (await send('#jqx', 'log', { k: 'jq', st: this.st.id })) this.toast('질문을 보냈어요'); return; }
    if (a === 'ck') { this.ck = d.v; this.render(); return; }
    if (a === 'cs') { this.cs = d.v; this.render(); return; }
    if (a === 'rec') { const s = this.st, k = this.ck || (s.k === 'cx' ? 'q' : 'n'), side = s.k === 'cx' ? (k === 'q' ? s.side : OTHER[s.side]) : s.side || this.cs || 'pro', u = D.slots && D.slots[s.k === 'cx' ? (k === 'q' ? s.id : s.to) : s.id]; if (await send('#rcx', 'log', { k, side, st: s.id, who: u && D.members[u] ? D.members[u].name : '', name: u && D.members[u] ? D.members[u].name : SIDE[side] + ' 측' })) { this.ck = s.k === 'cx' ? (k === 'q' ? 'a' : 'q') : k; this.render(); } return; }
    if (a === 'refl') { const t = $('#rfx', this.root).value.trim(); if (!t) return this.toast('한 줄을 적어 주세요'); this.toast(await N.set(`${R}/refl/${this.u}`, t.slice(0, 200)) ? '칠판에 붙였어요' : '보내지 못했어요'); }
  }
  get st() { return this.S[this.D.st.i]; }
  get grp() { return isGroup(this.D.meta); }
  get seat() { return this.grp ? seatOf(this.D, this.u) : null; }
  get g() { return this.st.g != null ? this.st.g : this.seat ? this.seat.g : null; }
  get c() { return this.grp ? groupCase(this.D.meta, this.g) : this.c0 || (this.c0 = caseOf(this.D.meta)); }
  get P() { return this.st.g == null ? '' : 'g' + this.st.g; }
  brief(s) { const me = this.me; return (this.D.briefs && this.D.briefs[s]) || {}; }
  render() {
    const D = this.D, r = this.root, me = this.me; if (!D.meta || !D.st) return;
    if (!this.S) this.S = stagesFor(D.meta);
    if (!me) { patch($('#sM', r), '<div class="box"><p>재판장이 역할을 정리하고 있어요. 다시 입장해 주세요.</p>' + btn('exit', '다시 입장하기', 'y') + '</div>'); return; }
    this.name = me.name;
    if (this.sideSub !== me.role) { this.sideSub = me.role; if (this.sOff) this.sOff.forEach(f => f()); D.briefs = D.chat = null; this.sOff = (me.role === 'pro' || me.role === 'con' ? ['briefs', 'chat'] : ['chat']).map(k => this.net.on(`${this.R}/${k}/${me.role}`, v => { this.D[k] = v; this.queue(); })); this.off.push(...this.sOff); }
    const s = this.st, c = this.c, team = me.role === 'pro' || me.role === 'con', sc = Object.assign({ pro: 0, con: 0 }, D.score);
    if (this.sid !== s.id) { this.sid = s.id; this.ck = ''; this.tab = 'do'; r.scrollTop = 0; if (r.id === 'app') scrollTo(0, 0); }
    patch($('#sH', r), `<div class="me ${me.role}">${img(me.role === 'jury' ? 'judge' : me.role, {}, null, 1)}<div><b>${esc(me.name)}</b><span>${this.seat && team ? `${this.seat.g + 1}조 ` : ''}${SIDE[me.role]}${team ? ' 변호인' : ''}${this.seat && !team ? ` (우리 조는 ${this.seat.g + 1}조)` : !this.grp && juryOf(D, this.u) != null ? ` ${juryOf(D, this.u) + 1}조` : ''}</span></div></div><div class="now"><span>${s.g == null ? '' : `${s.g + 1}조 `}${esc(s.t)}</span><strong id="sTm"></strong></div>`);
    patch($('#sN', r), [['do', '할 일'], ['ev', '증거품'], ['log', '법정 기록'], ['rule', '하는 방법']].map(([k, t]) => `<button type="button" data-a="tab" data-t="${k}" class="${this.tab === k ? 'on' : ''}">${t}</button>`).join(''));
    const mine = this.S.filter(x => D.slots && D.slots[x.id] === this.u && (x.g == null || x.g === this.g));
    let m = '', o = '', l = '';
    if (this.tab === 'ev') m = `<div class="box"><h2>증거품</h2><div class="evg">${c.ev.map((e, i) => evCard(e, i, 0, 'none')).join('') || '<p>직접 자료를 찾아 보세요.</p>'}</div><h2>AI 윤리 7대 원칙</h2><div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div><small>${PRINCIPLE_SRC}</small></div>`;
    else if (this.tab === 'rule') m = `<div class="box"><h2>${SIDE[me.role]} 하는 방법</h2>${howCards(me.role)}<h2>재판 규칙</h2>${rulesHTML()}</div>`;
    else if (this.tab === 'log') m = `<div class="box">${this.record()}</div>`;
    else {
      const mot = `<div class="mot"><small>논제</small><b>${esc(c.motion)}</b></div>`;
      if (s.k === 'lobby' && this.grp) {
        const t = this.seat, M = D.meta;
        m = `<div class="box"><h2>우리 조 고르기 <small>선생님이 정해 주면 저절로 들어가요</small></h2><div class="gs">${Array.from({ length: M.gn }, (_, g) => `<div class="g1"><h3>${g + 1}조</h3><p class="gm">${esc(groupCase(M, g).motion)}</p><div class="sd">${['pro', 'con'].map(x => { const n = seated(D, g, x).length, on = t && t.g === g && t.side === x; return `<button type="button" data-a="seat" data-v="${g}_${x}" class="${x} ${on ? 'on' : ''}">${SIDE[x]} ${n}/${M.gs / 2}</button>`; }).join('')}</div></div>`).join('')}</div></div><div class="box"><h2>우리 조 차례에는</h2>${howCards(team ? me.role : 'pro')}<h2>다른 조 차례에는 배심원</h2>${howCards('jury')}</div>`;
      } else if (s.k === 'lobby') {
        const n = k => vals(D.members).filter(x => x.role === k).length;
        const desc = { pro: '논제가 맞다고 주장해요', con: '논제가 틀렸다고 주장해요', jury: '끝까지 듣고 판결해요', clerk: '질문과 답을 기록해요' };
        m = `${mot}<div class="box"><h2>역할 고르기</h2><div class="roles">${Object.keys(SIDE).filter(k => k !== 'clerk' || D.meta.fmt !== 'easy').map(k => `<button type="button" data-a="role" data-r="${k}" class="role ${k} ${me.role === k ? 'on' : ''}">${img(k === 'jury' ? 'judge' : k, {}, null, 1)}<b>${SIDE[k]}</b><span>${desc[k]}</span><em>${n(k)}명</em></button>`).join('')}</div></div>${team ? `<div class="box"><h2>발언 칸 고르기 <small>한 사람 두 칸까지</small></h2><div class="slots">${slotsOf(this.S, me.role).map(x => { const u = D.slots && D.slots[x.id]; return `<button type="button" data-a="slot" data-s="${x.id}" class="slot ${u === this.u ? 'on' : u ? 'tk' : ''}"><b>${esc(x.short)}</b><span>${u === this.u ? '내가 맡음' : u && D.members[u] ? esc(D.members[u].name) : '비어 있음'}</span></button>`; }).join('')}</div><p class="sub">발언을 맡지 않아도 이의 제기와 작전 쪽지로 함께해요.</p></div>` : ''}${me.role === 'jury' ? `<div class="box"><h2>배심원 조 고르기 <small>함께 앉은 친구와 같은 조로. 안 고르면 저절로 정해져요</small></h2><div class="jgs">${Array.from({ length: juryGroups(D) }, (_, g) => `<button type="button" data-a="jg" data-v="${g}" class="${juryOf(D, this.u) === g ? 'on' : ''}"><b>${g + 1}조</b><span>${juryIn(D, g).length}/${JMAX}명</span></button>`).join('')}</div></div>` : ''}<div class="box"><h2>${SIDE[me.role]} 하는 방법</h2>${howCards(me.role)}</div>`;
      } else if (s.k === 'intro') m = `${mot}<div class="box ctr">${img('bot', {}, c.bot, 3)}<h2>${esc(c.title)}</h2><p>피고는 <b>${esc(c.job)} ${esc(c.name)}</b>. 칠판을 보며 사건을 들어 보세요.</p></div><div class="box"><h2>이번 재판에서 나는 ${SIDE[me.role]}</h2>${howCards(me.role)}</div>`;
      else if (s.k === 'warm' || s.k === 'vote') { const w = s.k === 'warm' ? c.warm[s.q] : { q: c.motion, a: '찬성', b: '반대' }, k = s.id, v = this['v_' + k]; m = `<div class="box ctr"><small class="lead">${s.k === 'vote' ? '변론을 듣기 전, 지금 내 생각은?' : '정답은 없어요. 하나만 골라요'}</small><h2 class="big">${esc(w.q)}</h2><div class="pick2">${['a', 'b'].map(x => `<button type="button" data-a="vote" data-k="${k}" data-v="${x}" class="${x} ${v === x ? 'on' : ''}">${esc(w[x])}</button>`).join('')}</div>${v ? '<p class="sub">다른 쪽을 누르면 바꿀 수 있어요.</p>' : ''}</div>`; }
      else if ((s.k === 'prep' || s.k === 'huddle') && team) m = mot + this.prepHTML(mine);
      else if (s.k === 'prep' || s.k === 'huddle') m = `${mot}<div class="box"><h2>${me.role === 'jury' ? '이 쟁점을 살펴 들어요' : '기록할 준비를 해요'}</h2><ul class="iss">${c.issues.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ul>${me.role === 'jury' ? '<p>증거품을 읽어 두고, 두 팀에게 물어볼 질문을 생각해 두세요. 배심원 질문 시간에 물어볼 수 있어요.</p>' : '<p>말한 그대로가 아니라 핵심만 한 문장으로 적으면 돼요.</p>'}</div>`;
      else if (s.k === 'judge') { const j = D.jm || {}, P = this.P, v = this['v_' + P + 'post']; m = `${me.role === 'jury' ? `<div class="box"><h2>쟁점 판정</h2><p class="sub">내 생각이 아니라 변론을 듣고 판단해요.</p>${c.issues.map((x, i) => `<div class="jr"><p><b>${esc(x[0])}</b>${esc(x[1])}</p><div class="pick2 s">${['pro', 'con'].map(w => `<button type="button" data-a="jud" data-k="${P}i${i}" data-v="${w}" class="${w === 'pro' ? 'a' : 'b'} ${j[P + 'i' + i] === w ? 'on' : ''}">${SIDE[w]} 우세</button>`).join('')}</div></div>`).join('')}</div><div class="box"><h2>왜 그렇게 골랐나요?</h2><p class="sub">가장 설득력 있었던 말과 이유를 한 줄로 써요. 판결 뒤에 이름 없이 모두에게 보여요.</p><textarea id="whx" rows="2" maxlength="100" placeholder="○○ 측이 ~라고 말한 것이 설득력 있었다. 왜냐하면 ~"></textarea>${btn('why', whyOf({ chat: { jury: D.chat } }, this.u, P) ? '고쳐서 다시 내기' : '이유 내기', 'y')}</div>` : ''}<div class="box ctr"><small class="lead">변론을 듣고 난 지금, 내 진짜 생각은?</small><h2>${esc(c.motion)}</h2><div class="pick2">${['a', 'b'].map(x => `<button type="button" data-a="vote" data-k="${P}post" data-v="${x}" class="${x} ${v === x ? 'on' : ''}">${x === 'a' ? '찬성' : '반대'}</button>`).join('')}</div></div>`; }
      else if (s.k === 'verdict') m = `<div class="box ctr">${img('judge', { open: 1 }, null, 3)}<h2>판결을 선고합니다</h2><p>칠판을 봐 주세요!</p></div>${this.whys()}`;
      else if (s.k === 'best') { const b = D.pub && D.pub['best' + this.P], bv = this.bv || {}; m = b ? `<div class="box ctr"><h2>오늘의 변호인</h2><div class="pick2">${['pro', 'con'].map(x => `<div class="bs ${x}">${img(x, { open: 1 }, null, 2)}<b>${SIDE[x]} 측</b><strong>${vals(b[x]).map(esc).join(', ') || '모두 수고했어요'}</strong></div>`).join('')}</div></div>` : ['pro', 'con'].map(x => `<div class="box"><h2>${SIDE[x]} 측에서 한 명 <small>이기고 진 것과 상관없이 잘한 사람</small></h2><div class="bvs">${bestCands(D, x).map(u => `<button type="button" data-a="best" data-s="${x}" data-u="${esc(u)}" ${u === this.u ? 'disabled' : ''} class="${bv[this.P + x] === u ? 'on' : ''}">${esc(D.members[u].name)}${u === this.u ? ' (나)' : ''}</button>`).join('')}</div></div>`).join(''); m += this.whys(); }
      else if (s.k === 'refl') m = `<div class="box"><h2>나의 AI 윤리 원칙</h2><p>재판을 하며 든 생각을 한 줄로 남겨요. 칠판에는 이름 없이 보여요.</p><textarea id="rfx" rows="3" maxlength="200" placeholder="나는 인공지능을 쓸 때"></textarea>${btn('refl', D.rm ? '고쳐서 다시 붙이기' : '칠판에 붙이기', 'y')}</div><div class="box"><div class="prn">${PRINCIPLES.map(p => `<p><b>${p[0]}</b>${p[1]}</p>`).join('')}</div></div>`;
      else {
        const my = mine.find(x => x.id === s.id), ans = s.k === 'cx' && mine.find(x => x.id === s.to);
        if (my) { const b = this.brief(s.id), ev = b.ev ? String(b.ev).split(',') : []; m = `<div class="box turn ${me.role}"><h2>지금 내 차례예요!</h2>${s.k === 'cx' ? [b.q1, b.q2, b.q3].filter(Boolean).map((q, i) => `<p class="tele"><em>질문 ${i + 1}</em>${esc(q)}</p>`).join('') || '<p>상대 주장에서 이상한 점을 짧게 물어보세요.</p>' : [[s.type === 'final' ? '한마디' : s.type === 'reb' ? '반박' : '주장', b.c], ['이유', b.r], ['근거', b.x], ['원칙', b.p]].filter(x => x[1]).map(x => `<p class="tele"><em>${x[0]}</em>${esc(x[1])}</p>`).join('') || '<p>주장, 이유, 근거 순서로 말해 보세요.</p>'}<h3>증거 제시하기</h3><div class="evb">${c.ev.map((e, i) => ({ e, i })).sort((a, z) => ev.includes('' + z.i) - ev.includes('' + a.i)).map(({ e, i }) => btn('cue', esc(e.t), ev.includes('' + i) ? 'y' : '', `data-i="${i}"`)).join('')}</div></div>`; }
        else if (ans) m = `<div class="box turn ${me.role}"><h2>질문에 답할 차례예요!</h2><p>"예, 아니요"로 먼저 답하고 이유를 한 문장 덧붙여요. 모르면 "확인이 필요합니다"라고 말해도 괜찮아요.</p></div>`;
        else { const nx = mine.map(x => this.S.indexOf(x)).filter(i => i > D.st.i)[0]; m = `<div class="box"><h2>${s.k === 'free' ? '자유 공방 시간이에요' : s.k === 'jq' ? '배심원 질문 시간이에요' : `${SIDE[s.side]} 측 발언을 들어요`}</h2><p>${s.k === 'free' && team ? '손을 들고 말할 기회를 얻어요. 상대의 말에 문제가 있으면 이의를 제기해요.' : me.role === 'jury' ? '쟁점마다 어느 쪽이 더 설득력 있는지 생각하며 들어요.' : team ? '다음에 어떻게 말할지 쪽지로 의논해요.' : '핵심만 짧게 적어 주세요.'}</p>${nx ? `<p class="nx">내 다음 발언: <b>${esc(this.S[nx].short)}</b></p>` : ''}${s.k === 'jq' && me.role === 'jury' ? `<textarea id="jqx" rows="2" maxlength="200" placeholder="두 팀에게 묻고 싶은 것"></textarea>${btn('jq', '질문 보내기', 'y')}` : ''}</div>`; }
        if (me.role === 'clerk') { const cx = s.k === 'cx', k = this.ck || (cx ? 'q' : 'n'); m += `<div class="box"><h2>기록하기</h2>${cx ? `<div class="seg">${[['q', '질문'], ['a', '답변']].map(([v, t]) => `<button type="button" data-a="ck" data-v="${v}" class="${k === v ? 'on' : ''}">${t}</button>`).join('')}</div>` : !s.side ? `<div class="seg">${['pro', 'con'].map(v => `<button type="button" data-a="cs" data-v="${v}" class="${(this.cs || 'pro') === v ? 'on' : ''}">${SIDE[v]} 측 말</button>`).join('')}</div>` : ''}<textarea id="rcx" rows="3" maxlength="200" placeholder="핵심만 한 문장으로"></textarea>${btn('rec', '법정 화면에 올리기', 'y')}</div>`; }
        if (team) {
          const max = D.meta.obj, used = (D.cnt && D.cnt[me.role]) || 0, can = (s.k === 'free' || s.k === 'jq' || (s.k === 'sp' && s.side !== me.role) || s.k === 'cx');
          if (can && !my) o = `<div class="box objb"><h2>이의 있음! <small>남은 횟수 ${Math.max(0, max - used)}번</small></h2>${D.obj ? `<p>재판장이 ${SIDE[D.obj.side]} 측의 이의를 살펴보고 있어요.</p>` : used >= max ? '<p>우리 팀의 이의를 모두 썼어요.</p>' : `<div class="ots${D.meta.fmt === 'easy' ? ' e' : ''}">${(D.meta.fmt === 'easy' ? [0, 1, 4].map(i => OBJ_TYPES[i]) : OBJ_TYPES).map(([t, h]) => `<button type="button" data-a="ot" data-v="${esc(t)}" class="${this.ot === t ? 'on' : ''}"><b>${t}</b><span>${h}</span></button>`).join('')}</div><input id="obx" maxlength="200" placeholder="한 문장으로 이유 쓰기 (선택)">${btn('object', '이의 있음!', 'shoutb ' + me.role)}`}</div>`;
        }
      }
      l = this.chatBox(team);
      if (!team && ['sp', 'cx', 'free', 'jq'].includes(s.k)) l += `<div class="box">${this.record()}</div>`;
    }
    if (D.obj && D.meta.judge === 'jury' && me.role === 'jury' && this.tab === 'do') { const k = 'o' + D.obj.id, v = this['v_' + k]; m = `<div class="box ctr turn"><small class="lead">배심원 투표</small><h2 class="big">이 이의, 맞는 말일까요?</h2><p><b>${SIDE[D.obj.side]} 측 ${esc(D.obj.name)}</b>${D.obj.type ? `<br>${esc(D.obj.type)}` : ''}${D.obj.text ? `: ${esc(D.obj.text)}` : ''}</p><div class="pick2">${[['a', '인정'], ['b', '기각']].map(([x, t]) => `<button type="button" data-a="vote" data-k="${esc(k)}" data-v="${x}" class="${x} ${v === x ? 'on' : ''}">${t}</button>`).join('')}</div></div>`; l = ''; }
    if (this.tab === 'do') m = `<p class="todo"><em>지금 할 일</em>${esc(isAbs(D, this.u) ? '결석으로 표시되어 있어요. 왔다고 선생님께 말하세요.' : D.obj && D.meta.judge === 'jury' && me.role === 'jury' ? '이의를 인정할지 기각할지 고르세요.' : this.grp && s.k === 'lobby' ? '조를 고르거나, 선생님이 정해 줄 때까지 기다려요.' : this.grp && s.all && !this.seat ? '선생님께 조를 정해 달라고 말하세요.' : nowLine(s, me.role, mine.some(x => x.id === s.id), s.k === 'cx' && mine.some(x => x.id === s.to)))}</p>` + m;
    const fill = id => { const e = this.root.querySelector('#' + id); if (id === 'rfx') return D.rm || ''; if (id === 'whx') { const w = whyOf({ chat: { jury: D.chat } }, this.u, this.P); return w ? w.text : ''; } const f = e && e.dataset.f; if (!f) return ''; if (f in this.drafts) return this.drafts[f]; const [slot, k] = f.split('.'); return this.brief(slot)[k] || ''; };
    patch($('#sM', r), m, fill); patch($('#sO', r), o); patch($('#sL', r), l, () => ''); $('.stu', r).classList.toggle('side', me.role === 'jury' && !!l && this.tab === 'do'); this.tick();
  }
  whys() { const L = vals(this.D.pub && this.D.pub['why' + this.P]); return L.length ? `<div class="box"><h2>배심원이 쓴 이유 <small>이름 없이 보여요</small></h2><ul class="qs">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; }
  // 채팅 상자: 우리 조(또는 우리 팀)와 전체를 골라 써요
  chatBox(team) {
    const D = this.D, s = this.st, me = this.me, mode = chatMode(D.meta), jg = juryOf(D, this.u), L = [];
    if (!['prep', 'huddle', ...TALK].includes(s.k)) return '';
    if (team && s.k !== 'judge') L.push(['us', '작전 쪽지']); else if (!team && jg != null && mode !== 'off') L.push(['us', `${jg + 1}조 채팅`]);
    if (mode === 'both' && TALK.includes(s.k)) L.push(['all', '전체 채팅']);
    if (!L.length) return ''; const ch = this.chan = L.some(x => x[0] === this.ch) ? this.ch : L[0][0], g = team ? (this.grp ? this.g : null) : jg;
    const M = ch === 'all' ? vals(D.pub && D.pub.chat).map(x => ({ mine: x.n === me.name, n: (x.r === 'jury' ? (x.g == null ? '' : x.g + 1 + '조 ') : SIDE[x.r] + ' ') + x.n, x: x.x })) : vals(D.chat).filter(x => !x.all && !x.why && (x.g == null ? -1 : x.g) === (g == null ? -1 : g)).map(x => ({ mine: x.uid === this.u, n: x.name, x: x.text }));
    const chips = team ? [] : ch === 'all' ? ['방금 말, 설득력 있어요', '근거가 더 궁금해요', '예시가 좋았어요'] : ['어느 쪽이 더 설득력 있었어?', '나는 찬성 쪽이 더 좋았어', '나는 반대 쪽이 더 좋았어'];
    return `<div class="box"><h2>${L.length > 1 ? '채팅' : L[0][1]} <small>${ch === 'all' ? '칠판과 모두의 화면에 이름과 함께 보여요' : team ? '우리 팀과 선생님만 볼 수 있어요' : '우리 조와 선생님에게 보여요'}</small></h2>${L.length > 1 ? `<div class="seg">${L.map(([v, t]) => `<button type="button" data-a="ch" data-v="${v}" class="${ch === v ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}<div class="chat">${M.slice(-8).map(x => `<p class="${x.mine ? 'mine' : ''}"><b>${esc(x.n)}</b>${esc(x.x)}</p>`).join('') || '<p class="none">첫 말을 남겨 보세요.</p>'}</div>${chips.length ? `<div class="chips">${chips.map(t => `<button type="button" data-a="chip" data-v="${t}">${t}</button>`).join('')}</div>` : ''}<div class="inl"><input id="chx" maxlength="100" autocomplete="off" placeholder="${ch === 'all' ? '모두에게 한마디' : team ? '팀에게 알려 주기' : '우리 조에게 한마디'}">${btn('chat', '보내기', 'y')}</div></div>`;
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
    const mates = slotsOf(this.S, role, this.grp ? this.g : null).filter(x => !mine.includes(x)).map(x => { const b = this.brief(x.id), u = D.slots && D.slots[x.id]; return `<p><b>${esc(x.short)} ${u && D.members[u] ? esc(D.members[u].name) : ''}</b>${esc([b.c, b.r, b.q1, b.q2, b.q3].filter(Boolean).join(' ')) || '<i>아직 준비 중</i>'}</p>`; }).join('');
    const free = slotsOf(this.S, role, this.grp ? this.g : null).filter(x => this.S.indexOf(x) > D.st.i && !(D.slots && D.slots[x.id] && D.members[D.slots[x.id]]));
    const open = free.length && mine.length < 2 ? `<div class="box"><h2>비어 있는 발언 칸 <small>지금 맡을 수 있어요</small></h2><div class="slots">${free.map(x => `<button type="button" data-a="slot" data-s="${x.id}" class="slot"><b>${esc(x.short)}</b><span>내가 맡기</span></button>`).join('')}</div></div>` : '';
    const ask = c[role === 'pro' ? 'qPro' : 'qCon'], seeds = c[role] || [], easy = D.meta.fmt === 'easy';
    const hint = seeds.length ? `<div class="box"><div class="hh"><h2>막히면 눌러요</h2>${btn('hint', this.hint ? '힌트 닫기' : '힌트 보기')}</div>${this.hint ? `<p class="sub">그대로 베끼지 말고 내 말로 바꿔 쓰세요. 이유는 직접 생각해 봐요.</p><ul class="qs">${seeds.map(x => `<li><b>${esc(x.c)}</b><br>어울리는 증거품: ${esc(c.ev[x.e].t)}</li>`).join('')}</ul>` : ''}</div>` : '';
    return `${open}${forms || '<div class="box"><h2>이의 담당</h2><p>상대가 할 말을 예상해 보고, 이의를 제기할 점을 아래 쪽지에 써 두세요. 발언을 맡은 친구에게 쓸 만한 증거품도 알려 주세요.</p></div>'}${hint}${ask.length ? `<div class="box"><h2>상대가 이렇게 물을지도 몰라요</h2><ul class="qs">${ask.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div>` : ''}<div class="box"><h2>우리 팀 작전판</h2><div class="mates">${mates}</div></div>`;
  }
}

/* =====================================================================
   체험 재판: 가상의 학생들
   ===================================================================== */
class Demo {
  constructor(code, m) { this.R = 'rooms/' + code; this.m = m; this.S = stagesFor(m); this.n = m.n || 15; this.tn = teamOf(this.n); this.tm = []; }
  name(i) { return `${i + 1} ${['김하늘', '이도윤', '박서연', '정민준', '최지우', '윤아린', '한예준', '강수아', '오유나', '신주원', '임채원', '조은호', '문가온', '배시우', '서다인', '권유진', '남도현', '노은서', '류지호', '민채린', '백승우', '손나은', '안태오', '양서윤', '장하준', '전소율', '차은결', '홍시온', '고은찬', '구나윤', '나현우', '도지안', '마하린', '변시윤', '설아윤', '심도현', '엄지유', '유건우', '주하은', '표민재'][i]}`; }
  net(i) { return Local.as('demo' + i); }
  views(B) { const M = ents(B.D.members), f = r => (M.find(([, m]) => m.role === r) || [])[0]; return ['pro', 'con', 'jury', 'clerk'].map(r => [f(r), SIDE[r]]).filter(x => x[0]); }
  async seed() {
    const N = this.net(0), t = Date.now(), easy = this.m.fmt === 'easy';
    for (let i = 0; i < this.n; i++) await N.set(`${this.R}/members/demo${i}`, { name: this.name(i), role: isGroup(this.m) ? 'jury' : i < this.tn ? 'pro' : i < this.tn * 2 ? 'con' : i === this.tn * 2 && !easy ? 'clerk' : 'jury', t: t + i });
    if (!isGroup(this.m)) for (const [side, b] of [['pro', 0], ['con', this.tn]]) slotsOf(this.S, side).forEach((s, i) => N.set(`${this.R}/slots/${s.id}`, 'demo' + (b + i % this.tn)));
    else { let i = 0; for (let r = 0; r < this.m.gs / 2; r++) for (let g = 0; g < this.m.gn; g++) for (const side of ['pro', 'con']) if (i < this.n) await N.set(`${this.R}/slots/${seatKey(g, side, r)}`, 'demo' + i++); }
  }
  stage(s, B) {
    this.tm.forEach(clearTimeout); this.tm = []; const N = this.net(0), R = this.R, P = s.g == null ? '' : 'g' + s.g, c = B.c, say = (ms, f) => this.tm.push(setTimeout(() => B.alive && f(), ms)), rnd = p => Math.random() < p, human = u => this.watching === u || isAbs(B.D, u), who = r => B.mem(r).map(x => x[0]).filter(u => !human(u)), nm = u => B.D.members[u].name, clerk = B.mem('clerk')[0];
    const all = Object.keys(B.D.members).filter(u => !human(u)), at = (L, f) => L.forEach(u => say(600 + Math.random() * 6000, () => f(u)));
    if (s.k === 'warm' || s.k === 'vote') at(all, u => N.set(`${R}/votes/${s.id}/${u}`, rnd(.5) ? 'a' : 'b'));
    if (s.k === 'prep') say(300, () => this.S.filter(x => x.k === 'sp' || x.k === 'cx').forEach((x, i) => { const u = B.D.slots && B.D.slots[x.id]; if (!u || human(u)) return; const C = x.g == null ? c : groupCase(this.m, x.g), A = C[x.side], a = A[(+x.id.slice(-1) - 1) % Math.max(1, A.length)], q = C[x.side === 'pro' ? 'qCon' : 'qPro']; say(700 + i * 450, () => N.set(`${R}/briefs/${x.side}/${x.id}`, x.k === 'cx' ? { q1: q[0] || '근거가 무엇인가요?', q2: q[1] || null } : x.type === 'final' ? { c: x.side === 'pro' ? '두려워서 멈추기보다, 규칙을 만들며 함께 나아가야 합니다.' : '할 수 있다고 해서 모두 해도 되는 것은 아닙니다.', r: '오늘 증거들이 그것을 보여 주었습니다.' } : a ? { c: a.c, r: a.r, ev: '' + a.e, p: PRINCIPLES[a.p][0] } : { c: '논제에 대한 우리 팀의 주장입니다.', r: '여러 이유가 있습니다.' })); }));
    const obj = (ms, side, type, text) => say(ms, () => { const u = who(side).pop(); if (u && !B.D.obj) N.claim(`${R}/obj`, { id: 'd' + Date.now(), uid: u, name: nm(u), side, type, text, t: Date.now() }).then(ok => ok && B.byJury && who('jury').forEach(x => say(800 + Math.random() * 6000, () => B.D.obj && N.set(`${R}/votes/o${B.D.obj.id}/${x}`, rnd(.6) ? 'a' : 'b')))); });
    if (s.k === 'sp' && s.type === 'con') { const a = c[s.side][+s.id.slice(-1) - 1], u = B.D.slots && B.D.slots[s.id]; if (a && u && !human(u)) say(5000, () => N.set(`${R}/cue`, { id: 'd' + Date.now(), uid: u, name: B.owner(s.id), side: s.side, i: a.e, t: Date.now() })); }
    if (/(cons2|pros1)$/.test(s.id)) obj(11000, OTHER[s.side], '근거 부족', '모든 경우에 그렇다고 말할 근거가 있나요?');
    if (TALK.includes(s.k) || s.k === 'prep') { const J = who('jury'), T = ['방금 말, 설득력 있어요', '근거가 더 궁금해요', '예시가 좋았어요', '그럼 책임은 누가 지나요?'], U = ['어느 쪽이 더 설득력 있었어?', '나는 찬성 쪽이 더 좋았어', '반대 쪽 예시가 기억에 남아']; J.slice(0, 12).forEach((u, i) => { const g = juryOf(B.D, u); if (chatMode(B.D.meta) === 'both' && s.k !== 'prep' && i < 3) say(2500 + i * 3000, () => N.push(`${R}/chat/jury`, { uid: u, name: nm(u), t: Date.now(), text: T[(B.D.st.i + i) % 4], all: 1, p: P })); else if (g != null && chatMode(B.D.meta) !== 'off') say(1800 + i * 900, () => N.push(`${R}/chat/jury`, { uid: u, name: nm(u), t: Date.now(), text: U[i % 3], g })); }); }
    const note = (ms, o) => say(ms, () => N.push(`${R}/log`, Object.assign({ st: s.id, uid: clerk ? clerk[0] : 'demo0', t: Date.now() }, o)));
    if (s.k === 'cx' && clerk && !human(clerk[0])) { const q = c[s.side === 'pro' ? 'qCon' : 'qPro']; [['q', q[0]], ['a', '상황에 따라 다르지만, 기준은 미리 정해야 한다고 생각합니다.'], ['q', q[1]]].forEach(([k, t], i) => t && note(2500 + i * 4000, { k, side: k === 'q' ? s.side : OTHER[s.side], name: B.owner(k === 'q' ? s.id : s.to), text: t })); }
    if (s.k === 'free' && clerk && !human(clerk[0])) [['pro', '사람도 실수합니다. 그래서 기준이 더 필요합니다.'], ['con', '기준을 만든 사람이 틀렸다면 모두가 피해를 봅니다.']].forEach(([side, t], i) => note(3500 + i * 4500, { k: 'n', side, name: SIDE[side] + ' 측', text: t }));
    if (s.k === 'jq') who('jury').slice(0, 2).forEach((u, i) => say(2000 + i * 2500, () => N.push(`${R}/log`, { k: 'jq', st: s.id, uid: u, name: nm(u), text: ['두 팀이 모두 동의할 수 있는 규칙은 무엇인가요?', '10년 뒤에도 같은 주장을 하실 건가요?'][i], t: Date.now() })));
    if (s.k === 'judge') { at(all, u => N.set(`${R}/votes/${P}post/${u}`, rnd(.45) ? 'a' : 'b')); at(who('jury'), u => c.issues.forEach((_, k) => N.set(`${R}/judge/${u}/${P}i${k}`, rnd([.35, .65, .42][k % 3]) ? 'pro' : 'con'))); }
    if (s.k === 'judge') who('jury').forEach((u, i) => say(1500 + Math.random() * 5000, () => N.push(`${R}/chat/jury`, { uid: u, name: nm(u), t: Date.now(), why: 1, p: P, text: ['찬성 측이 실제 사례를 들어서 믿음이 갔다.', '반대 측이 책임 문제를 분명하게 말했다.', '반대 측 질문에 찬성 측이 답을 잘 못했다.', '찬성 측 이유가 이해하기 쉬웠다.'][i % 4] })));
    if (s.k === 'best') at(all, u => ['pro', 'con'].forEach(x => { const C = bestCands(B.D, x).filter(c => c !== u); if (C.length) N.set(`${R}/votes/${P}best_${C[Math.floor(Math.random() ** 2 * C.length)]}/${u}`, 'a'); }));
    if (s.k === 'refl') ['AI의 답을 그대로 믿지 않고 한 번 더 확인하겠다.', '친구의 얼굴이나 정보를 허락 없이 AI에 넣지 않겠다.', '누군가 불리해지지 않는지 먼저 살펴보겠다.', 'AI를 썼으면 썼다고 솔직하게 말하겠다.', '마지막 결정은 내가 책임지겠다.'].forEach((t, i) => all[i] && say(1200 + i * 1100, () => N.set(`${R}/refl/${all[i]}`, t)));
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
  let pick = { case: 'trolley', fmt: 'easy', obj: 3, way: 'all', n: store.get('n', 28), gn: 5, gs: 6, gc: CASES.map(c => c.id), judge: 'teacher', chat: 'both', win: 'group' };
  const even = (n, gn) => 2 * Math.ceil(n / gn / 2), cap = () => Math.max(pick.gs, even(pick.n, pick.gn));
  // 학생 수나 한 조 인원이 바뀌면 조 수를 다시 맞춰요
  const fitGroups = () => { pick.gn = Math.max(2, Math.min(7, Math.floor(pick.n / 2), Math.ceil(pick.n / pick.gs))); };
  const setN = v => { pick.n = Math.max(4, Math.min(40, Math.round(+v) || pick.n)); store.set('n', pick.n); fitGroups(); };
  fitGroups();
  function setup(demo) {
    shut(); document.body.className = 'setup'; const cs = store.get('custom', null);
    const all = [...CASES, ...(cs ? [customCase(cs)] : [])];
    const grp = pick.fmt === 'easy' && pick.way === 'group', seg = (a, L, cur) => `<div class="fm2 n${L.length}">${L.map(([v, t, d, no]) => `<button type="button" ${no ? 'disabled' : ''} class="${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-i="${v}" aria-pressed="${String(cur) === String(v)}"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</button>`).join('')}</div>`;
    const hrs = Math.ceil(pick.gn / 2), sz = sizesOf(pick.n, pick.gn), tn = teamOf(pick.n), ck = pick.fmt === 'easy' ? 0 : 1;
    const plan = grp ? sz.map((x, g) => `${g + 1}조 ${x}명`).join(', ') : `찬성 ${tn}명, 반대 ${tn}명, ${ck ? '속기사 1명, ' : ''}배심원 ${pick.n - tn * 2 - ck}명`;
    root.innerHTML = `<div class="set"><header><h1>${demo ? '체험 재판' : '재판 준비'}</h1>${btn('home', '처음으로')}</header>
<h2>선생님용 하는 방법</h2>${teachHow}
<h2>오늘 학생 수</h2><div class="ncount"><div class="nstep"><button type="button" class="b" data-a="nm" aria-label="한 명 줄이기">-</button><label><input id="sn" type="number" inputmode="numeric" min="4" max="40" value="${pick.n}" aria-label="오늘 학생 수">명</label><button type="button" class="b" data-a="np" aria-label="한 명 늘리기">+</button></div><p><b>${plan}</b><br>실제로 들어온 수가 달라도 괜찮아요. [${grp ? '조 자동 편성' : '역할 자동 나누기'}] 버튼을 누르면 들어온 학생끼리 나눠요.</p></div>
<h2>재판 방식</h2>${seg('fmt', ents(FMT).map(([k, f]) => [k, `${f[0]} <small>${f[1]}</small>`, f[2]]), pick.fmt)}
${pick.fmt === 'easy' ? `<h2>누가 변호를 하나요?</h2>${seg('way', [['all', '반 전체가 재판 하나', '찬성 약 30%, 반대 약 30%, 나머지 배심원. 준비까지 2시간'], ['group', '조별로 돌아가며', '한 조가 재판하면 나머지는 모두 배심원. 한 시간에 2조']], pick.way)}` : ''}
<div class="opts"><div><h2>이의 판정은 누가?</h2>${seg('judge', [['teacher', '선생님', '인정과 기각을 직접 눌러요'], ['jury', '배심원', '투표로 정하고 결과만 확인해요']], pick.judge)}</div><div><h2>팀마다 이의 횟수</h2>${seg('on', [[2, '2번'], [3, '3번'], [5, '5번']], pick.obj)}</div></div>
<div class="opts"><div><h2>배심원 채팅</h2>${seg('chat', CHATS, pick.chat)}</div><div><h2>승패는 어떻게 정할까요?</h2>${seg('win', [['group', '조별 표 먼저', '조마다 한 표, 같으면 개인 표'], ['each', '개인 표만', '모든 배심원의 표를 더해요']], pick.win)}</div></div>
${grp ? `<div class="opts"><div><h2>조 수</h2>${seg('gn', [2, 3, 4, 5, 6, 7].map(n => [n, n + '조', '', n * 2 > pick.n]), pick.gn)}</div><div><h2>한 조 인원</h2>${seg('gs', [4, 6, 8].map(n => [n, n + '명']), pick.gs)}</div></div><p class="sub c">조별 준비 1시간 + 재판 ${hrs}시간, 모두 <b>${hrs + 1}시간</b>쯤 걸려요. 인원이 모자란 조는 그대로 진행돼요.</p>
<h2>조마다 다룰 사건</h2><div class="gs">${Array.from({ length: pick.gn }, (_, g) => `<div class="g1"><h3>${g + 1}조</h3>${img('bot', {}, all.find(c => c.id === pick.gc[g]).bot, 1.5)}<select data-gc="${g}" aria-label="${g + 1}조 사건">${all.map(c => `<option value="${c.id}" ${pick.gc[g] === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><p class="gm">${esc(all.find(c => c.id === pick.gc[g]).motion)}</p></div>`).join('')}</div>${demo ? '' : `<div class="row ctr2">${btn('new', cs ? '우리 반 사건 고치기' : '사건 직접 만들기')}</div>`}` : `<h2>어떤 사건을 다룰까요?</h2><div class="cases">${all.map(c => `<button type="button" class="cs ${pick.case === c.id ? 'on' : ''}" data-a="case" data-i="${c.id}" aria-pressed="${pick.case === c.id}">${img('bot', {}, c.bot, 2)}<span class="tag">${esc(c.tag)}</span><b>${esc(c.title)}</b><span class="d">${esc(c.motion)}</span></button>`).join('')}${demo ? '' : `<button type="button" class="cs new" data-a="new"><strong>+</strong><b>${cs ? '우리 반 사건 고치기' : '사건 직접 만들기'}</b><span class="d">원하는 논제와 쟁점으로 재판을 열어요</span></button>`}</div>`}
<div class="start">${demo ? btn('startdemo', '체험 재판 열기', 'y') : `${btn('startnet', '학생 노트북과 함께', 'y', Fire.ready() ? '' : 'disabled')}${btn('startsolo', '칠판만으로 진행')}`}</div>${!demo && !Fire.ready() ? '<p class="sub c">이 화면은 미리 보기예요. 학생 노트북과 함께하려면 <a href="https://jyc0333-cloud.github.io/ai-court/" target="_blank" rel="noopener">jyc0333-cloud.github.io/ai-court</a>에서 열어 주세요.</p>' : ''}<p class="msg sub c" role="status"></p><div id="hx"></div></div>`; setup.demo = demo;
  }
  function maker() {
    const s = store.get('custom', {}) || {}; $('#hx').innerHTML = `<div class="veil"><form class="sheet" id="mk"><h2>사건 직접 만들기</h2><label for="m1">논제 (찬성 측이 주장할 문장)</label><textarea id="m1" rows="2" maxlength="120" required placeholder="~해야 한다. / ~해도 된다."></textarea><label for="m2">사건 이름</label><input id="m2" maxlength="30" placeholder="멈추지 않는 로봇"><label for="m3">피고 AI 이름</label><input id="m3" maxlength="10" placeholder="새봇"><label for="m4">사건 설명</label><textarea id="m4" rows="3" maxlength="200" placeholder="무슨 일이 있었나요?"></textarea><label for="m5">배심원이 판단할 쟁점 세 가지 (쉼표로 구분)</label><input id="m5" maxlength="60" placeholder="안전, 공정함, 책임"><div class="row end">${btn('mx', '취소')}<button class="b y">저장</button></div></form></div>`;
    $('#m1').value = s.motion || ''; $('#m2').value = s.title || ''; $('#m3').value = s.name || ''; $('#m4').value = s.desc || ''; $('#m5').value = (s.issues || []).join(', ');
    $('#mk').onsubmit = e => { e.preventDefault(); const is = $('#m5').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 3); store.set('custom', { motion: $('#m1').value.trim(), title: $('#m2').value.trim(), name: $('#m3').value.trim(), desc: $('#m4').value.trim(), issues: is.length ? is : ['이익', '위험', '책임'] }); pick.case = 'custom'; setup(false); };
  }
  const meta = net => ({ owner: net.uid, case: pick.case, fmt: pick.fmt, obj: pick.obj, judge: pick.judge, chat: pick.chat, win: pick.win, best: 1, way: pick.fmt === 'easy' ? pick.way : 'all', n: pick.n, gn: pick.gn, gs: cap(), gc: pick.gc.slice(0, pick.gn).join(','), created: net.now(), live: net.now(), custom: pick.case === 'custom' || pick.gc.includes('custom') ? store.get('custom', null) : null });
  const fresh = m => ({ meta: m, st: { i: 0, run: false, dur: 0, left: 0 }, score: { pro: 0, con: 0 }, cnt: { pro: 0, con: 0 } });
  function board(net, code, opt) { shut(); scrollTo(0, 0); document.body.className = 'bd'; view = new Board(root, net, code, Object.assign({ exit: async () => { await net.set('rooms/' + code, null); Local.forget('aicourt-solo'); store.set('room', null); if (Snd.music) Snd.bgm(); home(); } }, opt)); }
  async function start(kind) {
    if (kind === 'solo') { Local.reset(); Local.persist('aicourt-solo'); const n = Local.as('teacher'); await n.set('rooms/0000', fresh(meta(n))); board(n, '0000'); }
    if (kind === 'demo') { Local.reset(); const n = Local.as('teacher'), m = meta(n), d = new Demo('2027', m); await n.set('rooms/2027', fresh(m)); await d.seed(); board(n, '2027', { demo: d, preview: u => preview(d, u) }); }
    if (kind === 'net') { $('.msg').textContent = '법정을 여는 중이에요'; try { const n = await Fire.start(); for (let k = 0; k < 12; k++) { const code = String(1000 + Math.floor(Math.random() * 9000)); if (await n.set('rooms/' + code, fresh(meta(n)))) { store.set('room', code); return board(n, code); } } throw 0; } catch (e) { $('.msg').textContent = '연결하지 못했어요. 인터넷을 확인하거나 칠판만으로 진행해 주세요.'; } }
  }
  let pv = null; const Local_name = u => (view && view.D.members[u] ? view.D.members[u].name : '');
  function preview(d, u) {
    d.watching = u; const el = document.createElement('div'); el.className = 'phone'; el.innerHTML = `<div class="lap"><div class="lh"><b>${esc(Local_name(u))} 학생 화면</b><button type="button" class="b">닫기</button></div><div class="lb2"></div></div>`; document.body.appendChild(el);
    pv = new Student($('.lb2', el), Local.as(u), '2027'); $('.lh button', el).onclick = () => { pv.close(); pv = null; d.watching = ''; el.remove(); };
  }
  function askResume(t, go) { root.insertAdjacentHTML('beforeend', `<div class="veil" id="rs"><div class="sheet"><h2>진행하던 재판이 있어요</h2><p class="sub">${t}</p><div class="row end"><button type="button" class="b" id="rn">새로 시작</button><button type="button" class="b y" id="ry">이어서 하기</button></div></div></div>`); $('#rn').onclick = () => { $('#rs').remove(); Local.forget('aicourt-solo'); store.set('room', null); }; $('#ry').onclick = go; }
  async function teach() {
    setup(false); const solo = Local.restore('aicourt-solo'); if (solo) return askResume('칠판만으로 진행하던 재판을 이어서 할 수 있어요.', () => board(Local.as('teacher'), solo));
    const code = store.get('room', null); if (code && Fire.ready()) { try { const n = await Fire.start(), m = await n.get(`rooms/${code}/meta`); if (m && m.owner === n.uid) askResume(`입장 번호 ${esc(code)} 재판을 이어서 할 수 있어요.`, () => board(n, code)); } catch (e) { } }
  }
  root.addEventListener('click', e => {
    if (view) return; const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const i = b.dataset.i;
    ({ join: () => joinBox(), teach, demo: () => setup(true), home, new: maker, mx: () => $('#hx').innerHTML = '', case: () => { pick.case = i; reset(); }, fmt: () => { pick.fmt = i; reset(); }, way: () => { pick.way = i; reset(); }, judge: () => { pick.judge = i; reset(); }, chat: () => { pick.chat = i; reset(); }, win: () => { pick.win = i; reset(); }, nm: () => { setN(pick.n - 1); reset(); }, np: () => { setN(pick.n + 1); reset(); }, gn: () => { pick.gn = +i; pick.gs = even(pick.n, pick.gn); reset(); }, gs: () => { pick.gs = +i; fitGroups(); reset(); }, on: () => { pick.obj = +i; reset(); }, startdemo: () => start('demo'), startsolo: () => start('solo'), startnet: () => start('net') }[b.dataset.a] || (() => { }))();
  });
  root.addEventListener('change', e => { if (!view && e.target.id === 'sn') { setN(e.target.value); return reset(); } const g = e.target.dataset.gc; if (view || g == null) return; pick.gc[+g] = e.target.value; reset(); });
  const reset = () => { const y = scrollY; setup(setup.demo); scrollTo(0, y); };
  home();
  // 링크 모음에서 바로 여는 주소: #teacher, #demo
  const go = location.hash; if (go === '#teacher' || go === '#demo') { history.replaceState(null, '', location.pathname); go === '#demo' ? setup(true) : teach(); }
  return { home, get view() { return view; } };
})();

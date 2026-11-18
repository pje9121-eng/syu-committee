'use strict';
/* 은똥 업무 비서 — 화면 스크립트 (외부 라이브러리 없음) */

const STATUS = {
  active:   { label: '진행중',    manual: true },
  waiting:  { label: '확인 필요', manual: true },
  review:   { label: '검토·결재', manual: true },
  idle:     { label: '멈춤',      auto: true },
  dormant:  { label: '휴면',      auto: true },
  new:      { label: '미착수',    auto: true },
  done:     { label: '완료',      manual: true },
  archived: { label: '보관',      manual: true },
};
const BOARD_COLS = ['active', 'waiting', 'review', 'idle', 'dormant', 'new', 'done', 'archived'];
const PRIO = { high: '높음', normal: '보통', low: '낮음' };
const MODES = {
  acceptEdits: '파일 수정 허용 (권장)',
  plan: '계획만 세우기 (수정 안 함)',
  default: '안전 모드 (승인 필요한 작업은 건너뜀)',
  bypassPermissions: '모든 권한 허용 (주의)',
};
const QUICK = [
  ['진행상황 요약', '이 폴더의 작업 내용과 STATUS.md, 최근 파일을 보고 지금까지의 진행상황을 5줄 이내로 요약해 줘. 남은 일과 막힌 점도 알려 줘.'],
  ['이어서 진행', '지난 작업에서 멈춘 부분부터 이어서 진행해 줘. 먼저 무엇을 할지 한 줄로 말하고 시작해.'],
  ['다음 할 일 제안', '지금 상태에서 내가 다음에 해야 할 일 3가지를 우선순위대로 제안해 줘.'],
  ['STATUS.md 갱신', '지금까지 한 작업을 바탕으로 STATUS.md를 은똥 형식(상태/현재 상태/할 일 체크박스/작업 로그)으로 만들거나 갱신해 줘.'],
  ['오탈자 검토', '이 폴더의 최신 결과물 문서를 열어 오탈자·띄어쓰기·숫자·날짜 표기를 검토하고 수정 제안 목록을 만들어 줘.'],
];

const S = {
  data: null,
  items: new Map(),
  view: localStorage.getItem('eunddong.view') || 'brief',
  sel: null,
  detail: null,
  dtab: 'work',
  q: '',
  showDone: false,
  expanded: new Set(JSON.parse(safeGet('eunddong.expanded') || '[]')),
  mapCollapsed: new Set(),
  chats: {}, // key -> { sessionId, log: [], runId, running, loadedFor }
};

function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

try { const th = safeGet('eunddong.theme'); if (th) document.documentElement.dataset.theme = th; } catch {}

// ---------- API ----------
async function api(path, body) {
  const opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Eunddong': '1' }, body: JSON.stringify(body) };
  const r = await fetch(path, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `요청 실패 (${r.status})`);
  return j;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------- 시간 표시 ----------
function rel(iso) {
  if (!iso) return '-';
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return '방금';
  if (d < 3600) return `${Math.floor(d / 60)}분 전`;
  if (d < 86400) return `${Math.floor(d / 3600)}시간 전`;
  if (d < 172800) return '어제';
  if (d < 86400 * 30) return `${Math.floor(d / 86400)}일 전`;
  const dt = new Date(iso);
  return `${dt.getFullYear()}.${dt.getMonth() + 1}.${dt.getDate()}`;
}
function dday(due) {
  if (!due) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const d = Math.round((new Date(due + 'T00:00:00') - t) / 86400000);
  return { d, text: d === 0 ? 'D-day' : d > 0 ? `D-${d}` : `D+${-d} 지남` };
}
function fmtDate(iso) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function fmtSize(n) {
  return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : n > 1024 ? Math.round(n / 1024) + 'KB' : n + 'B';
}

// ---------- 공통 조각 ----------
function pill(it) {
  const st = STATUS[it.status] || STATUS.new;
  const tip = it.statusSource === 'auto' ? '최근 활동으로 자동 분류' : it.statusSource === 'file' ? 'STATUS.md 에서 읽음' : '직접 지정';
  return `<span class="pill st-${it.status} ${it.statusSource === 'auto' ? 'auto' : ''}" title="${tip}">${st.label}</span>`;
}
function progressBar(it) {
  if (it.progress == null) return '<span class="faint small">-</span>';
  return `<span class="bar" title="할 일 ${it.statusMd.done}/${it.statusMd.total}"><i style="width:${it.progress}%"></i></span>`;
}
function dueTag(it) {
  const d = dday(it.due);
  if (!d) return '';
  return `<span class="${d.d <= 3 ? 'due-soon' : ''}">⏰ ${d.text}</span>`;
}
function card(it, opts = {}) {
  const s = it.summary || (it.lastSession && it.lastSession.lastPrompt) || '';
  return `<button class="card st-${it.status} ${S.sel === it.key ? 'sel' : ''}" data-open="${esc(it.key)}" ${opts.drag ? `draggable="true" data-drag="${esc(it.key)}"` : ''}>
    <div class="t">${it.meta.pinned ? '★' : ''}<span>${esc(it.name)}</span></div>
    ${s ? `<div class="s">${esc(s)}</div>` : ''}
    ${it.next ? `<div class="nx">${esc(it.next)}</div>` : ''}
    <div class="m">${pill(it)} ${it.progress != null ? progressBar(it) + `<span>${it.progress}%</span>` : ''} ${dueTag(it)}
      ${it.priority === 'high' ? '<span class="prio-high">우선</span>' : ''}
      <span>${esc(it.area || '')}</span><span>· ${rel(it.lastActivity)}</span>${it.sessionCount ? `<span>· 💬${it.sessionCount}</span>` : ''}</div>
  </button>`;
}

// ---------- 필터 ----------
function visible(it) {
  if (it.meta.hidden) return false;
  if (!S.showDone && (it.status === 'done' || it.status === 'archived')) return false;
  if (!S.q) return true;
  const hay = [it.name, it.path, it.area, it.next, it.summary, it.lastSession && it.lastSession.title, it.lastSession && it.lastSession.lastPrompt, it.meta.note].join(' ').toLowerCase();
  return S.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
function visibleItems() {
  return S.data.items.filter(visible);
}

// ---------- 로드 ----------
async function load(refresh) {
  try {
    const d = await api('/api/state' + (refresh ? '?refresh=1' : ''));
    S.data = d;
    S.items = new Map(d.items.map((i) => [i.key, i]));
    if (S.expanded.size === 0) {
      // 처음에는 모든 폴더를 펼쳐서 전체 업무가 한눈에 보이게
      (function walk(list) { for (const n of list) { if (n.children && n.children.length) { S.expanded.add(n.key); walk(n.children); } } })(d.tree);
    }
    render();
  } catch (e) {
    $('#view').innerHTML = `<div class="empty">은똥 서버에 연결하지 못했어요.<br><small>${esc(e.message)}</small></div>`;
  }
}

function render() {
  if (!S.data) return;
  $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === S.view));
  const v = $('#view');
  const keepScroll = v.scrollTop;
  ({ brief: renderBrief, tree: renderTree, map: renderMap, board: renderBoard, onto: renderOnto }[S.view] || renderBrief)(v);
  if (S.view !== 'map') v.scrollTop = keepScroll;
}

// ---------- 오늘 브리핑 ----------
function renderBrief(v) {
  const items = S.data.items.filter((i) => !i.meta.hidden);
  const live = items.filter((i) => i.status !== 'done' && i.status !== 'archived');
  const h = new Date().getHours();
  const hello = h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '오늘도 수고 많으셨어요';
  const today = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
  const cnt = (st) => live.filter((i) => i.status === st).length;
  const dueSoon = live.filter((i) => { const d = dday(i.due); return d && d.d <= 7; }).sort((a, b) => (a.due < b.due ? -1 : 1));
  const todays = items.filter((i) => i.lastActivity && Date.now() - new Date(i.lastActivity) < 86400000);
  const attention = live.filter((i) => i.status === 'waiting' || i.status === 'review');
  const recent = live.filter((i) => i.lastActivity).sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : -1)).slice(0, 9);
  const stale = live.filter((i) => i.status === 'idle').sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : -1)).slice(0, 6);
  const pinned = live.filter((i) => i.meta.pinned);

  const tile = (n, l, st, go) => `<button class="tile ${st ? 'st-' + st : ''}" data-go="${go}"><div class="n">${n}</div><div class="l">${l}</div></button>`;
  const section = (title, list, emptyMsg) =>
    `<h2>${title}<span class="count">${list.length}</span></h2>` +
    (list.length ? `<div class="cards">${list.map((i) => card(i)).join('')}</div>` : `<div class="muted small">${emptyMsg}</div>`);

  let onboarding = '';
  if (!S.data.config.roots.length) {
    onboarding = `<div class="callout" style="margin-top:16px">
      <b>업무 폴더를 등록해 주세요.</b> 지금은 Claude Code 대화 기록(${S.data.sessionTotal}개 세션)에서 찾은 폴더만 보여 주고 있어요.
      업무 문서를 모아 두는 상위 폴더(예: <code>C:\\Users\\나\\Documents\\업무</code>)를 등록하면 하위 폴더 구조 그대로 업무 트리가 만들어집니다.
      <div style="margin-top:8px"><button class="btn primary" data-act="settings">업무 폴더 등록</button></div></div>`;
  }

  v.innerHTML = `
    <div class="hello"><h1>${hello} 👋</h1><span class="muted">${today} · 은똥이 정리한 업무 현황</span></div>
    ${onboarding}
    <div class="tiles">
      ${tile(cnt('active'), '진행중', 'active', 'board')}
      ${tile(cnt('waiting'), '확인 필요', 'waiting', 'board')}
      ${tile(cnt('review'), '검토·결재', 'review', 'board')}
      ${tile(dueSoon.length, '마감 7일 이내', 'waiting', 'brief')}
      ${tile(todays.length, '오늘 손댄 업무', '', 'tree')}
      ${tile(cnt('idle'), '멈춘 업무', 'idle', 'board')}
    </div>
    ${pinned.length ? section('★ 고정한 업무', pinned, '') : ''}
    ${section('⚠ 확인이 필요해요', attention, '확인을 기다리는 업무가 없어요. 업무 상태를 “확인 필요”로 두면 여기에 모입니다.')}
    ${section('⏰ 마감 임박', dueSoon, '7일 안에 마감되는 업무가 없어요.')}
    ${section('🔥 최근 작업', recent, '아직 작업 기록이 없어요.')}
    ${stale.length ? section('💤 한동안 손대지 않은 업무', stale, '') : ''}
    <p class="faint small" style="margin-top:28px">업무 ${items.length}개 · Claude 세션 ${S.data.sessionTotal}개 · ${rel(S.data.generatedAt)} 갱신</p>`;
}

// ---------- 업무 트리 ----------
function filterTree(nodes) {
  const out = [];
  for (const n of nodes) {
    const kids = filterTree(n.children || []);
    const it = n.item ? S.items.get(n.item) : null;
    const ok = it && visible(it);
    if (ok || kids.length || (n.isRoot && !S.q)) out.push({ ...n, children: kids, it: ok ? it : null });
  }
  return out;
}
function aggDots(n) {
  const c = {};
  (function walk(x) { if (x.it) c[x.it.status] = (c[x.it.status] || 0) + 1; x.children.forEach(walk); })(n);
  return Object.entries(c).map(([s, k]) => `<span class="dot st-${s}" title="${STATUS[s].label} ${k}"></span>`.repeat(Math.min(k, 6))).join('');
}
function renderTree(v) {
  const tree = filterTree(S.data.tree);
  if (!tree.length) {
    v.innerHTML = `<div class="empty">표시할 업무가 없어요.${S.data.config.roots.length ? '' : '<br><br><button class="btn primary" data-act="settings">업무 폴더 등록</button>'}</div>`;
    return;
  }
  const rows = [];
  const forceOpen = !!S.q;
  (function walk(list, depth) {
    for (const n of list) {
      const open = forceOpen || S.expanded.has(n.key);
      const has = n.children.length > 0;
      const pad = 8 + depth * 18;
      const caret = `<button class="caret ${has ? (open ? 'open' : '') : 'none'}" data-toggle="${esc(n.key)}" aria-label="펼치기">▶</button>`;
      if (n.it) {
        const it = n.it;
        rows.push(`<div class="trow ${S.sel === it.key ? 'sel' : ''}" data-open="${esc(it.key)}">
          <div class="tname" style="padding-left:${pad}px">${caret}<span class="dot st-${it.status}"></span><span class="label" title="${esc(it.path)}">${it.meta.pinned ? '★ ' : ''}${esc(n.name)}</span>${has ? `<span class="agg">${aggDots({ ...n, it: null })}</span>` : ''}</div>
          <div>${pill(it)}</div>
          <div style="display:flex;gap:6px;align-items:center">${progressBar(it)}${it.progress != null ? `<span class="small faint">${it.progress}%</span>` : ''}</div>
          <div class="tnext" title="${esc(it.next || it.summary || '')}">${it.next ? '▸ ' + esc(it.next) : esc(it.summary || '')}</div>
          <div class="twhen">${dueTag(it) || rel(it.lastActivity)}</div>
        </div>`);
      } else {
        rows.push(`<div class="trow group ${n.isRoot ? 'root' : ''}" ${has ? `data-toggle="${esc(n.key)}"` : ''}>
          <div class="tname" style="padding-left:${pad}px">${caret}<span>${n.isRoot ? '🗂' : '📁'}</span><span class="label" title="${esc(n.path)}">${esc(n.name)}</span><span class="agg">${aggDots(n)}</span></div>
          <div></div><div></div><div></div><div></div></div>`);
      }
      if (has && open) walk(n.children, depth + 1);
    }
  })(tree, 0);
  v.innerHTML = `<div class="tree"><div class="trow thead"><div>업무</div><div>상태</div><div>진척도</div><div>다음 할 일 / 현재 상태</div><div style="text-align:right">마감·최근</div></div>${rows.join('')}</div>
    <p class="faint small">점선 테두리 상태는 최근 활동으로 자동 분류된 것이에요. 업무를 클릭하면 오른쪽에서 이어서 작업할 수 있어요.</p>`;
}

// ---------- 마인드맵 ----------
function renderMap(v) {
  const tree = filterTree(S.data.tree);
  const root = tree.length === 1 ? tree[0] : { key: '__me__', name: '은똥 업무', children: tree, isRoot: true };
  const W = 200, H = 40, DX = 250, DY = 50;
  let y = 0;
  const nodes = [], links = [];
  (function layout(n, depth) {
    const kids = S.mapCollapsed.has(n.key) ? [] : n.children;
    n._x = depth * DX;
    if (!kids.length) { n._y = y; y += DY; }
    else {
      kids.forEach((c) => layout(c, depth + 1));
      n._y = (kids[0]._y + kids[kids.length - 1]._y) / 2;
      kids.forEach((c) => links.push([n, c]));
    }
    nodes.push(n);
  })(root, 0);
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const g = nodes.map((n) => {
    const it = n.it;
    const hidden = S.mapCollapsed.has(n.key) && n.children.length;
    const color = it ? `var(--s-${it.status})` : 'var(--line2)';
    const sub = it ? `${STATUS[it.status].label}${it.progress != null ? ' · ' + it.progress + '%' : ''} · ${rel(it.lastActivity)}` : `${n.children.length}개 하위${hidden ? ' (접힘)' : ''}`;
    return `<g class="mnode ${it ? 'item' : 'group'} ${it && S.sel === it.key ? 'sel' : ''}" transform="translate(${n._x},${n._y})" ${it ? `data-open="${esc(it.key)}"` : n.children.length ? `data-mtoggle="${esc(n.key)}"` : ''}>
      <rect x="0" y="${-H / 2}" width="${W}" height="${H}" rx="8"/>
      <rect x="0" y="${-H / 2}" width="4" height="${H}" rx="2" style="fill:${color};stroke:none"/>
      <text x="12" y="-3">${esc(trunc(n.name, 15))}</text>
      <text class="sub" x="12" y="13">${esc(sub)}</text>
      <title>${esc(n.path || n.name)}</title>
    </g>`;
  }).join('');
  const l = links.map(([a, b]) => {
    const x1 = a._x + W, y1 = a._y, x2 = b._x, y2 = b._y, mx = (x1 + x2) / 2;
    return `<path class="mlink" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}"/>`;
  }).join('');
  const maxX = Math.max(...nodes.map((n) => n._x)) + W;
  v.innerHTML = `<div class="mapwrap">
    <svg id="msvg"><g id="mview">${l}${g}</g></svg>
    <div class="mapctl"><button class="icon" data-zoom="1.2">＋</button><button class="icon" data-zoom="0.8">－</button><button class="icon" data-zoom="fit" title="화면 맞춤">⤢</button></div>
    <div class="maplegend">${Object.entries(STATUS).map(([k, s]) => `<span><i class="dot st-${k}"></i>${s.label}</span>`).join('')}<span>· 폴더 노드를 클릭하면 접기/펼치기</span></div>
  </div>`;
  const svg = $('#msvg'), view = $('#mview');
  const bbox = { w: maxX + 40, h: y + 40 };
  let tf = S.mapTf;
  const fit = () => {
    const r = svg.getBoundingClientRect();
    const k = Math.min(1.2, Math.min(r.width / bbox.w, r.height / bbox.h));
    tf = { k, x: (r.width - bbox.w * k) / 2 + 20 * k, y: (r.height - bbox.h * k) / 2 + (DY / 2 + 20) * k };
  };
  if (!tf) fit();
  const apply = () => { view.setAttribute('transform', `translate(${tf.x},${tf.y}) scale(${tf.k})`); S.mapTf = tf; };
  apply();
  let drag = null;
  svg.onpointerdown = (e) => { if (e.target.closest('.mnode')) return; drag = { x: e.clientX - tf.x, y: e.clientY - tf.y }; svg.classList.add('drag'); svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = (e) => { if (!drag) return; tf.x = e.clientX - drag.x; tf.y = e.clientY - drag.y; apply(); };
  svg.onpointerup = () => { drag = null; svg.classList.remove('drag'); };
  svg.onwheel = (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const f = e.deltaY < 0 ? 1.1 : 0.9, k = Math.max(0.2, Math.min(3, tf.k * f));
    tf.x = mx - ((mx - tf.x) * k) / tf.k; tf.y = my - ((my - tf.y) * k) / tf.k; tf.k = k; apply();
  };
  $$('[data-zoom]', v).forEach((b) => (b.onclick = () => {
    if (b.dataset.zoom === 'fit') fit();
    else { const r = svg.getBoundingClientRect(), f = Number(b.dataset.zoom), k = tf.k * f; tf.x = r.width / 2 - ((r.width / 2 - tf.x) * k) / tf.k; tf.y = r.height / 2 - ((r.height / 2 - tf.y) * k) / tf.k; tf.k = k; }
    apply();
  }));
}

// ---------- 상태 보드 ----------
function renderBoard(v) {
  const items = visibleItems();
  const cols = BOARD_COLS.filter((c) => S.showDone || (c !== 'done' && c !== 'archived'));
  const sortFn = (a, b) => (b.meta.pinned ? 1 : 0) - (a.meta.pinned ? 1 : 0) || ((a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : 0) || (a.lastActivity < b.lastActivity ? 1 : -1);
  v.innerHTML = `<div class="board">${cols.map((c) => {
    const list = items.filter((i) => i.status === c).sort(sortFn);
    return `<div class="col" data-col="${c}"><h3><span class="dot st-${c}"></span>${STATUS[c].label} <small>${list.length}</small></h3>
      ${STATUS[c].auto ? '<div class="hint">최근 활동으로 자동 분류 · 여기로 끌어오면 자동으로 되돌림</div>' : ''}
      ${list.map((i) => card(i, { drag: true })).join('')}</div>`;
  }).join('')}</div>`;
  $$('[data-drag]', v).forEach((el) => (el.ondragstart = (e) => e.dataTransfer.setData('text/plain', el.dataset.drag)));
  $$('.col', v).forEach((col) => {
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = async (e) => {
      e.preventDefault(); col.classList.remove('over');
      const key = e.dataTransfer.getData('text/plain');
      const c = col.dataset.col;
      await saveMeta(key, { status: STATUS[c].manual ? c : '' });
      toast(STATUS[c].manual ? `“${STATUS[c].label}”(으)로 옮겼어요` : '자동 분류로 되돌렸어요');
    };
  });
}

// ---------- 오른쪽 패널 ----------
async function openItem(key, tab) {
  S.sel = key;
  if (tab) S.dtab = tab;
  render();
  const d = $('#drawer');
  d.hidden = false;
  d.innerHTML = '<div class="dbody"><span class="spin"></span> 불러오는 중…</div>';
  try {
    S.detail = await api('/api/item?key=' + encodeURIComponent(key));
  } catch (e) {
    d.innerHTML = `<div class="dbody"><div class="empty">${esc(e.message)}</div></div>`;
    return;
  }
  const chat = chatOf(key);
  if (!chat.sessionId) chat.sessionId = S.detail.sessions[0] ? S.detail.sessions[0].id : 'new';
  renderDrawer();
}

function chatOf(key) {
  return (S.chats[key] = S.chats[key] || { sessionId: null, log: [], runId: null, running: false, preview: null, previewFor: null, mode: null });
}

function closeDrawer() {
  $('#drawer').hidden = true;
  S.sel = null;
  S.detail = null;
  render();
}

function renderDrawer() {
  const det = S.detail;
  if (!det) return;
  const it = S.items.get(det.item.key) || det.item;
  const d = $('#drawer');
  const manual = Object.entries(STATUS).filter(([, s]) => s.manual);
  d.innerHTML = `
  <div class="dhead">
    <div class="dtitle">
      <h3>${esc(it.name)}</h3>
      <button class="icon" data-act="pin" title="고정">${it.meta.pinned ? '★' : '☆'}</button>
      <button class="icon" data-act="rename" title="표시 이름 바꾸기">✎</button>
      <button class="icon" data-act="close" title="닫기 (Esc)">✕</button>
    </div>
    <div class="dpath" data-copy="${esc(it.path)}" title="클릭하면 경로 복사">${esc(it.path)}${it.missing ? ' · ⚠ 폴더가 없어요' : ''}</div>
    <div class="statusbar">
      ${manual.map(([k, s]) => `<button class="st-${k} ${it.meta.status === k ? 'on' : ''}" data-status="${k}">${s.label}</button>`).join('')}
      <button class="${!it.meta.status ? 'on st-' + it.status : ''}" data-status="" title="STATUS.md 또는 최근 활동으로 자동 판단">자동${!it.meta.status ? ' · ' + STATUS[it.status].label : ''}</button>
    </div>
    <div class="fields">
      <label>영역<input data-field="area" value="${esc(it.meta.area || '')}" placeholder="${esc(it.area || '')}"></label>
      <label>마감<input type="date" data-field="due" value="${esc(it.meta.due || it.due || '')}"></label>
      <label>우선순위<select data-field="priority"><option value="">-</option>${Object.entries(PRIO).map(([k, l]) => `<option value="${k}" ${it.priority === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <input class="nextin" data-field="next" value="${esc(it.meta.next || '')}" placeholder="다음 할 일: ${esc(it.next || '한 줄로 적어 두면 브리핑에 보여요')}">
  </div>
  <div class="dtabs">
    ${[['work', '이어서 작업'], ['status', '작업현황'], ['sessions', `세션 ${det.sessions.length}`], ['rel', '관계'], ['files', `파일 ${it.fileCount}`]].map(([k, l]) => `<button data-dtab="${k}" class="${S.dtab === k ? 'on' : ''}">${l}</button>`).join('')}
  </div>
  <div class="dbody" id="dbody"></div>
  ${S.dtab === 'work' ? composerHtml(it) : ''}`;
  renderDrawerBody();
}

function composerHtml(it) {
  const chat = chatOf(it.key);
  const det = S.detail;
  const mode = chat.mode || S.data.config.defaultPermissionMode;
  const sessOpts = det.sessions.map((s, i) => `<option value="${s.id}" ${chat.sessionId === s.id ? 'selected' : ''}>${i === 0 ? '최근 세션 이어가기 · ' : ''}${esc(s.title.slice(0, 40))} (${rel(s.updatedAt)})</option>`).join('');
  const known = det.sessions.some((s) => s.id === chat.sessionId);
  const curOpt = chat.sessionId && chat.sessionId !== 'new' && !known ? `<option value="${esc(chat.sessionId)}" selected>방금 은똥에서 한 대화 이어가기</option>` : '';
  return `<div class="dfoot">
    <div class="runopts">
      <select id="selSession" title="어느 대화를 이어갈지">${curOpt}${sessOpts}<option value="new" ${chat.sessionId === 'new' ? 'selected' : ''}>＋ 새 세션으로 시작</option></select>
      <select id="selMode" title="Claude 가 할 수 있는 작업 범위">${Object.entries(MODES).map(([k, l]) => `<option value="${k}" ${mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <div class="chips">${QUICK.map(([l], i) => `<button data-quick="${i}">${l}</button>`).join('')}</div>
    <div class="composer">
      <textarea id="prompt" placeholder="이 폴더에서 Claude 에게 이어서 시킬 일을 적으세요 (Ctrl+Enter 보내기)">${esc(chat.draft || '')}</textarea>
      ${chat.running ? '<button class="btn danger" data-act="stop">중지</button>' : '<button class="btn primary" data-act="send">보내기</button>'}
    </div>
    <div class="footbtns">
      <button class="btn" data-act="terminal" title="새 터미널 창에서 Claude Code 를 이 세션으로 엽니다">⌨ 터미널에서 이어서</button>
      <button class="btn" data-act="folder">📂 폴더 열기</button>
      <button class="btn ghost" data-act="copycmd">명령 복사</button>
    </div>
  </div>`;
}

async function renderDrawerBody() {
  const body = $('#dbody');
  if (!body || !S.detail) return;
  const det = S.detail;
  const it = S.items.get(det.item.key) || det.item;
  if (S.dtab === 'status') {
    body.innerHTML = det.statusMd
      ? `<div class="md">${md(det.statusMd)}</div>`
      : `<div class="callout"><b>STATUS.md 가 아직 없어요.</b><br>작업현황 파일이 있으면 진척도·다음 할 일이 업무 트리에 자동으로 표시됩니다.<br><br>
         아래 “이어서 작업” 탭에서 <b>STATUS.md 갱신</b> 버튼을 누르면 Claude 가 지금까지의 작업을 정리해 만들어 줘요.</div>`;
    body.insertAdjacentHTML('beforeend', `<h2>메모</h2><textarea class="nextin" data-field="note" rows="4" placeholder="이 업무에 대한 개인 메모">${esc(it.meta.note || '')}</textarea>`);
    return;
  }
  if (S.dtab === 'sessions') {
    body.innerHTML = det.sessions.length
      ? `<div class="slist">${det.sessions.map((s) => `<button class="sitem ${chatOf(it.key).sessionId === s.id ? 'on' : ''}" data-session="${s.id}">
          <b>${esc(s.title)}</b><small>${fmtDate(s.startedAt)} ~ ${rel(s.updatedAt)} · 요청 ${s.turns}회${s.branch && s.branch !== 'HEAD' ? ' · ' + esc(s.branch) : ''}</small>
          ${s.lastPrompt ? `<p>마지막 요청: ${esc(s.lastPrompt)}</p>` : ''}</button>`).join('')}</div>
         <p class="faint small">세션을 고르면 “이어서 작업” 탭에서 그 대화를 이어갑니다.</p>`
      : '<div class="empty">이 폴더에서 Claude Code 로 작업한 기록이 없어요.</div>';
    return;
  }
  if (S.dtab === 'rel') return renderRelTab(body, it);
  if (S.dtab === 'files') {
    body.innerHTML = det.files.length
      ? `<table class="flist">${det.files.map((f) => `<tr><td>${esc(f.name)}</td><td>${fmtSize(f.size)}</td><td>${rel(f.mtime)}</td></tr>`).join('')}</table>
         ${det.subdirs.length ? `<p class="small muted">하위 폴더: ${det.subdirs.map(esc).join(', ')}</p>` : ''}`
      : '<div class="empty">파일이 없어요.</div>';
    return;
  }
  // 이어서 작업
  const chat = chatOf(it.key);
  if (!chat.log.length && chat.sessionId && chat.sessionId !== 'new' && chat.previewFor !== chat.sessionId) {
    body.innerHTML = '<span class="spin"></span> 이전 대화를 불러오는 중…';
    try {
      const r = await api(`/api/conversation?key=${encodeURIComponent(it.key)}&session=${chat.sessionId}&limit=24`);
      chat.preview = r.messages;
    } catch { chat.preview = []; }
    chat.previewFor = chat.sessionId;
  }
  drawChat();
}

function drawChat() {
  const body = $('#dbody');
  if (!body || S.dtab !== 'work' || !S.detail) return;
  const it = S.items.get(S.detail.item.key) || S.detail.item;
  const chat = chatOf(it.key);
  const parts = [];
  const prev = chat.sessionId !== 'new' && chat.previewFor === chat.sessionId ? chat.preview || [] : [];
  if (prev.length) {
    parts.push('<div class="divider">이전 대화 (최근 기록)</div>');
    prev.forEach((m) => parts.push(msgHtml(m)));
  } else if (!chat.log.length) {
    parts.push(`<div class="callout">${chat.sessionId === 'new' ? '새 세션으로 시작합니다.' : '대화 기록을 찾지 못했어요.'}
      ${it.summary ? `<br><br><b>현재 상태</b><br>${esc(it.summary)}` : ''}${it.next ? `<br><b>다음 할 일</b><br>${esc(it.next)}` : ''}
      <br><br>아래에 요청을 적거나 빠른 버튼을 눌러 보세요. Claude Code 가 <code>${esc(it.path)}</code> 폴더에서 실행됩니다.</div>`);
  }
  if (chat.log.length) {
    parts.push('<div class="divider">은똥에서 보낸 요청</div>');
    chat.log.forEach((m) => parts.push(msgHtml(m)));
  }
  if (chat.running) parts.push('<div class="msg sys"><span class="spin"></span> Claude 가 작업 중이에요…</div>');
  body.innerHTML = `<div class="chat">${parts.join('')}</div>`;
  body.scrollTop = body.scrollHeight;
}

function msgHtml(m) {
  if (m.role === 'tool') return `<div class="msg tool">🔧 ${esc(m.name)}${m.text ? ' · ' + esc(m.text) : ''}</div>`;
  return `<div class="msg ${m.role}">${esc(m.text)}</div>`;
}

// ---------- 실행 ----------
async function sendPrompt(text) {
  const it = S.items.get(S.detail.item.key) || S.detail.item;
  const chat = chatOf(it.key);
  const prompt = (text || $('#prompt').value).trim();
  if (!prompt || chat.running) return;
  chat.mode = $('#selMode').value;
  chat.sessionId = $('#selSession').value;
  if (chat.mode === 'bypassPermissions' && !confirm('모든 권한 허용 모드는 Claude 가 묻지 않고 명령을 실행합니다. 계속할까요?')) return;
  chat.draft = '';
  chat.log.push({ role: 'user', text: prompt });
  chat.running = true;
  renderDrawer();
  let runId;
  try {
    ({ runId } = await api('/api/run', { key: it.key, prompt, sessionId: chat.sessionId, mode: chat.mode }));
  } catch (e) {
    chat.log.push({ role: 'err', text: e.message });
    chat.running = false;
    return renderDrawer();
  }
  chat.runId = runId;
  const es = new EventSource('/api/run/stream?id=' + runId);
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    handleEvent(chat, ev);
    if (ev.type === 'eunddong_exit') {
      es.close();
      chat.running = false;
      if (ev.sessionId) {
        chat.sessionId = ev.sessionId; // 다음 요청은 같은 세션을 이어간다
        chat.previewFor = ev.sessionId; // 미리보기는 다시 읽지 않음 (log 에 이미 있음)
      }
      if (S.detail && S.detail.item.key === it.key) {
        load().then(() => api('/api/item?key=' + encodeURIComponent(it.key)).then((d) => { if (S.detail && S.detail.item.key === it.key) { S.detail = d; renderDrawer(); } }));
      }
    }
    if (S.detail && S.detail.item.key === it.key) drawChat();
  };
  es.onerror = () => { es.close(); if (chat.running) { chat.running = false; chat.log.push({ role: 'err', text: '실행 스트림이 끊겼어요. 새로고침 후 확인해 주세요.' }); renderDrawer(); } };
}

function handleEvent(chat, ev) {
  switch (ev.type) {
    case 'system':
      if (ev.subtype === 'init') chat.log.push({ role: 'sys', text: `세션 연결됨${ev.model ? ' · ' + ev.model : ''}` });
      break;
    case 'assistant':
      for (const b of (ev.message && ev.message.content) || []) {
        if (b.type === 'text' && b.text.trim()) chat.log.push({ role: 'assistant', text: b.text });
        else if (b.type === 'tool_use') {
          const i = b.input || {};
          chat.log.push({ role: 'tool', name: b.name, text: String(i.description || i.file_path || i.command || i.pattern || i.path || '').slice(0, 140) });
        }
      }
      break;
    case 'result': {
      const sec = ev.duration_ms ? (ev.duration_ms / 1000).toFixed(0) + '초' : '';
      const cost = ev.total_cost_usd ? ` · $${ev.total_cost_usd.toFixed(3)}` : '';
      if (ev.is_error) chat.log.push({ role: 'err', text: `오류로 끝났어요: ${ev.result || ev.subtype}` });
      else chat.log.push({ role: 'result', text: `✓ 완료 ${sec}${cost}` });
      if (ev.permission_denials && ev.permission_denials.length)
        chat.log.push({ role: 'err', text: `권한이 없어 건너뛴 작업 ${ev.permission_denials.length}건: ${ev.permission_denials.map((p) => p.tool_name).join(', ')} — 권한 모드를 바꾸거나 “터미널에서 이어서”로 직접 승인하세요.` });
      break;
    }
    case 'eunddong_error':
      chat.log.push({ role: 'err', text: ev.message });
      if (/No conversation found/i.test(ev.message)) chat.log.push({ role: 'sys', text: '이 세션 기록을 찾지 못했어요. 위 선택 상자에서 “새 세션으로 시작”을 고르고 다시 보내 주세요.' });
      break;
    case 'eunddong_stdout': chat.log.push({ role: 'sys', text: ev.text }); break;
    case 'eunddong_exit': if (ev.code) chat.log.push({ role: 'sys', text: `종료 코드 ${ev.code}` }); break;
  }
}

// ---------- 메타 저장 ----------
async function saveMeta(key, patch) {
  try {
    await api('/api/meta', { key, patch });
    await load();
    if (S.detail && S.detail.item.key === key) {
      S.detail.item = S.items.get(key) || S.detail.item;
      const focus = document.activeElement && document.activeElement.dataset.field;
      const bodyScroll = $('#dbody') ? $('#dbody').scrollTop : 0;
      const draft = $('#prompt') ? $('#prompt').value : null;
      if (draft !== null) chatOf(key).draft = draft;
      renderDrawer();
      if ($('#dbody')) $('#dbody').scrollTop = bodyScroll;
      if (focus) { const el = $(`[data-field="${focus}"]`); if (el && el.tagName !== 'SELECT') el.focus(); }
    }
  } catch (e) { toast(e.message); }
}

// ---------- 대화상자 ----------
function settingsDialog() {
  const c = S.data.config;
  const dlg = $('#dlg');
  const rootRow = (r = {}) => `<div class="rootrow"><input name="rp" placeholder="폴더 경로 예) C:\\Users\\나\\Documents\\업무" value="${esc(r.path || '')}"><input name="rl" placeholder="표시 이름" value="${esc(r.label || '')}"><button type="button" class="btn ghost" data-rm>✕</button></div>`;
  dlg.innerHTML = `<form method="dialog">
    <h3>⚙ 은똥 설정</h3>
    <label>업무 루트 폴더 <span class="faint small">— 이 폴더 아래 구조가 업무 트리가 됩니다 (PARA 구조 추천: 01_프로젝트 / 02_영역 / 03_자료 / 04_보관)</span></label>
    <div id="roots">${(c.roots.length ? c.roots : [{}]).map(rootRow).join('')}</div>
    <button type="button" class="btn" id="addRoot">＋ 폴더 추가</button>
    <div class="row">
      <label>탐색 깊이<input name="scanDepth" type="number" min="0" max="6" value="${c.scanDepth}"></label>
      <label>“진행중” 기준(일)<input name="activeDays" type="number" min="0" value="${c.activeDays}"></label>
      <label>“멈춤” 기준(일)<input name="idleDays" type="number" min="0" value="${c.idleDays}"></label>
    </div>
    <div class="row">
      <label>Claude 실행 명령<input name="claudeCommand" value="${esc(c.claudeCommand)}"></label>
      <label>기본 권한 모드<select name="defaultPermissionMode">${Object.entries(MODES).map(([k, l]) => `<option value="${k}" ${c.defaultPermissionMode === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" name="showOutsideRoots" ${c.showOutsideRoots ? 'checked' : ''}> 루트 밖의 Claude 작업 폴더도 보기</label>
      <label>화면 테마<select name="theme"><option value="">시스템 설정</option><option value="light">밝게</option><option value="dark">어둡게</option></select></label>
    </div>
    <p class="faint small">Claude 기록 위치: ${esc(c.claudeProjectsDir)}<br>설정 파일: ${esc(c.configPath)}</p>
    <div class="acts"><button class="btn" value="cancel">취소</button><button class="btn primary" value="ok" id="saveCfg">저장</button></div>
  </form>`;
  dlg.querySelector('[name=theme]').value = safeGet('eunddong.theme') || '';
  $('#addRoot', dlg).onclick = () => $('#roots', dlg).insertAdjacentHTML('beforeend', rootRow());
  $('#roots', dlg).onclick = (e) => { if (e.target.matches('[data-rm]')) e.target.parentElement.remove(); };
  $('#saveCfg', dlg).onclick = async (e) => {
    e.preventDefault();
    const f = dlg.querySelector('form');
    const roots = $$('.rootrow', dlg).map((r) => ({ path: r.querySelector('[name=rp]').value.trim(), label: r.querySelector('[name=rl]').value.trim() })).filter((r) => r.path);
    const th = f.theme.value;
    safeSet('eunddong.theme', th);
    if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
    try {
      await api('/api/config', { roots, scanDepth: f.scanDepth.value, activeDays: f.activeDays.value, idleDays: f.idleDays.value, claudeCommand: f.claudeCommand.value, defaultPermissionMode: f.defaultPermissionMode.value, showOutsideRoots: f.showOutsideRoots.checked });
      dlg.close();
      toast('설정을 저장했어요');
      S.expanded.clear();
      await load(true);
    } catch (err) { toast(err.message); }
  };
  dlg.showModal();
}

function newItemDialog() {
  const c = S.data.config;
  if (!c.roots.length) { toast('먼저 설정에서 업무 루트 폴더를 등록해 주세요'); return settingsDialog(); }
  const parents = [];
  (function walk(list, depth) {
    for (const n of list) {
      if (n.synthetic) continue;
      if (n.isRoot || !n.item) parents.push({ key: n.key, label: '　'.repeat(depth) + (n.isRoot ? '🗂 ' : '📁 ') + n.name });
      walk(n.children || [], depth + 1);
    }
  })(S.data.tree, 0);
  const dlg = $('#dlg');
  dlg.innerHTML = `<form method="dialog">
    <h3>＋ 새 업무 만들기</h3>
    <p class="muted small" style="margin:0">폴더와 함께 STATUS.md(작업현황), CLAUDE.md(작업 지침)가 만들어져서 Claude 가 현황을 꾸준히 기록합니다.</p>
    <label>위치<select name="parent">${parents.map((p) => `<option value="${esc(p.key)}">${esc(p.label)}</option>`).join('')}</select></label>
    <label>업무 이름 (폴더 이름)<input name="name" required placeholder="예) 2026-12 행정위원회 안건" maxlength="80"></label>
    <div class="row"><label>영역<input name="area" placeholder="예) 행정위원회"></label><label>마감<input name="due" type="date"></label></div>
    <label>목표 한 줄<input name="goal" placeholder="예) 12월 행정위원회 안건 6건 취합 및 회의록 작성"></label>
    <div class="acts"><button class="btn" value="cancel">취소</button><button class="btn primary" id="mk">만들기</button></div>
  </form>`;
  $('#mk', dlg).onclick = async (e) => {
    e.preventDefault();
    const f = dlg.querySelector('form');
    try {
      const r = await api('/api/create', { parentKey: f.parent.value, name: f.name.value, area: f.area.value, due: f.due.value, goal: f.goal.value });
      dlg.close();
      await load(true);
      toast('새 업무를 만들었어요');
      openItem(r.key, 'work');
    } catch (err) { toast(err.message); }
  };
  dlg.showModal();
}

// ---------- 간단 마크다운 ----------
function md(src) {
  const lines = src.replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, (m) => '```\n' + m.replace(/^---\r?\n|---\r?\n?$/g, '') + '```\n').split(/\r?\n/);
  let html = '', inList = false, inCode = false, inTable = false;
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const closeAll = () => { if (inList) { html += '</ul>'; inList = false; } if (inTable) { html += '</table>'; inTable = false; } };
  for (const line of lines) {
    if (line.startsWith('```')) { closeAll(); html += inCode ? '</pre>' : '<pre>'; inCode = !inCode; continue; }
    if (inCode) { html += esc(line) + '\n'; continue; }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { closeAll(); html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; }
    else if ((m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)/))) { if (!inList) { html += '<ul>'; inList = true; } html += `<li class="task">${m[1] === ' ' ? '☐' : '☑'} ${inline(m[2])}</li>`; }
    else if ((m = line.match(/^\s*[-*]\s+(.*)/))) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(m[1])}</li>`; }
    else if (/^\s*\|/.test(line)) { if (/^\s*\|[\s:-|]+\|\s*$/.test(line)) continue; if (!inTable) { closeAll(); html += '<table>'; inTable = true; } html += '<tr>' + line.trim().replace(/^\||\|$/g, '').split('|').map((c) => `<td>${inline(c.trim())}</td>`).join('') + '</tr>'; }
    else if (line.trim()) { closeAll(); html += `<p>${inline(line)}</p>`; }
    else closeAll();
  }
  closeAll();
  if (inCode) html += '</pre>';
  return html;
}

// ---------- 관계 분석 (온톨로지) ----------
const OCLASS = {
  Task: { label: '업무', icon: '■' },
  Concept: { label: '주제', icon: '●' },
  Org: { label: '기관·부서', icon: '◆' },
  Regulation: { label: '규정', icon: '§' },
  Area: { label: '영역', icon: '▣' },
  Document: { label: '문서', icon: '▤' },
};
const OPRED = {
  dependsOn: '선행업무', relatedTo: '연관업무', about: '주제', involves: '관련기관', governedBy: '근거규정', produces: '산출물', partOf: '소속', docType: '문서유형',
};
const OSRC = { folder: '폴더', file: '파일', text: '내용 추출', status: 'STATUS.md', manual: '직접 지정', inferred: '추론' };
const LINKABLE = ['dependsOn', 'relatedTo', 'governedBy', 'involves', 'about'];
Object.assign(S, { onto: null, ontoAt: null, ontoSel: null, ontoShow: new Set(['Task', 'Concept', 'Org', 'Regulation']), ontoInferred: true, ontoPos: new Map(), ontoTf: null });

async function loadOnto(force) {
  if (!force && S.onto && S.ontoAt === S.data.generatedAt) return S.onto;
  S.onto = await api('/api/ontology');
  S.ontoAt = S.data.generatedAt;
  S.ontoIdx = new Map(S.onto.nodes.map((n) => [n.id, n]));
  return S.onto;
}
const olabel = (id) => (S.ontoIdx.get(id) || { label: id }).label;

async function renderOnto(v) {
  if (!S.onto || S.ontoAt !== S.data.generatedAt) {
    v.innerHTML = '<div class="empty"><span class="spin"></span> 업무 관계를 분석하는 중…</div>';
    try { await loadOnto(true); } catch (e) { v.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    if (S.view !== 'onto') return;
  }
  const g = S.onto, A = g.analysis;
  const vis = (id) => {
    const n = S.ontoIdx.get(id);
    if (!n || !S.ontoShow.has(n.type)) return false;
    if (n.type === 'Task') { const it = S.items.get(id); return it ? visible(it) : false; }
    return true;
  };
  const edges = g.edges.filter((e) => vis(e.s) && vis(e.o) && (S.ontoInferred || !(e.sources.length === 1 && e.sources[0] === 'inferred')));
  const used = new Set(edges.flatMap((e) => [e.s, e.o]));
  const nodes = g.nodes.filter((n) => vis(n.id) && (n.type === 'Task' || used.has(n.id)));
  const chip = (t) => `<button class="ochip ${S.ontoShow.has(t) ? 'on' : ''}" data-ofilter="${t}"><i class="oc-${t}">${OCLASS[t].icon}</i>${OCLASS[t].label} <small>${A.counts[t] || 0}</small></button>`;

  v.innerHTML = `<div class="onto">
    <div class="ograph">
      <div class="otools">${Object.keys(OCLASS).map(chip).join('')}
        <label class="chk"><input type="checkbox" id="oinf" ${S.ontoInferred ? 'checked' : ''}> 추론 관계</label></div>
      <div class="mapwrap owrap"><svg id="osvg"><defs>
        <marker id="arr" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="oarrow"/></marker></defs><g id="oview"></g></svg>
        <div class="mapctl"><button class="icon" data-ozoom="fit" title="화면 맞춤">⤢</button><button class="icon" data-ozoom="relayout" title="다시 배치">↻</button></div>
        <div class="maplegend"><span><i class="oline dep"></i>선행업무</span><span><i class="oline rel"></i>연관업무</span><span><i class="oline inf"></i>추론</span><span><i class="oline etc"></i>주제·기관·규정</span><span>· 노드를 끌어 옮길 수 있어요</span></div>
      </div>
    </div>
    <aside class="oside" id="oside">${S.ontoSel && S.ontoIdx.has(S.ontoSel) ? nodeDetail(S.ontoSel) : insights()}</aside>
  </div>`;
  drawGraph(nodes, edges);
}

function insights() {
  const A = S.onto.analysis;
  const it = (k) => S.items.get(k);
  const tlink = (k) => `<a href="#" data-onode="${esc(k)}">${esc(olabel(k))}</a>`;
  const bars = (list, type) => {
    const max = Math.max(1, ...list.map((x) => x.tasks));
    return list.length ? list.map((x) => `<div class="obar" data-onode="${esc(x.id)}"><span>${esc(x.label)}</span><b style="--w:${(x.tasks / max) * 100}%" class="oc-${type}"></b><small>${x.tasks}${x.live !== x.tasks ? ` (진행 ${x.live})` : ''}</small></div>`).join('') : '<p class="faint small">없음</p>';
  };
  const lvl = { high: '높음', mid: '보통', low: '낮음' };
  return `
    <h3 class="otitle">업무 관계 분석</h3>
    <p class="muted small">업무 ${A.counts.Task}개 · 주제 ${A.counts.Concept} · 기관 ${A.counts.Org} · 규정 ${A.counts.Regulation} · 문서 ${A.counts.Document} · 관계 ${A.edgeCount}개</p>
    <h4>⚠ 선행업무 막힘 위험 <span class="count">${A.risks.length}</span></h4>
    ${A.risks.length ? A.risks.map((r) => `<div class="orisk r-${r.level}">${tlink(r.task)} 은(는) ${tlink(r.blocker)} 이(가) 끝나야 진행 가능
      <small>위험 ${lvl[r.level]}${r.due ? ' · 마감 ' + r.due : ''} · 선행업무 상태: ${STATUS[r.blockerStatus] ? STATUS[r.blockerStatus].label : r.blockerStatus}</small></div>`).join('') : '<p class="faint small">선행 관계가 걸린 업무가 없어요. 업무 패널의 “관계” 탭이나 STATUS.md의 <code>선행:</code> 으로 지정할 수 있어요.</p>'}
    ${A.bottlenecks.length ? `<h4>⏳ 병목 업무</h4>${A.bottlenecks.map((b) => `<div class="small">${tlink(b.key)} — 이 업무를 기다리는 업무 ${b.waiting}개</div>`).join('')}` : ''}
    <h4>🔗 업무 묶음 <span class="count">${A.clusters.length}</span></h4>
    ${A.clusters.length ? A.clusters.map((c) => `<div class="ocluster"><b>${esc(c.name)}</b> <small class="faint">${c.tasks.length}개</small><div>${c.tasks.map((k) => `<span class="dot st-${(it(k) || {}).status}"></span>${tlink(k)}`).join(' ')}</div></div>`).join('') : '<p class="faint small">서로 이어진 업무가 아직 없어요.</p>'}
    <h4>🏷 핵심 주제</h4>${bars(A.concepts, 'Concept')}
    <h4>🏢 관련 기관·부서</h4>${bars(A.orgs, 'Org')}
    <h4>📜 근거 규정</h4>${bars(A.regulations, 'Regulation')}
    ${A.central.length ? `<h4>⭐ 연결 중심 업무</h4><p class="faint small">다른 업무와 가장 많이 엮인 업무 — 일정이 밀리면 영향이 커요.</p>${A.central.slice(0, 5).map((c) => `<div class="small">${tlink(c.key)} — 연결 ${c.links}</div>`).join('')}` : ''}
    ${A.isolated.length ? `<h4>🧩 홀로 떨어진 업무 <span class="count">${A.isolated.length}</span></h4><p class="small">${A.isolated.map(tlink).join(', ')}</p>` : ''}
    ${A.unclassified.length ? `<h4>❔ 주제를 못 찾은 업무</h4><p class="small">${A.unclassified.map(tlink).join(', ')}<br><span class="faint">“관계” 탭에서 주제를 직접 붙여 주세요.</span></p>` : ''}
    ${A.unresolved.length ? `<h4>⚠ 찾지 못한 업무 이름</h4>${A.unresolved.map((u) => `<div class="small">${tlink(u.s)} → ${OPRED[u.p]}: “${esc(u.o)}”</div>`).join('')}` : ''}
    <div class="oexport"><a class="btn" href="/api/ontology.ttl" download>⬇ 온톨로지 내보내기 (.ttl)</a>
    <p class="faint small">RDF/OWL 표준(Turtle) 형식이라 Protégé 같은 온톨로지 도구에서 열 수 있어요.</p></div>`;
}

function triplesOf(id) {
  const out = [], inc = [];
  for (const e of S.onto.edges) {
    if (e.s === id) out.push(e);
    else if (e.o === id) inc.push(e);
  }
  return { out, inc };
}
const srcBadge = (e) => e.sources.map((s) => `<span class="osrc s-${s}">${OSRC[s] || s}</span>`).join('');

function nodeDetail(id) {
  const n = S.ontoIdx.get(id);
  const { out, inc } = triplesOf(id);
  const row = (e, dir) => {
    const other = dir === 'out' ? e.o : e.s;
    const on = S.ontoIdx.get(other);
    return `<div class="otriple"><span class="opred">${dir === 'in' && e.p !== 'relatedTo' ? '← ' : ''}${OPRED[e.p]}</span>
      <a href="#" data-onode="${esc(other)}"><i class="oc-${on.type}">${OCLASS[on.type].icon}</i> ${esc(on.label)}</a>${srcBadge(e)}${e.reason ? `<small class="faint"> ${esc(e.reason)}</small>` : ''}</div>`;
  };
  const it = n.type === 'Task' ? S.items.get(id) : null;
  return `<button class="btn ghost small" data-onode="">← 전체 분석으로</button>
    <h3 class="otitle"><i class="oc-${n.type}">${OCLASS[n.type].icon}</i> ${esc(n.label)}</h3>
    <p class="muted small">${OCLASS[n.type].label}${it ? ' · ' + pill(it) : ''}</p>
    ${it ? `<button class="btn primary" data-open="${esc(id)}">이 업무 열기 · 이어서 작업</button>` : ''}
    <h4>관계 ${out.length + inc.length}개</h4>
    ${out.map((e) => row(e, 'out')).join('')}${inc.map((e) => row(e, 'in')).join('')}
    ${n.type !== 'Task' ? `<p class="faint small">이 ${OCLASS[n.type].label}과(와) 연결된 업무 ${inc.filter((e) => S.ontoIdx.get(e.s).type === 'Task').length}개</p>` : ''}`;
}

function drawGraph(nodes, edges) {
  const svg = $('#osvg'), view = $('#oview');
  if (!svg) return;
  const deg = new Map();
  edges.forEach((e) => { deg.set(e.s, (deg.get(e.s) || 0) + 1); deg.set(e.o, (deg.get(e.o) || 0) + 1); });
  const P = S.ontoPos;
  const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  const fresh = nodes.filter((n) => !P.has(n.id));
  nodes.forEach((n) => { if (!P.has(n.id)) { const h = hash(n.id); P.set(n.id, { x: (h % 1000) / 2, y: ((h >> 10) % 1000) / 2 }); } });
  if (fresh.length) layout(nodes, edges, fresh.length === nodes.length ? 400 : 150);

  const sel = S.ontoSel;
  const nb = new Set(sel ? [sel, ...edges.filter((e) => e.s === sel || e.o === sel).flatMap((e) => [e.s, e.o])] : []);
  const r = (n) => (n.type === 'Task' ? 0 : 6 + Math.min(10, (deg.get(n.id) || 0) * 1.6));
  const eh = edges.map((e) => {
    const a = P.get(e.s), b = P.get(e.o);
    const inf = e.sources.length === 1 && e.sources[0] === 'inferred';
    const cls = e.p === 'dependsOn' ? 'dep' : e.p === 'relatedTo' ? (inf ? 'inf' : 'rel') : 'etc';
    const dim = sel && !(e.s === sel || e.o === sel) ? ' dim' : '';
    return `<line class="oedge ${cls}${dim}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" ${e.p === 'dependsOn' ? 'marker-end="url(#arr)"' : ''}><title>${esc(olabel(e.s))} —${OPRED[e.p]}→ ${esc(olabel(e.o))}${e.reason ? '\n' + esc(e.reason) : ''}</title></line>`;
  }).join('');
  const nh = nodes.map((n) => {
    const p = P.get(n.id);
    const dim = sel && !nb.has(n.id) ? ' dim' : '';
    const lab = n.label.length > 14 ? n.label.slice(0, 13) + '…' : n.label;
    if (n.type === 'Task') {
      const it = S.items.get(n.id);
      const w = Math.max(70, lab.length * 12 + 18);
      return `<g class="onode task${sel === n.id ? ' sel' : ''}${dim}" data-onode="${esc(n.id)}" transform="translate(${p.x},${p.y})">
        <rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="7" style="stroke:var(--s-${it ? it.status : 'new'})"/><text text-anchor="middle" y="4.5">${esc(lab)}</text><title>${esc(n.label)}</title></g>`;
    }
    const rr = r(n);
    return `<g class="onode${sel === n.id ? ' sel' : ''}${dim}" data-onode="${esc(n.id)}" transform="translate(${p.x},${p.y})">
      <circle r="${rr}" class="oc-${n.type}"/><text class="olab" y="${rr + 12}" text-anchor="middle">${esc(lab)}</text><title>${OCLASS[n.type].label}: ${esc(n.label)}</title></g>`;
  }).join('');
  view.innerHTML = eh + nh;

  // 화면 맞춤·이동·확대·노드 끌기
  const bounds = () => {
    const xs = nodes.map((n) => P.get(n.id).x), ys = nodes.map((n) => P.get(n.id).y);
    return { x0: Math.min(...xs) - 80, y0: Math.min(...ys) - 40, x1: Math.max(...xs) + 80, y1: Math.max(...ys) + 40 };
  };
  const fit = () => {
    if (!nodes.length) return (S.ontoTf = { k: 1, x: 0, y: 0 });
    const b = bounds(), rc = svg.getBoundingClientRect();
    const k = Math.min(1.4, rc.width / (b.x1 - b.x0), rc.height / (b.y1 - b.y0));
    S.ontoTf = { k, x: (rc.width - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (rc.height - (b.y1 - b.y0) * k) / 2 - b.y0 * k };
  };
  if (!S.ontoTf) fit();
  const apply = () => view.setAttribute('transform', `translate(${S.ontoTf.x},${S.ontoTf.y}) scale(${S.ontoTf.k})`);
  apply();
  let drag = null;
  svg.onpointerdown = (e) => {
    const g = e.target.closest('.onode');
    if (g) drag = { id: g.dataset.onode, moved: false, sx: e.clientX, sy: e.clientY };
    else drag = { pan: true, x: e.clientX - S.ontoTf.x, y: e.clientY - S.ontoTf.y };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (!drag) return;
    if (drag.pan) { S.ontoTf.x = e.clientX - drag.x; S.ontoTf.y = e.clientY - drag.y; return apply(); }
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
    if (!drag.moved) return;
    const rc = svg.getBoundingClientRect();
    P.set(drag.id, { x: (e.clientX - rc.left - S.ontoTf.x) / S.ontoTf.k, y: (e.clientY - rc.top - S.ontoTf.y) / S.ontoTf.k });
    drawGraph(nodes, edges);
  };
  svg.onpointerup = (e) => {
    if (drag && drag.id !== undefined && !drag.moved) selectOnto(drag.id);
    drag = null;
  };
  svg.onwheel = (e) => {
    e.preventDefault();
    const rc = svg.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top, t = S.ontoTf;
    const k = Math.max(0.2, Math.min(3, t.k * (e.deltaY < 0 ? 1.1 : 0.9)));
    t.x = mx - ((mx - t.x) * k) / t.k; t.y = my - ((my - t.y) * k) / t.k; t.k = k; apply();
  };
  $$('[data-ozoom]').forEach((b) => (b.onclick = () => {
    if (b.dataset.ozoom === 'relayout') { nodes.forEach((n) => P.delete(n.id)); S.ontoTf = null; return drawGraph(nodes, edges); }
    fit(); apply();
  }));
}

// 힘 기반 배치: 관계가 있는 노드는 가깝게, 나머지는 서로 밀어낸다
function layout(nodes, edges, iters) {
  const P = S.ontoPos, ids = nodes.map((n) => n.id), idx = new Map(ids.map((id, i) => [id, i]));
  const pos = ids.map((id) => ({ ...P.get(id), vx: 0, vy: 0, task: S.ontoIdx.get(id).type === 'Task' }));
  const links = edges.map((e) => [idx.get(e.s), idx.get(e.o), e.p === 'dependsOn' || e.p === 'relatedTo' ? 150 : 95]);
  for (let it = 0; it < iters; it++) {
    const alpha = 1 - it / iters;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        let dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y;
        let d2 = dx * dx + dy * dy || 0.01;
        if (d2 > 250000) continue;
        const f = ((pos[i].task && pos[j].task ? 5200 : 2600) / d2) * alpha;
        const d = Math.sqrt(d2);
        dx /= d; dy /= d;
        pos[i].vx -= dx * f; pos[i].vy -= dy * f; pos[j].vx += dx * f; pos[j].vy += dy * f;
      }
    }
    for (const [a, b, len] of links) {
      const dx = pos[b].x - pos[a].x, dy = pos[b].y - pos[a].y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = ((d - len) / d) * 0.06 * alpha;
      pos[a].vx += dx * f; pos[a].vy += dy * f; pos[b].vx -= dx * f; pos[b].vy -= dy * f;
    }
    for (const p of pos) {
      p.vx -= p.x * 0.004 * alpha; p.vy -= p.y * 0.004 * alpha;
      p.x += Math.max(-30, Math.min(30, p.vx)); p.y += Math.max(-30, Math.min(30, p.vy));
      p.vx *= 0.6; p.vy *= 0.6;
    }
  }
  ids.forEach((id, i) => P.set(id, { x: Math.round(pos[i].x), y: Math.round(pos[i].y) }));
}

function selectOnto(id) {
  S.ontoSel = id || null;
  if (S.view === 'onto') render();
}

// 업무 패널의 "관계" 탭
async function renderRelTab(body, it) {
  body.innerHTML = '<span class="spin"></span> 관계를 불러오는 중…';
  try { await loadOnto(); } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!S.ontoIdx.has(it.key)) { body.innerHTML = '<div class="empty">숨긴 업무라 관계 분석에서 빠져 있어요.</div>'; return; }
  const { out, inc } = triplesOf(it.key);
  const manual = new Set((it.meta.links || []).map((l) => l.p + '|' + l.o));
  const group = {};
  for (const e of out) (group[e.p] = group[e.p] || []).push([e, e.o, 'out']);
  for (const e of inc) (group[e.p === 'dependsOn' ? 'dependedBy' : e.p] = group[e.p === 'dependsOn' ? 'dependedBy' : e.p] || []).push([e, e.s, 'in']);
  const order = ['dependsOn', 'dependedBy', 'relatedTo', 'governedBy', 'involves', 'about', 'partOf', 'produces'];
  const title = { ...OPRED, dependedBy: '이 업무를 기다리는 업무' };
  const html = order.filter((p) => group[p]).map((p) => `<h4>${title[p]} <span class="count">${group[p].length}</span></h4>` + group[p].map(([e, other, dir]) => {
    const on = S.ontoIdx.get(other);
    const ref = on.type === 'Task' ? (S.items.get(other) || {}).name : on.label;
    const removable = dir === 'out' && e.sources.includes('manual') && LINKABLE.includes(e.p);
    const mk = [...manual].find((m) => m.startsWith(e.p + '|') && (m.slice(e.p.length + 1) === ref || m.slice(e.p.length + 1) === other || m.slice(e.p.length + 1) === on.label));
    return `<div class="otriple"><a href="#" data-${on.type === 'Task' ? 'open' : 'ogo'}="${esc(other)}"><i class="oc-${on.type}">${OCLASS[on.type].icon}</i> ${esc(on.label)}</a>${srcBadge(e)}${e.reason ? `<small class="faint"> ${esc(e.reason)}</small>` : ''}
      ${removable && mk ? `<button class="btn ghost small" data-unlink="${esc(mk)}" title="관계 삭제">✕</button>` : ''}</div>`;
  }).join('')).join('');
  const tasks = S.data.items.filter((x) => x.key !== it.key && !x.meta.hidden).map((x) => x.name);
  const labelsOf = (t) => S.onto.nodes.filter((n) => n.type === t).map((n) => n.label);
  body.innerHTML = `<div class="callout small">이 업무가 다른 업무·주제·기관·규정과 어떻게 이어져 있는지 보여 줘요. 자동으로 찾은 관계 외에 직접 추가할 수 있어요.</div>
    <div class="oadd">
      <select id="lp">${LINKABLE.map((p) => `<option value="${p}">${OPRED[p]}</option>`).join('')}</select>
      <input id="lo" list="lol" placeholder="대상 (업무 이름·주제·기관·규정)">
      <datalist id="lol"></datalist>
      <button class="btn primary" data-act="addlink">추가</button>
    </div>
    ${html || '<p class="faint small">아직 찾은 관계가 없어요.</p>'}
    <p class="faint small" style="margin-top:14px">STATUS.md 머리말에도 적을 수 있어요: <code>선행: 업무이름</code> <code>관련: 업무이름</code> <code>규정: 「학칙」</code> <code>기관: 기획처</code> <code>주제: 예산</code></p>`;
  const fill = () => {
    const p = $('#lp').value;
    const list = p === 'dependsOn' || p === 'relatedTo' ? tasks : labelsOf({ governedBy: 'Regulation', involves: 'Org', about: 'Concept' }[p]);
    $('#lol').innerHTML = list.map((x) => `<option value="${esc(x)}">`).join('');
  };
  $('#lp').onchange = fill;
  fill();
}

async function addLink(key, p, o, remove) {
  try {
    await api('/api/link', { key, p, o, remove });
    await load();
    await loadOnto(true);
    if (S.detail) { S.detail.item = S.items.get(key) || S.detail.item; renderDrawer(); }
    toast(remove ? '관계를 지웠어요' : '관계를 추가했어요');
  } catch (e) { toast(e.message); }
}

// ---------- 이벤트 ----------
document.addEventListener('click', async (e) => {
  const t = e.target;
  const on = t.closest('[data-onode]');
  if (on && !t.closest('#osvg')) { e.preventDefault(); return selectOnto(on.dataset.onode); }
  const ogo = t.closest('[data-ogo]');
  if (ogo) { e.preventDefault(); S.view = 'onto'; S.ontoSel = ogo.dataset.ogo; return render(); }
  const of = t.closest('[data-ofilter]');
  if (of) { const c = of.dataset.ofilter; S.ontoShow.has(c) ? S.ontoShow.delete(c) : S.ontoShow.add(c); S.ontoTf = null; return render(); }
  const ul = t.closest('[data-unlink]');
  if (ul && S.detail) { const [p, ...rest] = ul.dataset.unlink.split('|'); return addLink(S.detail.item.key, p, rest.join('|'), true); }
  const tog = t.closest('[data-toggle]');
  if (tog) {
    e.stopPropagation();
    const k = tog.dataset.toggle;
    S.expanded.has(k) ? S.expanded.delete(k) : S.expanded.add(k);
    safeSet('eunddong.expanded', JSON.stringify([...S.expanded]));
    return render();
  }
  const mt = t.closest('[data-mtoggle]');
  if (mt) { const k = mt.dataset.mtoggle; S.mapCollapsed.has(k) ? S.mapCollapsed.delete(k) : S.mapCollapsed.add(k); return render(); }
  const op = t.closest('[data-open]');
  if (op) return openItem(op.dataset.open);
  const go = t.closest('[data-go]');
  if (go) { S.view = go.dataset.go; safeSet('eunddong.view', S.view); return render(); }
  const tab = t.closest('.tabs button');
  if (tab) { S.view = tab.dataset.view; safeSet('eunddong.view', S.view); return render(); }
  const dt = t.closest('[data-dtab]');
  if (dt) { saveDraft(); S.dtab = dt.dataset.dtab; return renderDrawer(); }
  const st = t.closest('[data-status]');
  if (st && S.detail) return saveMeta(S.detail.item.key, { status: st.dataset.status });
  const ss = t.closest('[data-session]');
  if (ss && S.detail) { const c = chatOf(S.detail.item.key); c.sessionId = ss.dataset.session; c.log = []; c.previewFor = null; S.dtab = 'work'; return renderDrawer(); }
  const q = t.closest('[data-quick]');
  if (q) { const p = $('#prompt'); p.value = QUICK[q.dataset.quick][1]; p.focus(); return; }
  const cp = t.closest('[data-copy]');
  if (cp) { navigator.clipboard.writeText(cp.dataset.copy).then(() => toast('경로를 복사했어요')); return; }
  const act = t.closest('[data-act]');
  if (!act) return;
  const key = S.detail && S.detail.item.key;
  const chat = key && chatOf(key);
  switch (act.dataset.act) {
    case 'close': return closeDrawer();
    case 'settings': return settingsDialog();
    case 'pin': return saveMeta(key, { pinned: !S.items.get(key).meta.pinned });
    case 'rename': {
      const it = S.items.get(key);
      const name = prompt('트리에 표시할 이름 (비우면 폴더 이름)', it.meta.alias || it.name);
      if (name !== null) saveMeta(key, { alias: name.trim() });
      return;
    }
    case 'send': return sendPrompt();
    case 'addlink': {
      const o = $('#lo').value.trim();
      if (!o) return toast('대상을 입력해 주세요');
      return addLink(key, $('#lp').value, o);
    }
    case 'stop': if (chat.runId) await api('/api/run/stop', { id: chat.runId }); return;
    case 'folder': return api('/api/open', { key, what: 'folder' }).catch((err) => toast(err.message));
    case 'terminal':
    case 'copycmd': {
      const sid = $('#selSession') ? $('#selSession').value : chat.sessionId;
      try {
        const r = await api('/api/open', { key, what: act.dataset.act === 'terminal' ? 'terminal' : 'none', sessionId: sid });
        if (act.dataset.act === 'copycmd') { await navigator.clipboard.writeText(r.command); toast('명령을 복사했어요'); }
        else toast('새 터미널 창에서 Claude Code 를 열었어요');
      } catch (err) { toast(err.message); }
      return;
    }
  }
});

function saveDraft() {
  if (S.detail && $('#prompt')) chatOf(S.detail.item.key).draft = $('#prompt').value;
}

document.addEventListener('change', (e) => {
  const f = e.target.dataset.field;
  if (f && S.detail) return saveMeta(S.detail.item.key, { [f]: e.target.value });
  if (e.target.id === 'selSession' && S.detail) {
    saveDraft();
    const c = chatOf(S.detail.item.key);
    c.sessionId = e.target.value; c.log = []; c.previewFor = null;
    renderDrawerBody();
  }
  if (e.target.id === 'oinf') { S.ontoInferred = e.target.checked; return render(); }
  if (e.target.id === 'selMode' && S.detail) chatOf(S.detail.item.key).mode = e.target.value;
});

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'prompt' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendPrompt(); }
  else if (e.key === 'Escape' && !$('#dlg').open && S.detail && e.target.tagName !== 'TEXTAREA') closeDrawer();
  else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('#q').focus(); }
});

let qTimer;
$('#q').addEventListener('input', (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value.trim(); render(); }, 150); });
$('#showDone').addEventListener('change', (e) => { S.showDone = e.target.checked; render(); });
$('#btnRefresh').onclick = async () => { await load(true); toast('새로 읽어 왔어요'); };
$('#btnSettings').onclick = settingsDialog;
$('#btnNew').onclick = newItemDialog;
window.addEventListener('focus', () => { if (!Object.values(S.chats).some((c) => c.running)) load(); });
setInterval(() => { if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) load(); }, 60000);

load();

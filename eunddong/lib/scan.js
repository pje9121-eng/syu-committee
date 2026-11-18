'use strict';
// 업무 폴더와 Claude Code 대화 기록을 읽어 "업무 트리"를 만든다.
//  1) Claude Code 기록: ~/.claude/projects/<폴더>/<세션ID>.jsonl  → 폴더(cwd)별 세션 목록
//  2) 등록한 업무 루트 폴더를 scanDepth 깊이까지 탐색            → 폴더 구조
//  3) 각 폴더의 STATUS.md (작업현황 파일)                         → 상태/진척도/다음 할 일
//  4) 화면에서 직접 지정한 값(data/meta.json)                      → 최우선 적용
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const readline = require('readline');
const store = require('./store');

const IS_WIN = process.platform === 'win32';
const sessionCache = new Map(); // file -> { mtimeMs, size, data }

function keyOf(p) {
  let r = path.resolve(p).replace(/[\\/]+$/, '');
  if (IS_WIN) r = r.toLowerCase();
  return r || path.sep;
}

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!!rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

function clip(s, n) {
  if (!s) return s;
  s = String(s).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function textOf(content) {
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n');
  }
  return '';
}

function isNoise(t) {
  const s = t.trim();
  return (
    !s ||
    s.startsWith('<command-') ||
    s.startsWith('<local-command') ||
    s.startsWith('<system-reminder') ||
    s.startsWith('<bash-') ||
    s.startsWith('Caveat:') ||
    s.startsWith('[Request interrupted')
  );
}

async function readJsonl(file, onObj) {
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line || line[0] !== '{') continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    onObj(o);
  }
}

async function parseSession(file) {
  const st = await fsp.stat(file);
  const c = sessionCache.get(file);
  if (c && c.mtimeMs === st.mtimeMs && c.size === st.size) return c.data;

  const s = {
    id: path.basename(file, '.jsonl'),
    file,
    cwd: null,
    branch: null,
    title: null,
    firstPrompt: null,
    lastPrompt: null,
    lastReply: null,
    startedAt: null,
    updatedAt: null,
    turns: 0,
    tools: {},
  };
  let aiTitle = null, customTitle = null, summary = null;
  await readJsonl(file, (o) => {
    if (o.cwd && !s.cwd) s.cwd = o.cwd;
    if (o.gitBranch) s.branch = o.gitBranch;
    if (o.timestamp) {
      if (!s.startedAt) s.startedAt = o.timestamp;
      s.updatedAt = o.timestamp;
    }
    switch (o.type) {
      case 'summary': if (o.summary) summary = o.summary; break;
      case 'ai-title': if (o.aiTitle) aiTitle = o.aiTitle; break;
      case 'custom-title': if (o.customTitle) customTitle = o.customTitle; break;
      case 'user': {
        if (o.isSidechain || o.isMeta) break;
        const t = textOf(o.message && o.message.content);
        if (t && !isNoise(t)) {
          s.turns++;
          if (!s.firstPrompt) s.firstPrompt = clip(t, 300);
          s.lastPrompt = clip(t, 300);
        }
        break;
      }
      case 'assistant': {
        if (o.isSidechain) break;
        const content = (o.message && o.message.content) || [];
        const t = textOf(content);
        if (t.trim()) s.lastReply = clip(t, 600);
        if (Array.isArray(content)) for (const b of content) if (b && b.type === 'tool_use') s.tools[b.name] = (s.tools[b.name] || 0) + 1;
        break;
      }
    }
  });
  s.title = clip(customTitle || aiTitle || summary || s.firstPrompt || '(제목 없음)', 120);
  if (!s.updatedAt) s.updatedAt = st.mtime.toISOString();
  if (!s.startedAt) s.startedAt = s.updatedAt;
  sessionCache.set(file, { mtimeMs: st.mtimeMs, size: st.size, data: s });
  return s;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        try {
          out[idx] = await fn(items[idx]);
        } catch {
          out[idx] = null;
        }
      }
    })
  );
  return out;
}

async function scanClaude(projectsDir) {
  let dirs = [];
  try {
    dirs = await fsp.readdir(projectsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const dir = path.join(projectsDir, d.name);
    let ents = [];
    try {
      ents = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of ents) if (e.isFile() && e.name.endsWith('.jsonl')) files.push(path.join(dir, e.name));
  }
  const sessions = (await mapLimit(files, 8, parseSession)).filter(Boolean);
  // 대화가 하나도 없는 빈 세션(바로 종료한 경우)은 숨긴다
  return sessions.filter((s) => s.cwd && s.turns > 0);
}

// ---------- STATUS.md (작업현황 파일) ----------
const STATUS_WORDS = {
  진행중: 'active', 진행: 'active', active: 'active', doing: 'active',
  대기: 'waiting', 확인필요: 'waiting', '확인 필요': 'waiting', 보류: 'waiting', waiting: 'waiting', blocked: 'waiting',
  검토: 'review', 검토중: 'review', 결재: 'review', review: 'review',
  완료: 'done', done: 'done',
  보관: 'archived', archived: 'archived',
};
const PRIORITY_WORDS = { 높음: 'high', 상: 'high', high: 'high', 보통: 'normal', 중: 'normal', normal: 'normal', 낮음: 'low', 하: 'low', low: 'low' };

// STATUS.md 머리말에서 업무 간 관계를 직접 적을 수 있다 (온톨로지 관계로 사용)
const LINK_KEYS = {
  선행: 'dependsOn', 선행업무: 'dependsOn', depends: 'dependsOn', dependson: 'dependsOn',
  관련: 'relatedTo', 관련업무: 'relatedTo', related: 'relatedTo',
  규정: 'governedBy', 근거: 'governedBy', 근거규정: 'governedBy', regulation: 'governedBy',
  기관: 'involves', 부서: 'involves', 관련기관: 'involves', org: 'involves',
  주제: 'about', 태그: 'about', tags: 'about',
};

function parseStatusMd(text) {
  const out = { raw: text.slice(0, 20000) };
  let body = text.replace(/^﻿/, '');
  const fm = body.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fm) {
    body = body.slice(fm[0].length);
    for (const line of fm[1].split(/\r?\n/)) {
      const m = line.match(/^\s*([^:#]+?)\s*:\s*(.*?)\s*$/);
      if (!m) continue;
      const k = m[1].toLowerCase(), v = m[2].replace(/^["']|["']$/g, '');
      if (k === 'status' || k === '상태') out.status = STATUS_WORDS[v.replace(/\s/g, '')] || STATUS_WORDS[v.toLowerCase()];
      else if (k === 'area' || k === '영역') out.area = v;
      else if (k === 'due' || k === '마감') out.due = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
      else if (k === 'priority' || k === '우선순위') out.priority = PRIORITY_WORDS[v.toLowerCase()];
      else if (k === 'title' || k === '제목') out.title = v;
      else if (LINK_KEYS[k]) {
        out.links = out.links || {};
        const arr = (out.links[LINK_KEYS[k]] = out.links[LINK_KEYS[k]] || []);
        for (const x of v.replace(/^\[|\]$/g, '').split(/\s*[,、;]\s*/)) if (x.trim()) arr.push(x.trim().replace(/^["']|["']$/g, ''));
      }
    }
  }
  const lines = body.split(/\r?\n/);
  let done = 0, total = 0, section = '', summary = '', next = '';
  for (const line of lines) {
    const h = line.match(/^#{1,4}\s+(.*)/);
    if (h) { section = h[1]; continue; }
    const cb = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)/);
    if (cb) {
      total++;
      if (cb[1] !== ' ') done++;
      else if (!next) next = cb[2].trim();
      continue;
    }
    if (!summary && /현재|상태|요약|status|summary/i.test(section) && line.trim() && !line.trim().startsWith('|')) {
      summary = line.replace(/^\s*[-*>]\s*/, '').trim();
    }
  }
  if (!summary) {
    const first = lines.find((l) => l.trim() && !l.startsWith('#') && !/^\s*[-*]\s+\[/.test(l));
    if (first) summary = first.replace(/^\s*[-*>]\s*/, '').trim();
  }
  out.summary = clip(summary, 200);
  out.next = clip(next, 200);
  out.done = done;
  out.total = total;
  return out;
}

// ---------- 폴더 정보 ----------
const MARKERS = ['STATUS.md', 'CLAUDE.md', '.git', 'README.md'];

async function folderInfo(dir, ignore) {
  let ents;
  try {
    ents = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  const info = { subdirs: [], files: [], markers: {}, fileCount: 0, statusMd: null };
  const fileStats = [];
  for (const e of ents) {
    if (MARKERS.includes(e.name)) info.markers[e.name] = true;
    if (e.isDirectory()) {
      if (!e.name.startsWith('.') && !ignore.has(e.name)) info.subdirs.push(e.name);
    } else if (e.isFile()) {
      if (e.name.startsWith('~$') || e.name === 'desktop.ini' || e.name === 'Thumbs.db') continue;
      info.fileCount++;
      fileStats.push(e.name);
    }
  }
  const stats = await mapLimit(fileStats.slice(0, 400), 16, async (n) => {
    const st = await fsp.stat(path.join(dir, n));
    return { name: n, size: st.size, mtime: st.mtime.toISOString() };
  });
  info.files = stats.filter(Boolean).sort((a, b) => (a.mtime < b.mtime ? 1 : -1));
  if (info.markers['STATUS.md']) {
    try {
      info.statusMd = parseStatusMd(await fsp.readFile(path.join(dir, 'STATUS.md'), 'utf8'));
    } catch {}
  }
  return info;
}

// ---------- 상태 판정 ----------
function daysAgo(iso) {
  if (!iso) return Infinity;
  return (Date.now() - new Date(iso).getTime()) / 86400000;
}

function effectiveStatus(item, cfg) {
  if (item.meta.status) return { status: item.meta.status, source: 'manual' };
  if (item.statusMd && item.statusMd.status) return { status: item.statusMd.status, source: 'file' };
  if (!item.lastActivity) return { status: 'new', source: 'auto' };
  const d = daysAgo(item.lastActivity);
  if (d <= cfg.activeDays) return { status: 'active', source: 'auto' };
  if (d <= cfg.idleDays) return { status: 'idle', source: 'auto' };
  return { status: 'dormant', source: 'auto' };
}

// ---------- 전체 스캔 ----------
async function scan(cfg) {
  const ignore = new Set(cfg.ignore || []);
  const sessions = await scanClaude(cfg.claudeProjectsDir);

  // 폴더(cwd)별 세션 묶기
  const byFolder = new Map();
  for (const s of sessions) {
    const k = keyOf(s.cwd);
    if (!byFolder.has(k)) byFolder.set(k, { path: path.resolve(s.cwd), sessions: [] });
    byFolder.get(k).sessions.push(s);
  }

  const nodes = new Map(); // key -> node
  function ensureNode(p, extra) {
    const k = keyOf(p);
    let n = nodes.get(k);
    if (!n) {
      n = { key: k, path: path.resolve(p), name: path.basename(p) || p, children: [], depth: 0, ...extra };
      nodes.set(k, n);
    }
    return n;
  }

  // 1) 루트 탐색
  const rootNodes = [];
  for (const root of cfg.roots) {
    const rn = ensureNode(root.path, { isRoot: true, label: root.label });
    rn.name = root.label || rn.name;
    rootNodes.push(rn);
    const queue = [[root.path, 0]];
    while (queue.length) {
      const [dir, depth] = queue.shift();
      const info = await folderInfo(dir, ignore);
      if (!info) continue;
      const node = ensureNode(dir);
      node.info = info;
      node.depth = depth;
      if (depth < cfg.scanDepth) for (const sd of info.subdirs) queue.push([path.join(dir, sd), depth + 1]);
    }
  }

  // 2) 세션이 있는 폴더 (루트 밖이거나 탐색 깊이보다 깊은 곳 포함)
  const outside = [];
  for (const [k, f] of byFolder) {
    const root = cfg.roots.find((r) => isInside(f.path, r.path));
    if (!root && !cfg.showOutsideRoots) continue;
    const node = ensureNode(f.path);
    node.sessions = f.sessions.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    if (!node.info) node.info = await folderInfo(f.path, ignore);
    if (!node.info) node.missing = true;
    if (!root) outside.push(node);
  }

  // 3) 부모-자식 연결
  const pending = [...nodes.values()];
  while (pending.length) {
    const n = pending.pop();
    if (n.isRoot || n.linked) continue;
    n.linked = true;
    const root = cfg.roots.find((r) => isInside(n.path, r.path));
    if (!root) continue;
    const parent = path.dirname(n.path);
    if (parent === n.path || !isInside(parent, root.path)) continue;
    const existed = nodes.has(keyOf(parent));
    const pn = ensureNode(parent);
    if (!pn.children.includes(n)) pn.children.push(n);
    if (!existed) pending.push(pn);
  }

  // 4) 업무 항목 판정 + 상태 계산
  const items = [];
  for (const n of nodes.values()) {
    const info = n.info || { files: [], subdirs: [], markers: {}, fileCount: 0 };
    n.sessions = n.sessions || [];
    const hasWorkSignal =
      n.sessions.length > 0 || info.markers['STATUS.md'] || info.markers['CLAUDE.md'] || info.markers['.git'] ||
      Object.keys(store.get(n.key)).length > 0 ||
      (!n.isRoot && n.children.length === 0 && info.fileCount > 0);
    n.isItem = !!hasWorkSignal && !n.isRoot;
    if (!n.isItem) continue;
    const meta = store.get(n.key);
    const lastSession = n.sessions[0] ? n.sessions[0].updatedAt : null;
    const lastFileEnt = info.files.find((f) => f.name !== 'CLAUDE.md');
    const lastFile = lastFileEnt ? lastFileEnt.mtime : null;
    const lastActivity = [lastSession, lastFile].filter(Boolean).sort().pop() || null;
    const item = {
      key: n.key,
      path: n.path,
      name: meta.alias || (info.statusMd && info.statusMd.title) || n.name,
      folderName: n.name,
      meta,
      statusMd: info.statusMd ? { ...info.statusMd, raw: undefined } : null,
      sessionCount: n.sessions.length,
      lastSession: n.sessions[0] ? pickSession(n.sessions[0]) : null,
      lastActivity,
      fileCount: info.fileCount,
      markers: info.markers,
      outside: outside.includes(n),
      missing: !!n.missing,
    };
    const st = effectiveStatus(item, cfg);
    item.status = st.status;
    item.statusSource = st.source;
    item.area = meta.area || (item.statusMd && item.statusMd.area) || areaOf(n, cfg);
    item.due = meta.due || (item.statusMd && item.statusMd.due) || null;
    item.priority = meta.priority || (item.statusMd && item.statusMd.priority) || null;
    item.next = meta.next || (item.statusMd && item.statusMd.next) || null;
    item.summary = (item.statusMd && item.statusMd.summary) || (item.lastSession && item.lastSession.title) || null;
    item.progress = item.statusMd && item.statusMd.total ? Math.round((item.statusMd.done / item.statusMd.total) * 100) : null;
    n.item = item;
    items.push(item);
  }

  // 5) 트리 직렬화 (단일 자식 + 비업무 중간 폴더는 접어서 경로를 줄인다)
  function serialize(n, depthGuard = 0) {
    const kids = n.children
      .filter((c) => c.isItem || hasItemBelow(c))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }))
      .map((c) => serialize(c, depthGuard + 1));
    let name = n.isRoot ? n.name : n.item ? n.item.name : n.name;
    let node = { key: n.key, name, path: n.path, item: n.item ? n.item.key : null, children: kids, isRoot: !!n.isRoot };
    while (!node.item && !node.isRoot && node.children.length === 1 && !node.children[0].isRoot) {
      const c = node.children[0];
      node = { ...c, name: `${node.name} / ${c.name}` };
    }
    return node;
  }
  const memo = new Map();
  function hasItemBelow(n) {
    if (memo.has(n.key)) return memo.get(n.key);
    const r = n.children.some((c) => c.isItem || hasItemBelow(c));
    memo.set(n.key, r);
    return r;
  }

  const tree = rootNodes.map((r) => serialize(r));
  if (outside.length) {
    tree.push({
      key: '__outside__',
      name: '기타 위치 (Claude 기록)',
      path: '',
      isRoot: true,
      synthetic: true,
      item: null,
      children: outside
        .filter((n) => n.isItem)
        .sort((a, b) => (a.item.lastActivity < b.item.lastActivity ? 1 : -1))
        .map((n) => ({ key: n.key, name: n.item.name, path: n.path, item: n.key, children: [] })),
    });
  }

  return { tree, items, nodes, generatedAt: new Date().toISOString(), sessionTotal: sessions.length };
}

function areaOf(n, cfg) {
  const root = cfg.roots.find((r) => isInside(n.path, r.path));
  if (!root) return '기타';
  const rel = path.relative(root.path, n.path).split(/[\\/]/).filter(Boolean);
  return rel.length > 1 ? rel[0] : root.label;
}

function pickSession(s) {
  return {
    id: s.id,
    title: s.title,
    firstPrompt: s.firstPrompt,
    lastPrompt: s.lastPrompt,
    lastReply: s.lastReply,
    startedAt: s.startedAt,
    updatedAt: s.updatedAt,
    turns: s.turns,
    branch: s.branch,
  };
}

// 한 세션의 최근 대화를 미리보기용으로 읽는다
async function readConversation(file, limit = 30) {
  const msgs = [];
  await readJsonl(file, (o) => {
    if (o.isSidechain || o.isMeta) return;
    if (o.type === 'user') {
      const t = textOf(o.message && o.message.content);
      if (t && !isNoise(t)) msgs.push({ role: 'user', text: clip0(t, 4000), at: o.timestamp });
    } else if (o.type === 'assistant') {
      const content = (o.message && o.message.content) || [];
      if (!Array.isArray(content)) return;
      for (const b of content) {
        if (b.type === 'text' && b.text && b.text.trim()) msgs.push({ role: 'assistant', text: clip0(b.text, 6000), at: o.timestamp });
        else if (b.type === 'tool_use') msgs.push({ role: 'tool', name: b.name, text: toolHint(b), at: o.timestamp });
      }
    }
  });
  return msgs.slice(-limit);
}

function clip0(s, n) {
  return s.length > n ? s.slice(0, n) + '\n…(생략)' : s;
}

function toolHint(b) {
  const i = b.input || {};
  return clip(i.description || i.file_path || i.command || i.pattern || i.path || i.url || i.prompt || '', 140);
}

module.exports = { scan, keyOf, isInside, folderInfo, parseStatusMd, readConversation };

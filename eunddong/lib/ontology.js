'use strict';
// 은똥 업무 온톨로지
// 업무 폴더·문서·Claude 대화에서 개념(클래스)과 관계(속성)를 뽑아 지식 그래프를 만들고 분석한다.
//
// 클래스  : 업무(Task) · 영역(Area) · 주제(Concept) · 기관(Org) · 규정(Regulation) · 문서(Document)
// 관계    : 소속(partOf) · 주제(about) · 관련기관(involves) · 근거규정(governedBy) · 산출물(produces)
//           선행업무(dependsOn) · 연관업무(relatedTo)
// 근거    : folder(폴더 구조) · file(파일) · text(문서·대화에서 추출) · status(STATUS.md 에 명시)
//           manual(화면에서 직접 지정) · inferred(공통 개념으로 추론)
const path = require('path');

const CLASSES = {
  Task: { label: '업무' },
  Area: { label: '영역' },
  Concept: { label: '주제' },
  Org: { label: '기관·부서' },
  Regulation: { label: '규정' },
  Document: { label: '문서' },
};

const PREDICATES = {
  partOf:     { label: '소속',     domain: 'Task', range: 'Area' },
  about:      { label: '주제',     domain: 'Task', range: 'Concept' },
  involves:   { label: '관련기관', domain: 'Task', range: 'Org' },
  governedBy: { label: '근거규정', domain: 'Task', range: 'Regulation' },
  produces:   { label: '산출물',   domain: 'Task', range: 'Document' },
  docType:    { label: '문서유형', domain: 'Document', range: 'Concept' },
  dependsOn:  { label: '선행업무', domain: 'Task', range: 'Task' },
  relatedTo:  { label: '연관업무', domain: 'Task', range: 'Task', symmetric: true },
};

// 대학 행정 업무에 맞춘 기본 주제 사전 (config.ontology.concepts 로 추가·수정 가능)
const DEFAULT_CONCEPTS = {
  행정위원회: ['행정위원회', '행정위'],
  안건: ['안건', '부의안', '심의'],
  회의록: ['회의록', '회의 결과', '의결'],
  사업계획: ['사업계획', '사업 계획', '계획서'],
  성과평가: ['평가', '성과지표', '지표', 'KPI'],
  예산·회계: ['예산', '회의비', '준비금', '견적', '집행', '정산', '청구'],
  증빙: ['증빙', '영수증', '통장사본', '지출'],
  규정개정: ['규정', '개정', '신구대조표', '제정', '시행세칙'],
  공문·결재: ['공문', '결재', '발송', '기안', '시행문'],
  보고: ['보고', '보고자료', '보고서'],
  학생지원: ['학생', '학과', '학부', '면담', '자유전공'],
  설문·조사: ['설문', '조사', '응답'],
  서명·계약: ['서명', '모두사인', '계약', '협약'],
  홍보·안내: ['안내문', '홍보', '공지', '문자'],
  일정: ['일정', '마감', '스케줄', '기한'],
  웹·시스템: ['페이지', 'UI', '시스템', '사이트', '웹'],
};

const MIN_SCORE = 0.3; // 연관업무 추론 기준 (공유 특징 가중 비율)
const DOC_EXT = new Set(['.hwp', '.hwpx', '.doc', '.docx', '.pdf', '.xls', '.xlsx', '.csv', '.ppt', '.pptx', '.md', '.txt', '.html']);
const ORG_RE = /([가-힣]{2,12}(?:처|팀|실|과|원|단|본부|센터|학부|학과|대학|위원회|기획단|사무국))(?![가-힣])/g;
const ORG_STOP = new Set(['행정위원회', '위원회', '처리', '대학', '학과', '학부', '본부', '센터', '사업단', '이번학과', '해당학과', '각학과', '선정학과', '전체학과', '모든학과', '참여학과']);
const REG_RE = /「([^」]{2,40})」|([가-힣]{2,20}(?:규정|규칙|세칙|지침|학칙))(?![가-힣])/g;
const REG_STOP = new Set(['규정', '관련규정', '해당규정', '내부규정', '규칙', '지침', '세칙']);

function slug(s) {
  return String(s).trim().replace(/\s+/g, ' ');
}

function build(data, cfg) {
  const conceptDict = { ...DEFAULT_CONCEPTS, ...((cfg.ontology && cfg.ontology.concepts) || {}) };
  const extraOrgs = (cfg.ontology && cfg.ontology.orgs) || [];
  const nodes = new Map();
  const edges = new Map();

  const addNode = (type, label, extra = {}) => {
    const id = type === 'Task' ? extra.key : `${type}:${slug(label)}`;
    if (!nodes.has(id)) nodes.set(id, { id, type, label: slug(label), ...extra });
    return id;
  };
  const addEdge = (s, p, o, source, extra = {}) => {
    if (s === o) return;
    let a = s, b = o;
    if (PREDICATES[p].symmetric && a > b) [a, b] = [b, a];
    const k = `${a}|${p}|${b}`;
    const e = edges.get(k);
    if (e) {
      if (!e.sources.includes(source)) e.sources.push(source);
      e.weight = Math.max(e.weight || 1, extra.weight || 1);
      if (extra.reason && !e.reason) e.reason = extra.reason;
      return e;
    }
    const ne = { s: a, p, o: b, sources: [source], weight: extra.weight || 1, reason: extra.reason };
    edges.set(k, ne);
    return ne;
  };

  const items = data.items.filter((i) => !i.meta.hidden);
  const byName = new Map();
  for (const it of items) {
    byName.set(norm(it.name), it.key);
    byName.set(norm(it.folderName), it.key);
  }
  const resolveTask = (ref) => {
    if (nodes.has(ref) || items.some((i) => i.key === ref)) return ref;
    const n = norm(ref);
    if (byName.has(n)) return byName.get(n);
    const hit = items.find((i) => norm(i.name).includes(n) || n.includes(norm(i.name)));
    return hit ? hit.key : null;
  };

  // 1단계: 업무 노드와 텍스트 말뭉치
  const corpus = new Map(); // key -> text
  const orgCount = new Map();
  for (const it of items) {
    addNode('Task', it.name, { key: it.key, status: it.status, area: it.area, due: it.due, progress: it.progress, path: it.path });
    const n = data.nodes.get(it.key);
    // 머리말(상태:/마감: 등 필드 이름)은 주제 추출에서 뺀다. 관계 필드 값만 남긴다.
    const raw = ((n && n.info && n.info.statusMd && n.info.statusMd.raw) || '').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---/, '');
    const sess = ((n && n.sessions) || []).slice(0, 30).map((s) => [s.title, s.firstPrompt, s.lastPrompt].filter(Boolean).join(' ')).join(' ');
    const files = ((n && n.info && n.info.files) || []).map((f) => f.name).join(' ');
    const pathPart = it.path.split(/[\\/]/).slice(-3).join(' ');
    const text = [it.name, pathPart, raw, sess, files, it.meta.note || '', it.next || ''].join('\n');
    corpus.set(it.key, text);
    for (const m of text.matchAll(ORG_RE)) {
      const o = m[1];
      if (ORG_STOP.has(o) || Object.keys(conceptDict).includes(o)) continue;
      orgCount.set(o, (orgCount.get(o) || 0) + 1);
    }
  }

  // 2단계: 자동 추출
  const taskConcepts = new Map(); // key -> Set(conceptId)
  for (const it of items) {
    const text = corpus.get(it.key);
    const lower = text.toLowerCase();
    const cs = new Set();

    // 소속 영역
    if (it.area) addEdge(it.key, 'partOf', addNode('Area', it.area), 'folder');

    // 주제 (사전 매칭: 등장 횟수가 많을수록 강함)
    for (const [concept, words] of Object.entries(conceptDict)) {
      let count = 0;
      for (const w of words) {
        const re = new RegExp(escapeRe(w.toLowerCase()), 'g');
        count += (lower.match(re) || []).length;
      }
      if (count > 0) {
        const cid = addNode('Concept', concept);
        cs.add(cid);
        addEdge(it.key, 'about', cid, 'text', { weight: Math.min(5, count) });
      }
    }

    // 기관·부서 (전체에서 2회 이상 등장했거나 설정에 등록된 것만)
    const orgsHere = new Set();
    for (const m of text.matchAll(ORG_RE)) {
      const o = m[1];
      if (ORG_STOP.has(o) || Object.keys(conceptDict).includes(o)) continue;
      if ((orgCount.get(o) || 0) >= 2 || extraOrgs.includes(o)) orgsHere.add(o);
    }
    for (const o of extraOrgs) if (text.includes(o)) orgsHere.add(o);
    for (const o of orgsHere) addEdge(it.key, 'involves', addNode('Org', o), 'text');

    // 규정
    for (const m of text.matchAll(REG_RE)) {
      const r = (m[1] || m[2] || '').trim();
      if (!r || REG_STOP.has(r)) continue;
      addEdge(it.key, 'governedBy', addNode('Regulation', r), 'text');
    }

    // 문서 (최근 문서 8개까지)
    const n = data.nodes.get(it.key);
    const docs = ((n && n.info && n.info.files) || []).filter((f) => DOC_EXT.has(path.extname(f.name).toLowerCase()) && !['STATUS.md', 'CLAUDE.md', 'README.md'].includes(f.name)).slice(0, 8);
    for (const f of docs) {
      const did = addNode('Document', f.name, { docKey: `${it.key}/${f.name}`, mtime: f.mtime });
      // 같은 이름 파일이 여러 업무에 있으면 하나의 문서 노드를 공유 → 문서로 연결된 업무가 드러남
      addEdge(it.key, 'produces', did, 'file');
      const fl = f.name.toLowerCase();
      for (const [concept, words] of Object.entries(conceptDict)) {
        if (words.some((w) => fl.includes(w.toLowerCase()))) addEdge(did, 'docType', addNode('Concept', concept), 'file');
      }
    }
    taskConcepts.set(it.key, cs);
  }

  // 3단계: 명시한 관계 (STATUS.md 머리말 + 화면에서 지정)
  const explicit = [];
  for (const it of items) {
    const sm = it.statusMd && it.statusMd.links;
    if (sm) for (const [p, list] of Object.entries(sm)) for (const o of list) explicit.push([it.key, p, o, 'status']);
    for (const l of it.meta.links || []) explicit.push([it.key, l.p, l.o, 'manual']);
  }
  const unresolved = [];
  for (const [s, p, o, source] of explicit) {
    if (p === 'dependsOn' || p === 'relatedTo') {
      const t = resolveTask(o);
      if (t) addEdge(s, p, t, source);
      else unresolved.push({ s, p, o });
    } else if (p === 'governedBy') addEdge(s, p, addNode('Regulation', o.replace(/[「」]/g, '')), source);
    else if (p === 'involves') addEdge(s, p, addNode('Org', o), source);
    else if (p === 'about') {
      const cid = addNode('Concept', o);
      addEdge(s, p, cid, source, { weight: 5 });
      taskConcepts.get(s) && taskConcepts.get(s).add(cid);
    }
  }

  // 4단계: 추론 — 주제·기관·규정·문서를 많이 공유하는 업무끼리 "연관업무"
  const featuresOf = (key) => {
    const f = new Set();
    for (const e of edges.values()) if (e.s === key && ['about', 'involves', 'governedBy', 'produces'].includes(e.p)) f.add(e.o);
    return f;
  };
  const feats = new Map(items.map((i) => [i.key, featuresOf(i.key)]));
  const df = new Map(); // 흔한 특징일수록 가중치를 낮춘다 (IDF)
  for (const f of feats.values()) for (const x of f) df.set(x, (df.get(x) || 0) + 1);
  const N = items.length || 1;
  const idf = (x) => Math.log(1 + N / (df.get(x) || 1));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = feats.get(items[i].key), b = feats.get(items[j].key);
      if (!a.size || !b.size) continue;
      const shared = [...a].filter((x) => b.has(x));
      if (!shared.length) continue;
      // 코사인 유사도 (IDF 가중). 한 업무에만 있는 문서는 비교에서 뺀다.
      const w = (set) => Math.sqrt([...set].filter((x) => !x.startsWith('Document:') || df.get(x) > 1).reduce((t, x) => t + idf(x) ** 2, 0));
      const num = shared.reduce((t, x) => t + idf(x) ** 2, 0);
      const score = num / (w(a) * w(b) || 1);
      if (process.env.EUNDDONG_DEBUG) console.log(score.toFixed(2), items[i].name, '<>', items[j].name, shared.map((x) => nodes.get(x).label).join(','));
      if (score >= MIN_SCORE && shared.length >= 2) {
        addEdge(items[i].key, 'relatedTo', items[j].key, 'inferred', {
          weight: Math.round(score * 100) / 100,
          reason: '공통: ' + shared.slice(0, 4).map((x) => nodes.get(x).label).join(', '),
        });
      }
    }
  }

  const graph = { nodes: [...nodes.values()], edges: [...edges.values()] };
  graph.analysis = analyze(graph, items, unresolved);
  graph.classes = CLASSES;
  graph.predicates = PREDICATES;
  return graph;
}

// ---------- 분석 ----------
function analyze(graph, items, unresolved) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const itemByKey = new Map(items.map((i) => [i.key, i]));
  const deg = new Map();
  for (const e of graph.edges) {
    deg.set(e.s, (deg.get(e.s) || 0) + 1);
    deg.set(e.o, (deg.get(e.o) || 0) + 1);
  }

  // 핵심 주제·기관·규정: 연결된 업무 수
  const hubOf = (type) =>
    graph.nodes
      .filter((n) => n.type === type)
      .map((n) => {
        const tasks = graph.edges.filter((e) => e.o === n.id && byId.get(e.s).type === 'Task').map((e) => e.s);
        const live = tasks.filter((k) => !['done', 'archived'].includes(itemByKey.get(k).status));
        return { id: n.id, label: n.label, tasks: tasks.length, live: live.length };
      })
      .filter((x) => x.tasks > 0)
      .sort((a, b) => b.tasks - a.tasks || b.live - a.live);

  // 업무 묶음: 연관·선행 관계로 이어진 업무들 (연결 요소)
  const adj = new Map(items.map((i) => [i.key, new Set()]));
  for (const e of graph.edges) {
    if (e.p === 'relatedTo' || e.p === 'dependsOn') {
      adj.get(e.s) && adj.get(e.s).add(e.o);
      adj.get(e.o) && adj.get(e.o).add(e.s);
    }
  }
  const seen = new Set();
  const clusters = [];
  for (const it of items) {
    if (seen.has(it.key) || !adj.get(it.key).size) continue;
    const comp = [];
    const st = [it.key];
    seen.add(it.key);
    while (st.length) {
      const k = st.pop();
      comp.push(k);
      for (const x of adj.get(k)) if (!seen.has(x)) { seen.add(x); st.push(x); }
    }
    // 묶음 이름: 구성 업무들이 가장 많이 공유하는 주제
    const cnt = new Map();
    for (const k of comp) for (const e of graph.edges) if (e.s === k && e.p === 'about') cnt.set(e.o, (cnt.get(e.o) || 0) + 1);
    const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => byId.get(id).label);
    clusters.push({ name: top.join(' · ') || '연관 업무', tasks: comp.sort((a, b) => (adj.get(b).size - adj.get(a).size)) });
  }
  clusters.sort((a, b) => b.tasks.length - a.tasks.length);

  // 선행업무 위험: 내가 기다리는 선행업무가 아직 안 끝났는데 내 마감이 가깝거나 진행중
  const risks = [];
  for (const e of graph.edges) {
    if (e.p !== 'dependsOn') continue;
    const me = itemByKey.get(e.s), pre = itemByKey.get(e.o);
    if (!me || !pre || pre.status === 'done' || pre.status === 'archived') continue;
    const d = me.due ? Math.round((new Date(me.due) - Date.now()) / 86400000) : null;
    const level = d != null && d <= 7 ? 'high' : ['active', 'waiting', 'review'].includes(me.status) ? 'mid' : 'low';
    risks.push({ task: e.s, blocker: e.o, level, due: me.due, blockerStatus: pre.status });
  }
  risks.sort((a, b) => ({ high: 0, mid: 1, low: 2 }[a.level] - { high: 0, mid: 1, low: 2 }[b.level]));

  // 다른 업무의 선행업무로 많이 걸린 업무 = 병목
  const bottlenecks = items
    .map((i) => ({ key: i.key, waiting: graph.edges.filter((e) => e.p === 'dependsOn' && e.o === i.key).length }))
    .filter((x) => x.waiting > 0 && !['done', 'archived'].includes(itemByKey.get(x.key).status))
    .sort((a, b) => b.waiting - a.waiting);

  // 연결 중심 업무 (다른 업무와 관계가 많은 순)
  const central = items
    .map((i) => ({ key: i.key, links: adj.get(i.key).size, degree: deg.get(i.key) || 0 }))
    .filter((x) => x.links > 0)
    .sort((a, b) => b.links - a.links || b.degree - a.degree)
    .slice(0, 8);

  // 주제가 하나도 잡히지 않은 업무 → 분류 보강 필요
  const unclassified = items.filter((i) => !graph.edges.some((e) => e.s === i.key && e.p === 'about')).map((i) => i.key);
  const isolated = items.filter((i) => !adj.get(i.key).size).map((i) => i.key);

  return {
    counts: Object.fromEntries(Object.keys(CLASSES).map((c) => [c, graph.nodes.filter((n) => n.type === c).length])),
    edgeCount: graph.edges.length,
    concepts: hubOf('Concept').slice(0, 12),
    orgs: hubOf('Org').slice(0, 10),
    regulations: hubOf('Regulation').slice(0, 10),
    clusters,
    risks,
    bottlenecks,
    central,
    unclassified,
    isolated,
    unresolved,
  };
}

// ---------- RDF/Turtle 내보내기 (Protégé 등 온톨로지 도구에서 열 수 있음) ----------
function toTurtle(graph) {
  const iri = (id) => {
    const n = graph.nodes.find((x) => x.id === id);
    const base = n.type === 'Task' ? 'task/' + encodeURIComponent(n.label) : n.type.toLowerCase() + '/' + encodeURIComponent(n.label);
    return `<urn:eunddong:${base}>`;
  };
  const lit = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
  const out = [
    '@prefix eud: <urn:eunddong:schema#> .',
    '@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .',
    '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
    '@prefix owl: <http://www.w3.org/2002/07/owl#> .',
    '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .',
    '',
    '# ---- 스키마 (클래스·관계 정의) ----',
  ];
  for (const [c, d] of Object.entries(CLASSES)) out.push(`eud:${c} a owl:Class ; rdfs:label ${lit(d.label)}@ko .`);
  for (const [p, d] of Object.entries(PREDICATES)) {
    out.push(`eud:${p} a owl:ObjectProperty${d.symmetric ? ', owl:SymmetricProperty' : ''} ; rdfs:label ${lit(d.label)}@ko ; rdfs:domain eud:${d.domain} ; rdfs:range eud:${d.range} .`);
  }
  out.push('eud:status a owl:DatatypeProperty ; rdfs:label "상태"@ko .', 'eud:due a owl:DatatypeProperty ; rdfs:label "마감"@ko .', 'eud:path a owl:DatatypeProperty ; rdfs:label "폴더 경로"@ko .', '', '# ---- 개체 ----');
  for (const n of graph.nodes) {
    const props = [`a eud:${n.type}`, `rdfs:label ${lit(n.label)}@ko`];
    if (n.status) props.push(`eud:status ${lit(n.status)}`);
    if (n.due) props.push(`eud:due ${lit(n.due)}^^xsd:date`);
    if (n.path) props.push(`eud:path ${lit(n.path)}`);
    out.push(`${iri(n.id)} ${props.join(' ;\n    ')} .`);
  }
  out.push('', '# ---- 관계 ----');
  for (const e of graph.edges) out.push(`${iri(e.s)} eud:${e.p} ${iri(e.o)} .  # 근거: ${e.sources.join(',')}${e.reason ? ' / ' + e.reason : ''}`);
  return out.join('\n') + '\n';
}

function norm(s) {
  return String(s || '').toLowerCase().replace(/[\s_\-·.()[\]]/g, '');
}
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { build, toTurtle, CLASSES, PREDICATES, DEFAULT_CONCEPTS };

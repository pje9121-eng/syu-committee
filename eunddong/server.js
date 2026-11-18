#!/usr/bin/env node
'use strict';
// 은똥 — 개인 업무 비서 (로컬 전용 웹앱, 외부 패키지 없음)
// 실행: node server.js  →  http://localhost:4949
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const url = require('url');

const config = require('./lib/config');
const store = require('./lib/store');
const scanner = require('./lib/scan');
const runner = require('./lib/run');
const ontology = require('./lib/ontology');

let cfg = config.load();
let state = null;
let scanning = null;

async function getState(force) {
  if (state && !force && Date.now() - state.at < 15000) return state.data;
  if (!scanning) {
    scanning = scanner
      .scan(cfg)
      .then((data) => {
        state = { at: Date.now(), data };
        return data;
      })
      .finally(() => (scanning = null));
  }
  return scanning;
}

function itemNode(data, key) {
  const n = data.nodes.get(key);
  if (!n || !n.item) throw httpError(404, '업무 폴더를 찾을 수 없습니다. 새로고침 해 주세요.');
  return n;
}

function httpError(code, message) {
  const e = new Error(message);
  e.status = code;
  return e;
}

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 1e6) throw httpError(413, '요청이 너무 큽니다');
    chunks.push(c);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
}

function publicConfig() {
  return {
    name: cfg.name,
    roots: cfg.roots,
    scanDepth: cfg.scanDepth,
    activeDays: cfg.activeDays,
    idleDays: cfg.idleDays,
    claudeCommand: cfg.claudeCommand,
    claudeProjectsDir: cfg.claudeProjectsDir,
    defaultPermissionMode: cfg.defaultPermissionMode,
    showOutsideRoots: cfg.showOutsideRoots,
    platform: process.platform,
    configPath: config.CONFIG_PATH,
  };
}

const TEMPLATE_DIR = path.join(__dirname, 'templates');
const BAD_NAME = /[<>:"/\\|?*\u0000-\u001f]|^\.+$|^\s|\s$/;

const routes = {
  'GET /api/state': async (req, res, q) => {
    const data = await getState(q.refresh === '1');
    const { tree, items, generatedAt, sessionTotal } = data;
    send(res, 200, { config: publicConfig(), tree, items, generatedAt, sessionTotal, runs: runner.active() });
  },

  'GET /api/item': async (req, res, q) => {
    const data = await getState();
    const n = itemNode(data, q.key);
    const info = n.info || { files: [] };
    send(res, 200, {
      item: n.item,
      sessions: n.sessions.map((s) => ({ id: s.id, title: s.title, firstPrompt: s.firstPrompt, lastPrompt: s.lastPrompt, lastReply: s.lastReply, startedAt: s.startedAt, updatedAt: s.updatedAt, turns: s.turns, branch: s.branch, tools: s.tools })),
      statusMd: info.statusMd ? info.statusMd.raw : null,
      files: (info.files || []).slice(0, 40),
      subdirs: info.subdirs || [],
    });
  },

  'GET /api/conversation': async (req, res, q) => {
    const data = await getState();
    const n = itemNode(data, q.key);
    const s = n.sessions.find((x) => x.id === q.session);
    if (!s) throw httpError(404, '세션을 찾을 수 없습니다');
    send(res, 200, { messages: await scanner.readConversation(s.file, Number(q.limit) || 30) });
  },

  'POST /api/meta': async (req, res) => {
    const body = await readBody(req);
    const data = await getState();
    itemNode(data, body.key);
    const meta = store.patch(body.key, body.patch);
    state = null;
    send(res, 200, { ok: true, meta });
  },

  'POST /api/run': async (req, res) => {
    const body = await readBody(req);
    const data = await getState();
    const n = itemNode(data, body.key);
    if (!body.prompt || !String(body.prompt).trim()) throw httpError(400, '프롬프트를 입력하세요');
    const run = runner.start({
      cwd: n.path,
      prompt: String(body.prompt),
      sessionId: body.sessionId,
      mode: body.mode || cfg.defaultPermissionMode,
      command: cfg.claudeCommand,
      itemKey: n.key,
    });
    send(res, 200, { runId: run.id });
  },

  'GET /api/run/stream': async (req, res, q) => {
    const run = runner.get(q.id);
    if (!run) throw httpError(404, '실행 기록이 없습니다');
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    const write = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
    run.events.forEach(write);
    if (run.done) return res.end();
    const l = (ev) => {
      write(ev);
      if (ev.type === 'eunddong_exit') {
        run.listeners.delete(l);
        res.end();
        state = null; // 실행이 끝나면 다음 조회 때 다시 스캔
      }
    };
    run.listeners.add(l);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ping);
      run.listeners.delete(l);
    });
  },

  'POST /api/run/stop': async (req, res) => {
    const body = await readBody(req);
    send(res, 200, { ok: runner.stop(body.id) });
  },

  'POST /api/open': async (req, res) => {
    const body = await readBody(req);
    const data = await getState();
    const n = itemNode(data, body.key);
    if (body.what === 'folder') {
      runner.openFolder(n.path);
      return send(res, 200, { ok: true });
    }
    const line = runner.interactiveCommand(cfg.claudeCommand, body.sessionId);
    if (body.what === 'terminal') runner.openTerminal(n.path, line);
    const cd = process.platform === 'win32' ? `cd /d "${n.path}"` : `cd "${n.path}"`;
    send(res, 200, { ok: true, command: `${cd} && ${line}` });
  },

  'POST /api/create': async (req, res) => {
    const body = await readBody(req);
    const data = await getState();
    const name = String(body.name || '').trim();
    if (!name || BAD_NAME.test(name) || name.length > 80) throw httpError(400, '폴더 이름에 쓸 수 없는 문자가 있습니다');
    let parent;
    const root = cfg.roots.find((r) => scanner.keyOf(r.path) === body.parentKey);
    if (root) parent = root.path;
    else {
      const pn = data.nodes.get(body.parentKey);
      if (!pn || !cfg.roots.some((r) => scanner.isInside(pn.path, r.path))) throw httpError(400, '등록된 업무 루트 안에서만 만들 수 있습니다');
      parent = pn.path;
    }
    const dir = path.join(parent, name);
    if (fs.existsSync(dir)) throw httpError(409, '같은 이름의 폴더가 이미 있습니다');
    await fsp.mkdir(dir, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    const fill = (t) =>
      t.replace(/\{\{title\}\}/g, name).replace(/\{\{date\}\}/g, today).replace(/\{\{area\}\}/g, body.area || '').replace(/\{\{goal\}\}/g, body.goal || '(목표를 적어 주세요)').replace(/\{\{due\}\}/g, body.due || '');
    await fsp.writeFile(path.join(dir, 'STATUS.md'), fill(await fsp.readFile(path.join(TEMPLATE_DIR, 'STATUS.md'), 'utf8')), 'utf8');
    await fsp.writeFile(path.join(dir, 'CLAUDE.md'), fill(await fsp.readFile(path.join(TEMPLATE_DIR, 'CLAUDE.md'), 'utf8')), 'utf8');
    state = null;
    send(res, 200, { ok: true, key: scanner.keyOf(dir) });
  },

  'GET /api/ontology': async (req, res, q) => {
    const data = await getState(q.refresh === '1');
    if (!data.ontology) data.ontology = ontology.build(data, cfg);
    send(res, 200, data.ontology);
  },

  'GET /api/ontology.ttl': async (req, res) => {
    const data = await getState();
    if (!data.ontology) data.ontology = ontology.build(data, cfg);
    res.writeHead(200, { 'Content-Type': 'text/turtle; charset=utf-8', 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent('은똥_업무온톨로지.ttl') });
    res.end(ontology.toTurtle(data.ontology));
  },

  // 업무 간 관계를 직접 추가/삭제 (선행업무·연관업무·근거규정·관련기관·주제)
  'POST /api/link': async (req, res) => {
    const body = await readBody(req);
    const data = await getState();
    itemNode(data, body.key);
    const links = [...(store.get(body.key).links || [])];
    const o = String(body.o || '').trim();
    const i = links.findIndex((l) => l.p === body.p && l.o === o);
    if (body.remove) { if (i >= 0) links.splice(i, 1); }
    else if (i < 0) links.push({ p: body.p, o });
    store.patch(body.key, { links });
    state = null;
    send(res, 200, { ok: true, links });
  },

  'GET /api/config': async (req, res) => send(res, 200, publicConfig()),

  'POST /api/config': async (req, res) => {
    const body = await readBody(req);
    const patch = {};
    if (Array.isArray(body.roots)) {
      patch.roots = body.roots
        .map((r) => ({ path: String(r.path || '').trim(), label: String(r.label || '').trim() || undefined }))
        .filter((r) => r.path);
      for (const r of patch.roots) if (!fs.existsSync(r.path)) throw httpError(400, `폴더가 없습니다: ${r.path}`);
    }
    for (const k of ['scanDepth', 'activeDays', 'idleDays']) if (k in body) patch[k] = Math.max(0, Math.min(k === 'scanDepth' ? 6 : 365, Number(body[k]) || 0));
    if ('claudeCommand' in body) patch.claudeCommand = String(body.claudeCommand).trim() || 'claude';
    if ('defaultPermissionMode' in body && runner.MODES.includes(body.defaultPermissionMode)) patch.defaultPermissionMode = body.defaultPermissionMode;
    if ('showOutsideRoots' in body) patch.showOutsideRoots = !!body.showOutsideRoots;
    cfg = config.save(patch);
    state = null;
    send(res, 200, publicConfig());
  },
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const PUBLIC = path.join(__dirname, 'public');

const server = http.createServer(async (req, res) => {
  try {
    // 이 PC에서만 쓰는 앱: 다른 사이트가 몰래 요청하지 못하게 Host/Origin 을 확인한다
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return send(res, 403, { error: 'forbidden host' });
    const u = url.parse(req.url, true);
    if (u.pathname.startsWith('/api/')) {
      if (req.method !== 'GET') {
        const origin = req.headers.origin;
        if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return send(res, 403, { error: 'forbidden origin' });
        if (req.headers['x-eunddong'] !== '1') return send(res, 403, { error: 'missing header' });
      }
      const h = routes[`${req.method} ${u.pathname}`];
      if (!h) return send(res, 404, { error: 'not found' });
      return await h(req, res, u.query);
    }
    let p = decodeURIComponent(u.pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(PUBLIC, path.normalize(p));
    if (!file.startsWith(PUBLIC)) return send(res, 403, 'forbidden', 'text/plain');
    const buf = await fsp.readFile(file).catch(() => null);
    if (!buf) return send(res, 404, 'not found', 'text/plain');
    send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) {
    if (!res.headersSent) send(res, e.status || 500, { error: e.message });
    else res.end();
  }
});

server.listen(cfg.port, '127.0.0.1', () => {
  const link = `http://localhost:${cfg.port}`;
  console.log(`\n  🌰 ${cfg.name} 업무 비서가 켜졌어요 → ${link}`);
  console.log(`  설정 파일: ${config.CONFIG_PATH}`);
  console.log(`  Claude 기록: ${cfg.claudeProjectsDir}\n`);
  if (process.argv.includes('--open')) {
    const { spawn } = require('child_process');
    const bin = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', link] : [link];
    spawn(bin, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  }
});

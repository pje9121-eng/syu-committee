'use strict';
// 은똥 설정 로드/저장. 설정 파일은 사용자 PC에만 두고 저장소에는 예시만 올린다.
const fs = require('fs');
const path = require('path');
const os = require('os');

const APP_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = process.env.EUNDDONG_CONFIG || path.join(APP_DIR, 'config.json');
const EXAMPLE_PATH = path.join(APP_DIR, 'config.example.json');

const DEFAULTS = {
  name: '은똥',
  port: 4949,
  roots: [],
  claudeProjectsDir: '',
  scanDepth: 2,
  ignore: ['node_modules', '.git', '.next', 'dist', 'build', '__pycache__', '.venv', 'venv', '$RECYCLE.BIN', 'System Volume Information'],
  activeDays: 3,
  idleDays: 14,
  claudeCommand: 'claude',
  defaultPermissionMode: 'acceptEdits',
  showOutsideRoots: true,
};

function expandHome(p) {
  if (!p) return p;
  if (p === '~' || p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(1));
  return p;
}

function load() {
  let raw = {};
  if (!fs.existsSync(CONFIG_PATH) && fs.existsSync(EXAMPLE_PATH) && !process.env.EUNDDONG_CONFIG) {
    // 첫 실행: 예시를 복사하되 roots 는 비워 둔다 (사용자가 화면에서 추가).
    const ex = JSON.parse(fs.readFileSync(EXAMPLE_PATH, 'utf8'));
    ex.roots = [];
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(ex, null, 2), 'utf8');
  }
  if (fs.existsSync(CONFIG_PATH)) {
    raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^﻿/, ''));
  }
  const cfg = { ...DEFAULTS, ...raw };
  cfg.roots = (cfg.roots || [])
    .map((r) => (typeof r === 'string' ? { path: r } : r))
    .filter((r) => r && r.path)
    .map((r) => ({ path: path.resolve(expandHome(r.path)), label: r.label || path.basename(path.resolve(expandHome(r.path))) }));
  cfg.claudeProjectsDir = path.resolve(
    expandHome(process.env.EUNDDONG_CLAUDE_DIR || cfg.claudeProjectsDir || path.join(os.homedir(), '.claude', 'projects'))
  );
  if (process.env.EUNDDONG_PORT) cfg.port = Number(process.env.EUNDDONG_PORT);
  return cfg;
}

function save(patch) {
  let raw = {};
  if (fs.existsSync(CONFIG_PATH)) raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^﻿/, ''));
  const allowed = ['roots', 'scanDepth', 'activeDays', 'idleDays', 'claudeCommand', 'defaultPermissionMode', 'claudeProjectsDir', 'showOutsideRoots'];
  for (const k of allowed) if (k in patch) raw[k] = patch[k];
  const tmp = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(raw, null, 2), 'utf8');
  fs.renameSync(tmp, CONFIG_PATH);
  return load();
}

module.exports = { load, save, APP_DIR, CONFIG_PATH };

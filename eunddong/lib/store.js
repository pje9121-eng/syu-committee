'use strict';
// 사용자가 화면에서 직접 정한 값(상태, 영역, 마감, 다음 할 일, 메모 등)을 저장한다.
// 작업 폴더 안에는 아무것도 쓰지 않고 은똥의 data/meta.json 한 곳에만 모은다.
const fs = require('fs');
const path = require('path');
const { APP_DIR } = require('./config');

const DATA_DIR = process.env.EUNDDONG_DATA || path.join(APP_DIR, 'data');
const META_PATH = path.join(DATA_DIR, 'meta.json');

const FIELDS = {
  status: ['', 'active', 'waiting', 'review', 'done', 'archived'],
  area: 'string',
  priority: ['', 'high', 'normal', 'low'],
  due: 'date',
  next: 'string',
  note: 'string',
  alias: 'string',
  pinned: 'boolean',
  hidden: 'boolean',
  links: 'links',
};
const LINK_PREDICATES = ['dependsOn', 'relatedTo', 'governedBy', 'involves', 'about'];

let cache = null;

function readAll() {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  } catch {
    cache = { items: {} };
  }
  if (!cache.items) cache.items = {};
  return cache;
}

function get(key) {
  return readAll().items[key] || {};
}

function patch(key, changes) {
  const all = readAll();
  const cur = { ...(all.items[key] || {}) };
  for (const [k, v] of Object.entries(changes || {})) {
    const rule = FIELDS[k];
    if (!rule) continue;
    if (Array.isArray(rule)) {
      if (!rule.includes(v)) throw new Error(`잘못된 값: ${k}=${v}`);
    } else if (rule === 'boolean') {
      if (typeof v !== 'boolean') throw new Error(`잘못된 값: ${k}`);
    } else if (rule === 'links') {
      if (!Array.isArray(v) || v.length > 200) throw new Error('잘못된 관계 목록');
      for (const l of v) {
        if (!l || !LINK_PREDICATES.includes(l.p) || typeof l.o !== 'string' || !l.o.trim() || l.o.length > 300) throw new Error('잘못된 관계');
      }
      if (!v.length) { delete cur.links; continue; }
    } else if (rule === 'date') {
      if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('날짜는 YYYY-MM-DD 형식이어야 합니다');
    } else if (typeof v !== 'string' || v.length > 2000) {
      throw new Error(`잘못된 값: ${k}`);
    }
    if (v === '' || v === false) delete cur[k];
    else cur[k] = v;
  }
  cur.updatedAt = new Date().toISOString();
  all.items[key] = cur;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = META_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf8');
  fs.renameSync(tmp, META_PATH);
  return cur;
}

module.exports = { get, patch, readAll };

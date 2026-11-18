'use strict';
// 옆 패널의 프롬프트 창에서 보낸 요청을 해당 폴더에서 Claude Code(헤드리스 모드)로 실행한다.
//   claude -p --output-format stream-json --verbose [--resume <세션ID> | --continue] --permission-mode <모드>
// 프롬프트는 명령줄이 아니라 표준입력으로 넘겨서 따옴표·특수문자 문제가 없도록 한다.
const { spawn } = require('child_process');
const crypto = require('crypto');

const IS_WIN = process.platform === 'win32';
const MODES = ['acceptEdits', 'plan', 'default', 'bypassPermissions'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const runs = new Map();

function buildArgs({ sessionId, mode }) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose'];
  if (mode) {
    if (!MODES.includes(mode)) throw new Error('알 수 없는 권한 모드');
    args.push('--permission-mode', mode);
  }
  if (sessionId === 'continue') args.push('--continue');
  else if (sessionId && sessionId !== 'new') {
    if (!UUID.test(sessionId)) throw new Error('세션 ID 형식이 올바르지 않습니다');
    args.push('--resume', sessionId);
  }
  return args;
}

function safeCommand(cmd) {
  // 설정 파일에서 오는 값이지만, 셸로 넘어가므로 경로 문자만 허용
  if (!/^[\w\-./\\: ()가-힣]+$/.test(cmd)) throw new Error('claudeCommand 설정에 허용되지 않는 문자가 있습니다');
  return /\s/.test(cmd) && IS_WIN ? `"${cmd}"` : cmd;
}

function start({ cwd, prompt, sessionId, mode, command, itemKey }) {
  const args = buildArgs({ sessionId, mode });
  const id = crypto.randomUUID();
  const run = { id, itemKey, cwd, events: [], listeners: new Set(), done: false, startedAt: new Date().toISOString(), sessionId: null };
  runs.set(id, run);

  const push = (ev) => {
    if (ev.session_id && (ev.type === 'system' || ev.type === 'result' || !run.sessionId)) run.sessionId = ev.session_id;
    // 화면에 필요 없는 세부 스트림(토큰 조각, 사용량 알림 등)은 버린다
    if (ev.type === 'stream_event' || ev.type === 'rate_limit_event' || ev.type === 'user' || (ev.type === 'system' && ev.subtype !== 'init')) return;
    if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
      ev = { type: 'assistant', session_id: ev.session_id, message: { content: ev.message.content.filter((b) => b.type === 'text' || b.type === 'tool_use').map((b) => (b.type === 'text' ? { type: 'text', text: b.text } : { type: 'tool_use', name: b.name, input: b.input })) } };
    }
    if (!ev.type && 'total_cost_usd' in ev) ev.type = 'result';
    if (ev.type && !/^(system|assistant|result|eunddong_)/.test(ev.type)) return;
    run.events.push(ev);
    for (const l of run.listeners) l(ev);
  };

  let child;
  try {
    const cmd = command || 'claude';
    const env = { ...process.env, FORCE_COLOR: '0' };
    // claudeCommand 가 .js 파일이면 node 로 직접 실행 (데모·사용자 래퍼 스크립트용)
    child = /\.m?js$/i.test(cmd)
      ? spawn(process.execPath, [cmd, ...args], { cwd, windowsHide: true, env })
      : spawn(safeCommand(cmd), args, { cwd, shell: IS_WIN, windowsHide: true, env });
  } catch (e) {
    push({ type: 'eunddong_error', message: e.message });
    push({ type: 'eunddong_exit', code: -1 });
    run.done = true;
    return run;
  }
  run.child = child;
  child.stdin.on('error', () => {});
  child.stdin.end(prompt, 'utf8');

  let buf = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        push(JSON.parse(line));
      } catch {
        push({ type: 'eunddong_stdout', text: line });
      }
    }
  });
  let errBuf = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (c) => {
    errBuf += c;
    if (errBuf.length > 20000) errBuf = errBuf.slice(-20000);
  });
  child.on('error', (e) => {
    const hint = e.code === 'ENOENT' ? ' — Claude Code(claude 명령)를 찾지 못했습니다. 설정에서 실행 경로를 확인하세요.' : '';
    push({ type: 'eunddong_error', message: e.message + hint });
  });
  child.on('close', (code) => {
    if (buf.trim()) push({ type: 'eunddong_stdout', text: buf.trim() });
    if (code !== 0 && errBuf.trim()) push({ type: 'eunddong_error', message: errBuf.trim().slice(-3000) });
    run.done = true;
    push({ type: 'eunddong_exit', code, sessionId: run.sessionId });
    // 30분 뒤 메모리에서 정리
    setTimeout(() => runs.delete(id), 30 * 60 * 1000).unref();
  });
  return run;
}

function stop(id) {
  const run = runs.get(id);
  if (!run || run.done || !run.child) return false;
  if (IS_WIN) spawn('taskkill', ['/pid', String(run.child.pid), '/T', '/F'], { windowsHide: true });
  else run.child.kill('SIGINT');
  return true;
}

function get(id) {
  return runs.get(id);
}

function active() {
  return [...runs.values()].filter((r) => !r.done).map((r) => ({ id: r.id, itemKey: r.itemKey, startedAt: r.startedAt }));
}

// 사용자가 직접 대화하고 싶을 때: 새 터미널 창에서 Claude Code 를 그 폴더로 연다
function interactiveCommand(command, sessionId) {
  let cmd = safeCommand(command || 'claude');
  if (/\.m?js$/i.test(command || '')) cmd = `node "${command}"`;
  if (sessionId === 'continue') return `${cmd} --continue`;
  if (sessionId && sessionId !== 'new') {
    if (!UUID.test(sessionId)) throw new Error('세션 ID 형식이 올바르지 않습니다');
    return `${cmd} --resume ${sessionId}`;
  }
  return cmd;
}

function openTerminal(cwd, commandLine) {
  let child;
  if (IS_WIN) {
    child = spawn('cmd.exe', ['/c', `start "은똥" cmd /k ${commandLine}`], { cwd, detached: true, windowsVerbatimArguments: true, windowsHide: false, stdio: 'ignore' });
  } else if (process.platform === 'darwin') {
    child = spawn('osascript', [
      '-e', 'on run argv',
      '-e', 'tell application "Terminal" to do script "cd " & quoted form of (item 1 of argv) & " && " & (item 2 of argv)',
      '-e', 'tell application "Terminal" to activate',
      '-e', 'end run',
      cwd, commandLine,
    ], { detached: true, stdio: 'ignore' });
  } else {
    child = spawn('x-terminal-emulator', ['-e', 'bash', '-lc', `${commandLine}; exec bash`], { cwd, detached: true, stdio: 'ignore' });
  }
  child.on('error', () => {});
  child.unref();
}

function openFolder(p) {
  const bin = IS_WIN ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(bin, [p], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
}

module.exports = { start, stop, get, active, interactiveCommand, openTerminal, openFolder, MODES };

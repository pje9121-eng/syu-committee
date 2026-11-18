#!/usr/bin/env node
// 데모용 가짜 Claude Code: 실제 Claude 를 호출하지 않고 stream-json 형식 응답만 흉내 낸다.
const crypto = require('crypto');
const args = process.argv.slice(2);
const ri = args.indexOf('--resume');
const sid = ri >= 0 ? args[ri + 1] : crypto.randomUUID();
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', async () => {
  const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  out({ type: 'system', subtype: 'init', session_id: sid, model: 'demo', cwd: process.cwd() });
  await wait(400);
  out({ type: 'assistant', session_id: sid, message: { content: [{ type: 'text', text: `(데모 응답) 요청을 받았어요: “${input.trim().slice(0, 60)}”\n${process.cwd()} 폴더를 살펴볼게요.` }] } });
  await wait(500);
  out({ type: 'assistant', session_id: sid, message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'STATUS.md' } }] } });
  await wait(600);
  out({ type: 'assistant', session_id: sid, message: { content: [{ type: 'text', text: '현재 할 일 4개 중 2개가 끝났고, 다음은 “검토·수정” 단계예요. 실제 사용 시에는 Claude Code 가 이 폴더에서 바로 작업합니다.' }] } });
  out({ type: 'result', subtype: 'success', is_error: false, duration_ms: 1500, total_cost_usd: 0, session_id: sid, result: 'ok' });
});

#!/usr/bin/env node
// 데모 데이터(가짜 업무 폴더 + 가짜 Claude 기록)를 만들고 은똥을 띄운다.
//   node scripts/demo.js        → http://localhost:4950
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const APP = path.resolve(__dirname, '..');
const DEMO = path.join(APP, '.demo');
fs.rmSync(DEMO, { recursive: true, force: true });
const WS = path.join(DEMO, '업무');
const CP = path.join(DEMO, 'claude-projects');
const day = 86400000;
const ago = (d) => new Date(Date.now() - d * day);

function folder(rel, { status, files = [], sessions = [], claudeMd } = {}) {
  const dir = path.join(WS, rel);
  fs.mkdirSync(dir, { recursive: true });
  if (status) fs.writeFileSync(path.join(dir, 'STATUS.md'), status);
  if (claudeMd) fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `# ${path.basename(dir)}\n`);
  const oldest = Math.min(...files.map((f) => f[1]), 30);
  for (const n of ['STATUS.md', 'CLAUDE.md']) if (fs.existsSync(path.join(dir, n))) fs.utimesSync(path.join(dir, n), ago(oldest), ago(oldest));
  for (const [name, d] of files) {
    const f = path.join(dir, name);
    fs.writeFileSync(f, 'demo');
    fs.utimesSync(f, ago(d), ago(d));
  }
  for (const s of sessions) writeSession(dir, s);
}

function writeSession(cwd, { title, prompts, reply, d }) {
  const id = crypto.randomUUID();
  const enc = cwd.replace(/[^a-zA-Z0-9]/g, '-');
  const dir = path.join(CP, enc);
  fs.mkdirSync(dir, { recursive: true });
  const t0 = ago(d).getTime();
  const lines = [];
  prompts.forEach((p, i) => {
    const ts = new Date(t0 + i * 600000).toISOString();
    lines.push({ type: 'user', cwd, sessionId: id, timestamp: ts, gitBranch: 'HEAD', message: { role: 'user', content: p } });
    lines.push({ type: 'assistant', cwd, sessionId: id, timestamp: ts, message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'STATUS.md' } }] } });
    lines.push({ type: 'assistant', cwd, sessionId: id, timestamp: ts, message: { role: 'assistant', content: [{ type: 'text', text: i === prompts.length - 1 ? reply : '확인했어요. 진행할게요.' }] } });
  });
  if (title) lines.push({ type: 'ai-title', aiTitle: title, sessionId: id });
  const f = path.join(dir, id + '.jsonl');
  fs.writeFileSync(f, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
}

const st = (s, area, due, summary, tasks, prio = '보통', extra = '') =>
  `---\n상태: ${s}\n영역: ${area}\n마감: ${due}\n우선순위: ${prio}\n${extra}---\n# 업무\n\n## 현재 상태\n${summary}\n\n## 할 일\n${tasks.map(([t, ok]) => `- [${ok ? 'x' : ' '}] ${t}`).join('\n')}\n\n## 작업 로그\n- 2026-11-12 시작\n`;
const date = (d) => new Date(Date.now() + d * day).toISOString().slice(0, 10);

folder('01_프로젝트/2026-12 행정위원회 안건', {
  claudeMd: true,
  status: st('진행중', '행정위원회', date(4), '부서 제출 안건 6건 중 4건 취합 완료, 서식 대조 중', [['안건 접수 공문 발송', 1], ['부서별 안건 취합', 1], ['서식 6종 회의록 대조', 0], ['기획처 처장님 보고', 0]], '높음', '선행: 직원복무규정 개정\n규정: 「행정위원회규정」\n'),
  files: [['2026-11-18_안건취합본.hwp', 0.1], ['안건_서식.docx', 2]],
  sessions: [
    { title: '행정위원회 안건 작성 워크플로우', prompts: ['결의 안건은 사업계획서를 건너뛰게 바꿔 줘', '서식 6종을 회의록과 대조해서 고쳐 줘. 총무인사팀 안건과 학생처 안건 포함'], reply: '서식 6종을 대조해 수정했고, 수정안은 취소선·파란 글씨로 표시했어요.', d: 0.2 },
    { title: '안건→회의록 변환', prompts: ['안건을 회의록 형식으로 바꿔 줘'], reply: '회의록 초안을 만들었어요.', d: 3 },
  ],
});
folder('01_프로젝트/학생혁신기획단 회의록', {
  status: st('확인 필요', '학생혁신', date(2), '상품권 발송 안내문 작성 완료 — 선정 학과·발송일 확정 대기', [['회의록 작성', 1], ['안내문 작성', 1], ['선정 학과 확정', 0], ['학생처 협조 공문 발송', 0]], '보통', '기관: 학생처, 학생혁신기획단\n'),
  files: [['안내문_최종.docx', 0.3]],
  sessions: [{ title: '학생혁신기획단 회의록 작성', prompts: ['우선순위 표현 빼고 안내문 다시 써 줘'], reply: '안내문과 문자용 짧은 버전을 만들었어요. 선정 학과·발송일 빈칸을 채워 주세요.', d: 0.5 }],
});
folder('01_프로젝트/사업계획 평가 가이드', {
  status: st('검토', '사업계획', date(9), '처장님 보고자료 8쪽 완성, 일정 문구 확인 필요', [['평가 기준 정리', 1], ['보고자료 작성', 1], ['일정 확인', 0], ['기획처 예산 반영', 0]], '보통', '관련: 2026-12 행정위원회 안건\n'),
  files: [['보고자료.pdf', 0.8], ['보고자료.docx', 0.8]],
  sessions: [{ title: '사업계획 평가 가이드', prompts: ['사업계획 평가 결과를 기획처 처장님 보고자료로 정리해 줘. 성과지표 포함'], reply: 'Word와 출력용 PDF로 완성했어요. 예산 반영 일정은 확인이 필요해요.', d: 0.8 }],
});
folder('01_프로젝트/직원복무규정 개정', {
  files: [['신구대조표.hwp', 6]],
  sessions: [{ title: '직원복무규정 개정 작업', prompts: ['「직원복무규정」 제12조 신구대조표 만들어 줘. 총무인사팀 의견 반영'], reply: '신구대조표 초안을 만들었어요. 행정위원회 안건으로 올릴 수 있게 정리했어요.', d: 6 }],
});
folder('01_프로젝트/청구 페이지 UI 개선', {
  claudeMd: true,
  files: [['index.html', 20]],
  sessions: [{ title: '청구 페이지 UI/UX 개선', prompts: ['청구 페이지 버튼 정리해 줘'], reply: '버튼 배치를 정리했어요.', d: 20 }],
});
folder('02_영역/회의비 증빙', {
  status: st('진행중', '예산·증빙', '', '19회 취합본 재작성 완료, 커밋 전', [['영수증 정리', 1], ['취합본 작성', 1], ['제출', 0]]),
  files: [['19회_취합본.xlsx', 1]],
  sessions: [{ title: '회의비 증빙서 및 회의록 작성', prompts: ['행정위원회 안건 제목에 상위부서 붙여 줘 (예: 사무처 총무인사팀)'], reply: '상위부서를 붙여 19회 행정위원회 회의비 취합본을 다시 만들었어요.', d: 1.5 }],
});
folder('02_영역/모두사인 서명 요청', { files: [['서명요청.pdf', 7]], sessions: [{ title: '모두사인 서명 요청 임시저장', prompts: ['서명 요청 임시저장해 줘'], reply: '임시저장했어요.', d: 6 }] });
folder('03_자료/서식모음', { files: [['공문서식.hwp', 40], ['회의록서식.hwp', 40]] });
folder('04_보관/자유전공학부 설문조사', {
  status: st('완료', '학생지원', '', '보고서 게시 완료', [['설문', 1], ['분석', 1], ['보고서', 1]]),
  files: [['보고서.pdf', 9]],
  sessions: [{ title: '자유전공학부 설문조사 보고서', prompts: ['보고서 GitHub Pages 로 게시해 줘'], reply: '게시했어요.', d: 9 }],
});

const cfg = {
  name: '은똥', port: 4950,
  roots: [{ path: WS, label: '업무' }],
  claudeProjectsDir: CP, scanDepth: 2, activeDays: 3, idleDays: 14,
  claudeCommand: path.join(APP, 'scripts', 'fake-claude.js'),
  defaultPermissionMode: 'acceptEdits', showOutsideRoots: true,
};
fs.writeFileSync(path.join(DEMO, 'config.json'), JSON.stringify(cfg, null, 2));
console.log('데모 데이터를 만들었어요:', DEMO);
if (!process.argv.includes('--no-server')) {
  spawn(process.execPath, [path.join(APP, 'server.js'), ...(process.argv.includes('--open') ? ['--open'] : [])], {
    stdio: 'inherit',
    env: { ...process.env, EUNDDONG_CONFIG: path.join(DEMO, 'config.json'), EUNDDONG_DATA: path.join(DEMO, 'data') },
  });
}

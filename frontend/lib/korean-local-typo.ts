/** 백엔드 typo-checks 로컬 패턴과 동일 계열 — API 실패·누락 시 브라우저 폴백용 */

export type LocalTypoHit = {
  wrong: string;
  correct: string;
  context: string;
  info: string;
};

const PATTERNS: { pattern: RegExp; wrong: string; correct: string; info: string }[] = [
  { pattern: /되서/g, wrong: "되서", correct: "돼서", info: '"되어서"의 준말은 "돼서"입니다.' },
  { pattern: /됬/g, wrong: "됬", correct: "됐", info: '"되었"의 준말은 "됐"입니다.' },
  { pattern: /않될/g, wrong: "않될", correct: "안 될", info: '"안 될"이 맞습니다.' },
  { pattern: /몇일/g, wrong: "몇일", correct: "며칠", info: '"며칠"이 올바른 표기입니다.' },
  { pattern: /할께/g, wrong: "할께", correct: "할게", info: '"ㄹ게"가 올바른 표기입니다.' },
  { pattern: /할수있/g, wrong: "할수있", correct: "할 수 있", info: '의존명사 "수"는 띄어 씁니다.' },
  { pattern: /갯수/g, wrong: "갯수", correct: "개수", info: '"개수"가 올바른 표기입니다.' },
  { pattern: /어의없/g, wrong: "어의없", correct: "어이없", info: '"어이없다"가 올바른 표기입니다.' },
  { pattern: /오랫만/g, wrong: "오랫만", correct: "오랜만", info: '"오랜만"이 맞습니다.' },
  { pattern: /않되/g, wrong: "않되", correct: "안 되", info: '"안 되다"가 올바른 표기입니다.' },
  { pattern: /바램/g, wrong: "바램", correct: "바람", info: '"바람"이 올바른 표기입니다.' },
  {
    pattern: /년도/g,
    wrong: "년도",
    correct: "연도",
    info: '단어 첫머리의 "녀, 뇨, 뉴, 니" → "여, 요, 유, 이" (두음법칙)',
  },
  { pattern: /뵈요/g, wrong: "뵈요", correct: "봬요", info: '"뵈어요"의 준말은 "봬요"입니다.' },
  { pattern: /어떻해/g, wrong: "어떻해", correct: "어떡해", info: '"어떻게 해"의 준말은 "어떡해"입니다.' },
  { pattern: /할려고/g, wrong: "할려고", correct: "하려고", info: '"하려고"가 올바른 표기입니다.' },
  { pattern: /되요/g, wrong: "되요", correct: "돼요", info: '"되어요"의 준말은 "돼요"입니다.' },
  { pattern: /잇다/g, wrong: "잇다", correct: "있다", info: '"있다"가 맞습니다.' },
  { pattern: /웬지/g, wrong: "웬지", correct: "왠지", info: '"왠지"가 맞는 경우가 많습니다.' },
];

export function findLocalTypoCorrections(text: string): LocalTypoHit[] {
  if (!text?.trim()) return [];
  const out: LocalTypoHit[] = [];
  const seen = new Set<string>();

  for (const p of PATTERNS) {
    const regex = new RegExp(p.pattern.source, "g");
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const key = `${p.wrong}\0${p.correct}\0${match.index}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const start = Math.max(0, match.index - 12);
      const end = Math.min(text.length, match.index + match[0].length + 12);
      out.push({
        wrong: p.wrong,
        correct: p.correct,
        context: text.slice(start, end),
        info: p.info,
      });
    }
  }
  return out;
}

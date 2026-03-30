import type { AgendaCell } from "./agenda-types";

const KO_WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function parseLocalYmd(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function formatKoreanYmd(iso: string): string {
  const dt = parseLocalYmd(iso);
  if (!dt) return iso;
  const w = KO_WEEK[dt.getDay()];
  return `${dt.getFullYear()}.${dt.getMonth() + 1}.${dt.getDate()}.(${w})`;
}

export function formatTimeHm(isoTime: string): string {
  if (!isoTime) return isoTime;
  const m = isoTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return isoTime;
  return `${parseInt(m[1], 10)}:${m[2]}`;
}

function inclusiveDays(startIso: string, endIso: string): number {
  const a = parseLocalYmd(startIso);
  const b = parseLocalYmd(endIso);
  if (!a || !b) return 0;
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return diff >= 0 ? diff + 1 : 0;
}

/** 약 11개월·1년 근접 구간부터 년 단위 */
const RANGE_LABEL_YEAR_MIN_DAYS = 330;
/** 약 1개월 이상은 개월 단위 */
const RANGE_LABEL_MONTH_MIN_DAYS = 28;

/** 기간 모드: 같은 해이면 종료일 연도 생략 */
export function formatRangePeriodLine(startIso: string, endIso: string): string {
  const days = inclusiveDays(startIso, endIso);
  if (days <= 0) return "";
  const start = parseLocalYmd(startIso);
  const end = parseLocalYmd(endIso);
  if (!start || !end) return "";
  const sy = start.getFullYear();
  const ey = end.getFullYear();
  const w = KO_WEEK[end.getDay()];
  const startStr = formatKoreanYmd(startIso);
  const endPart =
    sy === ey ? `${end.getMonth() + 1}.${end.getDate()}.(${w})` : formatKoreanYmd(endIso);

  let bracket: string;
  if (days >= RANGE_LABEL_YEAR_MIN_DAYS) {
    bracket = `${Math.max(1, Math.round(days / 365))}년`;
  } else if (days >= RANGE_LABEL_MONTH_MIN_DAYS) {
    bracket = `${Math.max(1, Math.round(days / 30))}개월`;
  } else {
    bracket = `${days}일`;
  }
  return `${startStr}~${endPart}[${bracket}]`;
}

/** DATE_RANGE 수식 셀의 화면·미리보기용 문구 (저장된 text와 다를 수 있음 → 동기화 필요) */
export function getDateRangeFormulaDisplayText(
  cell: Pick<AgendaCell, "formula" | "scheduleKind" | "dateStart" | "dateEnd" | "timeStart" | "timeEnd">
): string {
  if (cell.formula !== "DATE_RANGE") return "";
  const kind = cell.scheduleKind ?? "range";
  if (kind === "day") {
    const ds = cell.dateStart;
    const ts = cell.timeStart;
    const te = cell.timeEnd;
    if (ds && ts && te) {
      return `${formatKoreanYmd(ds)} ${formatTimeHm(ts)}-${formatTimeHm(te)}`;
    }
    return "";
  }
  const ds = cell.dateStart;
  const de = cell.dateEnd;
  if (ds && de) {
    let s = ds;
    let e = de;
    if (s > e) [s, e] = [e, s];
    return formatRangePeriodLine(s, e);
  }
  return "";
}

/** 표시문과 다르면 true (로드 직후 text 정규화용) */
export function agendaRowsDateRangeTextOutOfSync(rows: AgendaCell[][]): boolean {
  for (const row of rows) {
    for (const cell of row) {
      if (cell.formula !== "DATE_RANGE") continue;
      const computed = getDateRangeFormulaDisplayText(cell);
      if (computed !== (cell.text ?? "")) return true;
    }
  }
  return false;
}

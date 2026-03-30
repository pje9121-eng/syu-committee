/** API `handlingDepartments` 요소와 호환 */
export type HandlingDepartmentLike = {
  id?: number;
  code?: string | null;
};

/**
 * 안건 제목 옆 `(부서:코드)` 접미사. code가 없으면 id로 표기.
 */
export function formatAgendaTitleLine(
  title: string,
  handlingDepartments?: HandlingDepartmentLike[] | null,
): string {
  if (!title) return title;
  if (!handlingDepartments?.length) return title;
  const codes = handlingDepartments
    .map((d) => {
      const c = d.code != null && String(d.code).trim() !== ""
        ? String(d.code).trim()
        : d.id != null
          ? String(d.id)
          : "";
      return c;
    })
    .filter(Boolean);
  if (!codes.length) return title;
  const suffix =
    codes.length === 1
      ? `(부서:${codes[0]})`
      : `(부서:${codes.join(", ")})`;
  return `${title} ${suffix}`;
}

/** 대시보드·마이페이지 등 목록용 — API 원본 행은 그대로 두지 않고 표시만 묶음 */

export type DraftDedupeAgenda = {
  id: number;
  title: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  amendmentOfId?: number | null;
  meeting?: { id: number; title?: string };
};

export function agendaUpdatedMs(a: DraftDedupeAgenda): number {
  const raw = a.updatedAt ?? a.createdAt;
  if (raw) return new Date(raw).getTime();
  return 0;
}

/**
 * 같은 회의·같은 제목의 임시저장 원안이 여러 행이면 최신(updatedAt 우선) 1건만 유지.
 * 수정결의 초안은 amendmentOfId 당 1건.
 */
export function dedupeDraftAgendasForDashboard<T extends DraftDedupeAgenda>(
  agendas: T[],
): T[] {
  const nonDraft = agendas.filter((a) => a.status !== "draft");
  const drafts = agendas.filter((a) => a.status === "draft");
  const byKey = new Map<string, T>();

  for (const a of drafts) {
    const key = a.amendmentOfId
      ? `amend:${a.amendmentOfId}`
      : `plain:${a.meeting?.id ?? "none"}::${a.title.trim()}`;
    const prev = byKey.get(key);
    if (!prev || agendaUpdatedMs(a) > agendaUpdatedMs(prev)) {
      byKey.set(key, a);
    }
  }

  return [...nonDraft, ...byKey.values()];
}

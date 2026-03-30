"use client";

import type { AgendaSection } from "@/components/agenda/section-card";

function normBody(s: AgendaSection): string {
  if (s.sectionType === "table") {
    return JSON.stringify(s.tableData?.rows ?? []);
  }
  if (s.sectionType === "date") {
    return `${s.content || ""}|${s.dateEndContent || ""}|${s.isDateRange ? "1" : "0"}`;
  }
  if (s.sectionType === "amount") {
    return s.content || "";
  }
  if (s.sectionType === "dropdown") {
    return s.content || "";
  }
  if (s.sectionType === "estimate") {
    return JSON.stringify(s.estimateVendors || []);
  }
  return s.content || "";
}

export function AmendmentDiffView({
  original,
  revised,
  onlyChanged,
}: {
  original: AgendaSection[];
  revised: AgendaSection[];
  onlyChanged?: boolean;
}) {
  const n = Math.max(original.length, revised.length);
  const rows: { idx: number; title: string; changed: boolean; o: AgendaSection | null; r: AgendaSection | null }[] = [];

  for (let i = 0; i < n; i++) {
    const o = original[i] ?? null;
    const r = revised[i] ?? null;
    const title = (r?.title || o?.title || `항목 ${i + 1}`).trim();
    const oldText = o ? `${o.title}\n${normBody(o)}`.trim() : "";
    const newText = r ? `${r.title}\n${normBody(r)}`.trim() : "";
    const changed = oldText !== newText;
    if (onlyChanged && !changed) continue;
    rows.push({ idx: i, title, changed, o, r });
  }

  return (
    <div className="space-y-4 text-sm">
      {rows.map(({ idx, title, changed, o, r }) => (
        <div
          key={idx}
          className={`rounded-lg border p-3 ${changed ? "border-amber-200 bg-amber-50/50" : "border-gray-200 bg-white"}`}
        >
          <div className="font-semibold text-gray-800 mb-2">{title}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-gray-500 mb-1">원안</div>
              <div className="whitespace-pre-wrap text-gray-700 rounded bg-gray-50 p-2 min-h-[48px]">
                {o ? (
                  changed ? (
                    <span className="text-red-600 line-through">{`${o.title}\n${normBody(o)}`.trim() || "(없음)"}</span>
                  ) : (
                    `${o.title}\n${normBody(o)}`.trim() || "(없음)"
                  )
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500 mb-1">수정안</div>
              <div className="whitespace-pre-wrap text-gray-700 rounded bg-gray-50 p-2 min-h-[48px]">
                {r ? (
                  changed ? (
                    <span className="text-blue-600 font-bold">{`${r.title}\n${normBody(r)}`.trim() || "(없음)"}</span>
                  ) : (
                    `${r.title}\n${normBody(r)}`.trim() || "(없음)"
                  )
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

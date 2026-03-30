import type { AgendaSection, TableCell } from "@/components/agenda/section-card";

export type DisplayParagraphBlock = { type: "paragraph"; text: string };
export type DisplayTableBlock = {
  type: "table";
  caption?: string;
  columns: number;
  rows: TableCell[][];
};
/** 라벨·값 한 줄 (금액, 계정과목, 업체선정방법 등) */
export type DisplayFieldRowBlock = {
  type: "fieldRow";
  label: string;
  value: string;
  variant?: "default" | "amount";
};
export type AgendaDisplayBlock =
  | DisplayParagraphBlock
  | DisplayTableBlock
  | DisplayFieldRowBlock;

/** 금액 숫자 표기 뒤 부가세 포함 문구 (관리·담당자·PDF 동일 정책) */
export function appendVatIncludedForAmountDisplay(value: string): string {
  const v = (value ?? "").trim();
  if (!v || v === "—" || v === "-") return v;
  if (/VAT|vat|부가가치세|세액\s*포함|\(VAT\s*포함\)/.test(v)) return v;
  return `${v} (VAT 포함)`;
}

/** 라벨이 금액·예산 성격일 때 본문 숫자에 천 단위 쉼표 적용 */
export function formatBodyNumericIfNeeded(label: string, body: string): string {
  const raw = body.trim();
  if (!raw) return body;
  if (!/금액|예산\s*액|\(예산\)|비용\s*금액|견적\s*금액/.test(label)) return body;
  const n = Number(raw.replace(/[^0-9]/g, "") || 0);
  if (n <= 0) return body;
  return n.toLocaleString("ko-KR");
}

function flattenSections(sections: AgendaSection[]): AgendaSection[] {
  const out: AgendaSection[] = [];
  for (const s of sections) {
    if (s.sectionType === "group" && s.children?.length) {
      out.push(...flattenSections(s.children));
    } else {
      out.push(s);
    }
  }
  return out;
}

function sectionToDisplayBlock(s: AgendaSection): AgendaDisplayBlock | null {
  if (s.sectionType === "table") {
    if (s.tableData?.rows?.length) {
      return {
        type: "table",
        caption: s.tableData.caption || s.title,
        columns: s.tableData.columns || 2,
        rows: s.tableData.rows,
      };
    }
    return {
      type: "paragraph",
      text: s.title ? `[${s.title}]\n(표 내용 없음)` : "(표 내용 없음)",
    };
  }

  let body = s.content ?? "";

  if (s.sectionType === "amount") {
    const n = Number(body.replace(/[^0-9]/g, "") || 0);
    const formatted =
      n > 0 ? n.toLocaleString("ko-KR") : body.trim() || "—";
    return {
      type: "fieldRow",
      label: "금액(원)",
      value: appendVatIncludedForAmountDisplay(formatted),
      variant: "amount",
    };
  }

  if (s.sectionType === "estimate" && s.estimateVendors?.length) {
    const vendors = s.estimateVendors;
    const headerRow: TableCell[] = [
      { text: "선정", isHeader: true, align: "center" },
      { text: "업체명", isHeader: true, align: "center" },
      {
        text: "견적금액",
        headerSubtext: "원 · VAT 포함",
        isHeader: true,
        align: "center",
        columnKind: "money",
      },
    ];
    const dataRows: TableCell[][] = vendors.map((v) => {
      const selected = !!v.isSelected;
      const tone = selected ? ("selected" as const) : ("neutral" as const);
      const n = Number(String(v.amount || "").replace(/[^0-9]/g, "") || 0);
      const amtLine =
        n > 0
          ? appendVatIncludedForAmountDisplay(
              `금액(원) : ${n.toLocaleString("ko-KR")}`,
            )
          : "금액(원) : —";
      return [
        {
          text: selected ? "● 선정" : "—",
          align: "center",
          bold: selected,
          rowTone: tone,
        },
        { text: (v.name || "").trim() || "—", align: "center", rowTone: tone },
        {
          text: amtLine,
          align: "center",
          rowTone: tone,
          columnKind: "money",
        },
      ];
    });
    return {
      type: "table",
      caption: s.title ? `${s.title} · 견적 비교` : "견적 비교",
      columns: 3,
      rows: [headerRow, ...dataRows],
    };
  }

  const titleTrim = (s.title || "").trim();
  if (
    s.sectionType === "paragraph" &&
    (titleTrim === "계정과목" || titleTrim === "업체선정방법")
  ) {
    body = formatBodyNumericIfNeeded(titleTrim, body);
    const value = body.trim() || "—";
    return {
      type: "fieldRow",
      label: titleTrim,
      value,
      variant: "default",
    };
  }

  if (s.sectionType === "date") {
    body = s.isDateRange && s.dateEndContent
      ? `${body} ~ ${s.dateEndContent}`
      : body;
  } else if (s.sectionType === "dropdown" && s.dropdownOptions?.length) {
    const label =
      s.dropdownOptions.find((o) => o.value === body)?.label || body;
    body = label;
  } else {
    body = formatBodyNumericIfNeeded(s.title || "", body);
  }

  const text = s.title ? `[${s.title}]\n${body}` : body;
  return { type: "paragraph", text };
}

export function normalizeTableRows(rows: unknown): TableCell[][] {
  if (!Array.isArray(rows)) return [];
  return (rows as unknown[]).map((row) => {
    if (Array.isArray(row)) {
      return row.map((cell) =>
        typeof cell === "string" ? { text: cell } : (cell as TableCell),
      );
    }
    if (row && typeof row === "object" && Array.isArray((row as { cells?: string[] }).cells)) {
      return ((row as { cells: string[] }).cells || []).map((c) => ({
        text: c ?? "",
      }));
    }
    return [];
  });
}

/** text 단일 필드에 `[라벨]\\n본문`만 있는 예전 저장 형식 분리 */
function splitInlineBracketLabel(text: string): { title: string; body: string } | null {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const m = /^\[(.+)]$/.exec((lines[0] || "").trim());
  if (!m) return null;
  return { title: m[1], body: lines.slice(1).join("\n") };
}

/** 견적 비교 표(구버전 헤더/셀) → 현재 표현 규격으로 보정 */
function upgradeEstimateTableRows(rows: TableCell[][]): TableCell[][] {
  if (!rows.length || rows[0].length < 3) return rows;
  const h = rows[0];
  const h0 = (h[0]?.text || "").trim();
  const h1 = (h[1]?.text || "").trim();
  const h2raw = (h[2]?.text || "").replace(/\s/g, "");
  const looksEstimate =
    /선정/.test(h0) &&
    /업체/.test(h1) &&
    (/견적/.test(h2raw) || /VAT/.test(h2raw) || /금액/.test(h2raw));
  if (!looksEstimate) return rows;

  const fmtAmount = (raw: string, rowTone?: "selected" | "neutral"): TableCell => {
    const t = (raw || "").trim();
    if (/금액\s*\(\s*원\s*\)\s*:/.test(t)) {
      return {
        text: appendVatIncludedForAmountDisplay(t),
        align: "center",
        rowTone,
        columnKind: "money",
      };
    }
    const n = Number(t.replace(/[^0-9]/g, "") || 0);
    const line =
      n > 0
        ? appendVatIncludedForAmountDisplay(
            `금액(원) : ${n.toLocaleString("ko-KR")}`,
          )
        : "금액(원) : —";
    return {
      text: line,
      align: "center",
      rowTone,
      columnKind: "money",
    };
  };

  const head: TableCell[] = [
    { text: "선정", isHeader: true, align: "center" },
    { text: "업체명", isHeader: true, align: "center" },
    {
      text: "견적금액",
      headerSubtext: "원 · VAT 포함",
      isHeader: true,
      align: "center",
      columnKind: "money",
    },
  ];

  const body = rows.slice(1).map((row) => {
    const r = [...row];
    while (r.length < 3) r.push({ text: "" });
    const sel = (r[0]?.text || "").includes("선정");
    const tone = sel ? ("selected" as const) : ("neutral" as const);
    return [
      {
        ...(r[0] || { text: "—" }),
        align: "center" as const,
        rowTone: tone,
      },
      {
        ...(r[1] || { text: "—" }),
        align: "center" as const,
        rowTone: tone,
      },
      fmtAmount(r[2]?.text || "", tone),
    ];
  });

  return [head, ...body];
}

/** `[라벨]` 문단 → fieldRow 로 승격 (금액·계정·업체선정 등) */
function paragraphToFieldRowIfApplicable(
  block: DisplayParagraphBlock,
): AgendaDisplayBlock {
  const split = splitInlineBracketLabel(block.text.trim());
  if (!split) return block;
  const { title, body } = split;
  const t = title.trim();
  const b = body.trim();

  if (t === "금액" || t === "예산액" || /^\(예산\)\s*금액$/.test(t)) {
    const n = Number(b.replace(/[^0-9]/g, "") || 0);
    const formatted = n > 0 ? n.toLocaleString("ko-KR") : b || "—";
    return {
      type: "fieldRow",
      label: "금액(원)",
      value: appendVatIncludedForAmountDisplay(formatted),
      variant: "amount",
    };
  }
  const v = b === "" ? "—" : formatBodyNumericIfNeeded(t, b);
  return {
    type: "fieldRow",
    label: t,
    value: v.trim() || "—",
    variant: "default",
  };
}

function normalizePresentationBlocks(
  blocks: AgendaDisplayBlock[],
): AgendaDisplayBlock[] {
  return blocks.map((block) => {
    if (block.type === "table") {
      const rows = upgradeEstimateTableRows(block.rows);
      return { ...block, rows };
    }
    if (block.type === "paragraph") {
      return paragraphToFieldRowIfApplicable(block);
    }
    return block;
  });
}

function normalizeLegacyBlock(b: Record<string, unknown>): AgendaDisplayBlock | null {
  if (b.type === "table") {
    const columns = typeof b.columns === "number" ? b.columns : 2;
    return {
      type: "table",
      caption: (b.caption as string) || undefined,
      columns,
      rows: normalizeTableRows(b.rows),
    };
  }
  if (b.type === "paragraph") {
    let title = typeof b.title === "string" ? b.title : "";
    let rawText =
      (typeof b.text === "string" ? b.text : null) ??
      (typeof b.content === "string" ? b.content : "") ??
      "";
    if (!title && rawText) {
      const split = splitInlineBracketLabel(rawText);
      if (split) {
        title = split.title;
        rawText = split.body;
      }
    }
    let text: string;
    if (title) {
      const body = formatBodyNumericIfNeeded(title, rawText);
      text = rawText !== "" ? `[${title}]\n${body}` : `[${title}]`;
    } else {
      text = rawText;
    }
    return { type: "paragraph", text };
  }
  return null;
}

/**
 * DB/API contentJson → 화면용 블록
 * - sections 가 있으면 우선 (표·금액 등 구조 유지)
 * - 없으면 blocks 정규화 (title+text 병합, 표 행 형식 통일)
 */
export function getDisplayBlocksFromContentJson(
  contentJson:
    | { blocks?: Record<string, unknown>[]; sections?: AgendaSection[] }
    | null
    | undefined,
): AgendaDisplayBlock[] {
  if (!contentJson) return [];

  if (
    contentJson.sections &&
    Array.isArray(contentJson.sections) &&
    contentJson.sections.length > 0
  ) {
    const flat = flattenSections(contentJson.sections as AgendaSection[]);
    const raw = flat
      .map(sectionToDisplayBlock)
      .filter(Boolean) as AgendaDisplayBlock[];
    return normalizePresentationBlocks(raw);
  }

  const blocks = contentJson.blocks || [];
  const raw = blocks
    .map((b) => normalizeLegacyBlock(b as Record<string, unknown>))
    .filter(Boolean) as AgendaDisplayBlock[];
  return normalizePresentationBlocks(raw);
}

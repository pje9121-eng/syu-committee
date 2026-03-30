"use client";

import type { ReactNode } from "react";
import type { TableCell } from "@/components/agenda/section-card";
import type { AgendaDisplayBlock } from "@/lib/agenda-content-display";
import { formatBodyNumericIfNeeded } from "@/lib/agenda-content-display";
import { getDateRangeFormulaDisplayText } from "@/lib/agenda-date-range-display";

type Variant = "modal" | "page";

const PALETTE: Record<
  Variant,
  {
    text: string;
    muted: string;
    border: string;
    labelBg: string;
    labelText: string;
    cardBg: string;
    tableHeadBg: string;
  }
> = {
  modal: {
    text: "#374151",
    muted: "#6b7280",
    border: "#e5e7eb",
    labelBg: "#f1f5f9",
    labelText: "#1e40af",
    cardBg: "#ffffff",
    tableHeadBg: "#f3f4f6",
  },
  page: {
    text: "var(--su-text)",
    muted: "var(--su-text-muted)",
    border: "var(--su-border)",
    labelBg: "var(--su-bg)",
    labelText: "var(--su-primary)",
    cardBg: "var(--su-card-bg)",
    tableHeadBg: "var(--su-bg)",
  },
};

function parseLabeledParagraph(text: string): {
  label: string;
  body: string;
} | null {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const first = (lines[0] || "").trim();
  const m = /^\[(.+)]$/.exec(first);
  if (!m || lines.length < 2) return null;
  return { label: m[1], body: lines.slice(1).join("\n") };
}

function formatCellDisplay(cell: TableCell): string {
  if (cell.formula === "DATE_RANGE") {
    return getDateRangeFormulaDisplayText(cell) || cell.text;
  }
  return cell.text ?? "";
}

function renderTableCellContent(cell: TableCell, muted: string): ReactNode {
  if (cell.formula === "DATE_RANGE") {
    return getDateRangeFormulaDisplayText(cell) || cell.text;
  }
  if (cell.isHeader && cell.headerSubtext) {
    const subColor = muted;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 4,
          lineHeight: 1.28,
          textAlign: "center",
        }}
      >
        <span
          style={{
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: "-0.02em",
          }}
        >
          {cell.text}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: subColor,
            opacity: 0.92,
            letterSpacing: "0.03em",
          }}
        >
          {cell.headerSubtext}
        </span>
      </div>
    );
  }
  return formatCellDisplay(cell);
}

function renderTableRows(
  rows: TableCell[][],
  options: {
    c: (typeof PALETTE)["modal"];
    startIndex: number;
    isHeaderRow: boolean;
    variant: Variant;
  },
) {
  const { c, startIndex, isHeaderRow, variant } = options;
  return rows.map((row, rowIndex) => {
    const globalIndex = startIndex + rowIndex;
    return (
      <tr key={`${isHeaderRow ? "h" : "b"}-${globalIndex}`}>
        {row.map((cell, cellIndex) => {
          if (cell.merged) return null;
          const isSel = cell.rowTone === "selected";
          const isMoney = cell.columnKind === "money";
          const headerAlign = cell.isHeader
            ? "center"
            : cell.align || "left";
          const CellTag = isHeaderRow ? "th" : "td";
          const bodyBg =
            isSel && !isHeaderRow
              ? variant === "page"
                ? "var(--su-bg-soft)"
                : "#f3f4f6"
              : c.cardBg;
          return (
            <CellTag
              key={cellIndex}
              scope={isHeaderRow && !cell.merged ? "col" : undefined}
              colSpan={
                cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined
              }
              rowSpan={
                cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined
              }
              style={{
                border: `1px solid ${c.border}`,
                padding: "10px 12px",
                background: cell.isHeader ? c.tableHeadBg : bodyBg,
                fontWeight: cell.isHeader || cell.bold ? 600 : isMoney ? 500 : 400,
                textAlign: headerAlign,
                verticalAlign: "middle",
                whiteSpace: "pre-wrap",
                color: c.text,
                fontVariantNumeric: isMoney ? "tabular-nums" : undefined,
              }}
            >
              {renderTableCellContent(cell, c.muted)}
            </CellTag>
          );
        })}
      </tr>
    );
  });
}

export default function AgendaContentRenderer({
  blocks,
  variant = "modal",
}: {
  blocks: AgendaDisplayBlock[];
  variant?: Variant;
}) {
  const c = PALETTE[variant];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 22,
      }}
    >
      {blocks.map((block, index) => {
        if (block.type === "fieldRow") {
          const isAmt = block.variant === "amount";
          return (
            <section
              key={index}
              style={{ margin: 0 }}
              aria-label={block.label}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "baseline",
                  gap: "6px 10px",
                  padding: "14px 18px",
                  borderRadius: 10,
                  border: `1px solid ${c.border}`,
                  background: c.cardBg,
                  boxShadow: `inset 3px 0 0 0 ${c.labelText}, 0 1px 2px rgba(15,23,42,0.04)`,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: c.labelText,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {block.label}
                </span>
                <span
                  style={{
                    color: c.muted,
                    fontWeight: 600,
                    fontSize: 13,
                  }}
                >
                  :
                </span>
                <span
                  style={{
                    fontSize: isAmt ? 15 : 14,
                    fontWeight: isAmt ? 600 : 500,
                    color: c.text,
                    fontVariantNumeric: "tabular-nums",
                    letterSpacing: isAmt ? "-0.01em" : undefined,
                    lineHeight: 1.65,
                    whiteSpace: "pre-wrap",
                    flex: "1 1 220px",
                  }}
                >
                  {block.value}
                </span>
              </div>
            </section>
          );
        }

        if (block.type === "table") {
          const useThead =
            block.rows.length > 0 &&
            block.rows[0].length > 0 &&
            block.rows[0].every((cell) => cell.isHeader);
          const headRows = useThead ? [block.rows[0]] : [];
          const bodyRows = useThead ? block.rows.slice(1) : block.rows;

          return (
            <section key={index} style={{ margin: 0 }}>
              {block.caption ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      width: 4,
                      alignSelf: "stretch",
                      minHeight: 20,
                      borderRadius: 2,
                      background: c.labelText,
                      flexShrink: 0,
                    }}
                  />
                  <h3
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      color: c.text,
                      margin: 0,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {block.caption}
                  </h3>
                </div>
              ) : null}
              <div
                style={{
                  overflowX: "auto",
                  border: `1px solid ${c.border}`,
                  borderRadius: 10,
                  background: c.cardBg,
                  boxShadow: "0 1px 3px rgba(15,23,42,0.06)",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 13,
                    minWidth: 280,
                  }}
                >
                  {useThead ? (
                    <thead>
                      {renderTableRows(headRows, {
                        c,
                        startIndex: 0,
                        isHeaderRow: true,
                        variant,
                      })}
                    </thead>
                  ) : null}
                  <tbody>
                    {renderTableRows(bodyRows, {
                      c,
                      startIndex: useThead ? 1 : 0,
                      isHeaderRow: false,
                      variant,
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        }

        const text = block.text?.trim() ? block.text : "";
        const labeled = text ? parseLabeledParagraph(text) : null;

        if (labeled) {
          const body =
            labeled.body.trim() === ""
              ? ""
              : formatBodyNumericIfNeeded(labeled.label, labeled.body);
          return (
            <section key={index} style={{ margin: 0 }} aria-label={labeled.label}>
              <div
                style={{
                  border: `1px solid ${c.border}`,
                  borderRadius: 10,
                  background: c.cardBg,
                  padding: "14px 18px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "baseline",
                  gap: "6px 10px",
                  boxShadow: `inset 3px 0 0 0 ${c.labelText}, 0 1px 2px rgba(15,23,42,0.04)`,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: c.labelText,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {labeled.label}
                </span>
                <span style={{ color: c.muted, fontWeight: 600 }}>:</span>
                <span
                  style={{
                    flex: "1 1 220px",
                    fontSize: 14,
                    lineHeight: 1.65,
                    whiteSpace: "pre-wrap",
                    color: body ? c.text : c.muted,
                    fontWeight: body ? 500 : 400,
                  }}
                >
                  {body || "—"}
                </span>
              </div>
            </section>
          );
        }

        return (
          <section
            key={index}
            style={{
              margin: 0,
              fontSize: 14,
              lineHeight: 1.8,
              color: c.text,
              whiteSpace: "pre-wrap",
              padding: "14px 18px",
              background: c.labelBg,
              borderRadius: 10,
              border: `1px solid ${c.border}`,
              boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
            }}
          >
            {text || (
              <span style={{ color: c.muted, fontStyle: "italic" }}>
                (내용이 입력되지 않았습니다)
              </span>
            )}
          </section>
        );
      })}
    </div>
  );
}

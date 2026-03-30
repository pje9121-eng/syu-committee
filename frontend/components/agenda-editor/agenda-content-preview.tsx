"use client";

import { cn } from "@/lib/utils";
import type { AgendaContent } from "@/lib/agenda-types";
import { getDateRangeFormulaDisplayText } from "@/lib/agenda-date-range-display";

interface AgendaContentPreviewProps {
  content: AgendaContent;
  title?: string;
  documentNumber?: string;
  meetingInfo?: {
    committeeName?: string;
    meetingDate?: string;
  };
}

export function AgendaContentPreview({
  content,
  title,
  documentNumber,
  meetingInfo,
}: AgendaContentPreviewProps) {
  return (
    <div className="bg-white p-8 shadow-lg border border-gray-200 max-w-4xl mx-auto">
      {/* 문서 헤더 */}
      {(documentNumber || title) && (
        <div className="mb-8 text-center">
          {documentNumber && (
            <h1 className="text-xl font-bold text-[#0066b3] mb-2">
              {documentNumber}
            </h1>
          )}
          {title && (
            <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
          )}
          {meetingInfo && (
            <p className="text-sm text-gray-600 mt-2">
              {meetingInfo.committeeName && `${meetingInfo.committeeName} • `}
              {meetingInfo.meetingDate && meetingInfo.meetingDate}
            </p>
          )}
        </div>
      )}

      {/* 블록 렌더링 */}
      <div className="space-y-6">
        {content.blocks.map((block, index) => {
          if (block.type === "paragraph") {
            return (
              <p key={index} className="text-gray-800 leading-relaxed whitespace-pre-wrap">
                {block.text}
              </p>
            );
          }

          if (block.type === "table") {
            return (
              <div key={index} className="overflow-x-auto">
                {block.caption && (
                  <p className="text-sm font-semibold text-gray-700 mb-2">
                    {block.caption}
                  </p>
                )}
                <table className="w-full border-collapse border-2 border-[#0066b3]">
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, colIndex) => {
                          if (cell.merged) return null;
                          const CellTag = cell.isHeader ? "th" : "td";
                          return (
                            <CellTag
                              key={colIndex}
                              rowSpan={cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined}
                              colSpan={cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined}
                              className={cn(
                                "border border-gray-300 px-3 py-2 text-sm",
                                cell.isHeader && "bg-[#f0f7ff] font-semibold text-[#0066b3]",
                                cell.bold && "font-semibold",
                                cell.align === "center" && "text-center",
                                cell.align === "right" && "text-right"
                              )}
                            >
                              {cell.formula === "DATE_RANGE"
                                ? getDateRangeFormulaDisplayText(cell) || cell.text
                                : cell.text}
                            </CellTag>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}


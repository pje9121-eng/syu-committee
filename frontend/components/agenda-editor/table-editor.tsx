"use client";

import { useState, useCallback } from "react";
import {
  Plus,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Merge,
  Split,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AgendaCell, AgendaTableBlock } from "@/lib/agenda-types";

interface TableEditorProps {
  table: AgendaTableBlock;
  onChange: (table: AgendaTableBlock) => void;
  onRemove: () => void;
}

export function TableEditor({ table, onChange, onRemove }: TableEditorProps) {
  const [selectedCells, setSelectedCells] = useState<[number, number][]>([]);

  const updateCell = useCallback(
    (rowIndex: number, colIndex: number, updates: Partial<AgendaCell>) => {
      const newRows = [...table.rows];
      newRows[rowIndex] = [...newRows[rowIndex]];
      newRows[rowIndex][colIndex] = {
        ...newRows[rowIndex][colIndex],
        ...updates,
      };
      onChange({ ...table, rows: newRows });
    },
    [table, onChange]
  );

  const addRow = useCallback(
    (position: "top" | "bottom") => {
      const newRow: AgendaCell[] = Array(table.columns)
        .fill(null)
        .map(() => ({ text: "", align: "left" }));
      const newRows =
        position === "top" ? [newRow, ...table.rows] : [...table.rows, newRow];
      onChange({ ...table, rows: newRows });
    },
    [table, onChange]
  );

  const removeRow = useCallback(
    (index: number) => {
      if (table.rows.length <= 1) return;
      const newRows = table.rows.filter((_, i) => i !== index);
      onChange({ ...table, rows: newRows });
    },
    [table, onChange]
  );

  const addColumn = useCallback(
    (position: "left" | "right") => {
      const newRows = table.rows.map((row) => {
        const newCell: AgendaCell = { text: "", align: "left" };
        return position === "left" ? [newCell, ...row] : [...row, newCell];
      });
      onChange({ ...table, columns: table.columns + 1, rows: newRows });
    },
    [table, onChange]
  );

  const removeColumn = useCallback(
    (index: number) => {
      if (table.columns <= 1) return;
      const newRows = table.rows.map((row) => row.filter((_, i) => i !== index));
      onChange({ ...table, columns: table.columns - 1, rows: newRows });
    },
    [table, onChange]
  );

  const toggleHeader = useCallback(
    (rowIndex: number) => {
      const newRows = [...table.rows];
      newRows[rowIndex] = newRows[rowIndex].map((cell) => ({
        ...cell,
        isHeader: !cell.isHeader,
      }));
      onChange({ ...table, rows: newRows });
    },
    [table, onChange]
  );

  const setAlignment = useCallback(
    (
      rowIndex: number,
      colIndex: number,
      align: "left" | "center" | "right"
    ) => {
      updateCell(rowIndex, colIndex, { align });
    },
    [updateCell]
  );

  return (
    <div className="space-y-3 border border-su-border rounded-lg p-4 bg-white">
      {/* 테이블 캡션 */}
      <div className="flex items-center gap-2">
        <Input
          placeholder="테이블 제목 (선택사항)"
          value={table.caption || ""}
          onChange={(e) => onChange({ ...table, caption: e.target.value })}
          className="max-w-xs"
        />
        <Button variant="ghost" size="sm" onClick={onRemove} className="text-red-500 hover:text-red-600 hover:bg-red-50">
          <Trash2 className="h-4 w-4 mr-1" />
          테이블 삭제
        </Button>
      </div>

      {/* 행/열 추가 버튼 */}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => addRow("top")}>
          <Plus className="h-4 w-4 mr-1" />
          위에 행 추가
        </Button>
        <Button variant="secondary" size="sm" onClick={() => addRow("bottom")}>
          <Plus className="h-4 w-4 mr-1" />
          아래에 행 추가
        </Button>
        <Button variant="secondary" size="sm" onClick={() => addColumn("left")}>
          <Plus className="h-4 w-4 mr-1" />
          왼쪽에 열 추가
        </Button>
        <Button variant="secondary" size="sm" onClick={() => addColumn("right")}>
          <Plus className="h-4 w-4 mr-1" />
          오른쪽에 열 추가
        </Button>
      </div>

      {/* 테이블 에디터 */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-su-border">
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, colIndex) => (
                  <td
                    key={colIndex}
                    className={cn(
                      "border border-su-border p-1 min-w-[100px]",
                      cell.isHeader && "bg-su-primary/10 font-semibold"
                    )}
                    rowSpan={cell.rowSpan || 1}
                    colSpan={cell.colSpan || 1}
                  >
                    <div className="space-y-1">
                      <Input
                        value={cell.text}
                        onChange={(e) =>
                          updateCell(rowIndex, colIndex, { text: e.target.value })
                        }
                        className={cn(
                          "border-0 bg-transparent p-1 h-8 text-sm",
                          cell.align === "center" && "text-center",
                          cell.align === "right" && "text-right"
                        )}
                        placeholder="내용 입력"
                      />
                      <div className="flex items-center gap-1 justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            setAlignment(rowIndex, colIndex, "left")
                          }
                          className={cn(
                            "p-1 rounded hover:bg-gray-100",
                            cell.align === "left" && "bg-su-primary/20"
                          )}
                        >
                          <AlignLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAlignment(rowIndex, colIndex, "center")
                          }
                          className={cn(
                            "p-1 rounded hover:bg-gray-100",
                            cell.align === "center" && "bg-su-primary/20"
                          )}
                        >
                          <AlignCenter className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAlignment(rowIndex, colIndex, "right")
                          }
                          className={cn(
                            "p-1 rounded hover:bg-gray-100",
                            cell.align === "right" && "bg-su-primary/20"
                          )}
                        >
                          <AlignRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </td>
                ))}
                {/* 행 작업 버튼 */}
                <td className="border-0 p-1 w-28">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleHeader(rowIndex)}
                      className={cn(
                        "px-2 py-1 text-xs rounded whitespace-nowrap",
                        row[0]?.isHeader
                          ? "bg-su-primary text-white"
                          : "bg-gray-100 hover:bg-gray-200"
                      )}
                      title="이 행을 제목 행으로 설정합니다"
                    >
                      제목
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRow(rowIndex)}
                      className="p-1 text-red-500 hover:bg-red-50 rounded"
                      title="행 삭제"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {/* 열 삭제 버튼 행 */}
            <tr>
              {Array.from({ length: table.columns }).map((_, colIndex) => (
                <td key={colIndex} className="border-0 p-1 text-center">
                  <button
                    type="button"
                    onClick={() => removeColumn(colIndex)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                    title="열 삭제"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </td>
              ))}
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}


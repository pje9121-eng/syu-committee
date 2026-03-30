"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  GripVertical,
  Table2,
  Calendar,
} from "lucide-react";
import {
  getDateRangeFormulaDisplayText,
  agendaRowsDateRangeTextOutOfSync,
} from "@/lib/agenda-date-range-display";

interface TableCell {
  text: string;
  isHeader?: boolean;
  align?: "left" | "center" | "right";
  bold?: boolean;
  colSpan?: number;
  rowSpan?: number;
  merged?: boolean;
  /** 수식: SUM_COL = 열 합계, DATE_RANGE = 시작·종료일 및 소요일 자동 표시 */
  formula?: string;
  dateStart?: string;
  dateEnd?: string;
  /** DATE_RANGE: 당일(시간) vs 기간 */
  scheduleKind?: "day" | "range";
  timeStart?: string;
  timeEnd?: string;
}

interface TableBlock {
  type: "table";
  caption?: string;
  columns: number;
  rows: TableCell[][];
}

interface TableEditorProps {
  table: TableBlock;
  onChange: (table: TableBlock) => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  showHeader?: boolean;
}

function isNumericText(text: string): boolean {
  if (!text) return false;
  const cleaned = text.replace(/[,\s]/g, "");
  return /^-?\d+(\.\d+)?$/.test(cleaned);
}

function formatWithComma(text: string): string {
  const cleaned = text.replace(/[,\s]/g, "");
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return text;
  const num = Number(cleaned);
  if (isNaN(num)) return text;
  return num.toLocaleString("ko-KR");
}

function parseNumber(text: string): number {
  return Number(text.replace(/[,\s]/g, "")) || 0;
}

export default function TableEditor({
  table,
  onChange,
  onDelete,
  onDuplicate,
  showHeader = true,
}: TableEditorProps) {
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ row: number; col: number } | null>(null);
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; type: "row" | "col"; index: number } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [dateDraft, setDateDraft] = useState({ start: "", end: "" });
  const [scheduleKindDraft, setScheduleKindDraft] = useState<"day" | "range">("range");
  const [timeDraft, setTimeDraft] = useState({ start: "", end: "" });
  const [colWidths, setColWidths] = useState<number[]>(() => Array(table.columns).fill(0));
  const resizingRef = useRef<{ col: number; startX: number; startWidth: number } | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [contextMenu]);

  useEffect(() => {
    setColWidths((prev) => {
      if (prev.length === table.columns) return prev;
      const next = Array(table.columns).fill(0);
      for (let i = 0; i < Math.min(prev.length, table.columns); i++) next[i] = prev[i];
      return next;
    });
  }, [table.columns]);

  const selRange = useMemo(() => {
    if (!selectedCell) return null;
    const end = selectionEnd || selectedCell;
    return {
      minRow: Math.min(selectedCell.row, end.row),
      maxRow: Math.max(selectedCell.row, end.row),
      minCol: Math.min(selectedCell.col, end.col),
      maxCol: Math.max(selectedCell.col, end.col),
    };
  }, [selectedCell, selectionEnd]);

  const isInRange = useCallback((ri: number, ci: number) => {
    if (!selRange) return false;
    return ri >= selRange.minRow && ri <= selRange.maxRow && ci >= selRange.minCol && ci <= selRange.maxCol;
  }, [selRange]);

  const hasRangeSelection = selRange && (selRange.minRow !== selRange.maxRow || selRange.minCol !== selRange.maxCol);

  const handleResizeStart = (e: React.MouseEvent, colIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const th = tableRef.current?.querySelectorAll("thead th");
    if (!th) return;
    const target = th[colIndex + 1] as HTMLElement;
    if (!target) return;
    const startWidth = target.getBoundingClientRect().width;
    resizingRef.current = { col: colIndex, startX: e.clientX, startWidth };
    const handleMouseMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return;
      const diff = ev.clientX - resizingRef.current.startX;
      const newWidth = Math.max(50, resizingRef.current.startWidth + diff);
      setColWidths((prev) => { const next = [...prev]; next[resizingRef.current!.col] = newWidth; return next; });
    };
    const handleMouseUp = () => {
      resizingRef.current = null;
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const emptyDateRangeFrom = (ref: TableCell): TableCell => ({
    text: "",
    align: ref.align || "center",
    formula: "DATE_RANGE",
    scheduleKind: ref.scheduleKind || "range",
    dateStart: undefined,
    dateEnd: undefined,
    timeStart: undefined,
    timeEnd: undefined,
    bold: false,
  });

  const addRow = (index: number) => {
    const newRows = [...table.rows];
    const refRow = table.rows[index];
    const newRow: TableCell[] = Array(table.columns)
      .fill(null)
      .map((_, ci) => {
        const ref = refRow?.[ci];
        if (ref?.formula === "DATE_RANGE") return emptyDateRangeFrom(ref);
        return { text: "" };
      });
    newRows.splice(index + 1, 0, newRow);
    emitChange(newRows);
  };

  const deleteRow = (index: number) => {
    if (table.rows.length <= 1) return;
    const newRows = table.rows.filter((_, i) => i !== index);
    emitChange(newRows);
    setSelectedCell(null);
    setEditingCell(null);
    setSelectionEnd(null);
  };

  const moveRow = (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= table.rows.length) return;
    const newRows = [...table.rows];
    [newRows[index], newRows[newIndex]] = [newRows[newIndex], newRows[index]];
    emitChange(newRows);
    if (selectedCell?.row === index) setSelectedCell({ ...selectedCell, row: newIndex });
  };

  const addColumn = (index: number) => {
    const newRows = table.rows.map((row) => { const nr = [...row]; nr.splice(index + 1, 0, { text: "" }); return nr; });
    emitChange(newRows, { columns: table.columns + 1 });
  };

  const deleteColumn = (index: number) => {
    if (table.columns <= 1) return;
    const newRows = table.rows.map((row) => row.filter((_, i) => i !== index));
    emitChange(newRows, { columns: table.columns - 1 });
    setSelectedCell(null);
    setEditingCell(null);
    setSelectionEnd(null);
  };

  const moveColumn = (index: number, direction: "left" | "right") => {
    const newIndex = direction === "left" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= table.columns) return;
    const newRows = table.rows.map((row) => { const nr = [...row]; [nr[index], nr[newIndex]] = [nr[newIndex], nr[index]]; return nr; });
    emitChange(newRows);
    if (selectedCell?.col === index) setSelectedCell({ ...selectedCell, col: newIndex });
  };

  const recalcFormulas = (rows: TableCell[][]): TableCell[][] => {
    return rows.map((row, ri) =>
      row.map((cell, ci) => {
        if (cell.formula === "SUM_COL") {
          let sum = 0;
          for (let r = 0; r < ri; r++) {
            const above = rows[r]?.[ci];
            if (above && !above.isHeader && !above.merged && !above.formula && isNumericText(above.text)) {
              sum += parseNumber(above.text);
            }
          }
          return { ...cell, text: formatWithComma(String(sum)) };
        }
        if (cell.formula === "DATE_RANGE") {
          const kind = cell.scheduleKind ?? "range";
          if (kind === "day") {
            return { ...cell, text: getDateRangeFormulaDisplayText(cell) };
          }
          const ds = cell.dateStart;
          const de = cell.dateEnd;
          if (ds && de) {
            let s = ds;
            let e = de;
            if (s > e) [s, e] = [e, s];
            const updated = { ...cell, dateStart: s, dateEnd: e };
            return { ...updated, text: getDateRangeFormulaDisplayText(updated) };
          }
          return { ...cell, text: "" };
        }
        return cell;
      })
    );
  };

  const emitChange = (rows: TableCell[][], extra?: Partial<TableBlock>) => {
    const recalced = recalcFormulas(rows);
    onChange({ ...table, rows: recalced, ...extra });
  };

  /** 서버/저장본에 남은 text가 구버전(예: [N일]만)일 때 dateStart/dateEnd 기준으로 즉시 맞춤 */
  useEffect(() => {
    if (!agendaRowsDateRangeTextOutOfSync(table.rows)) return;
    const recalced = recalcFormulas(table.rows);
    onChange({ ...table, rows: recalced });
  }, [table, onChange]);

  const updateCell = (rowIndex: number, colIndex: number, updates: Partial<TableCell>) => {
    const newRows = table.rows.map((row, ri) =>
      ri === rowIndex ? row.map((cell, ci) => ci === colIndex ? { ...cell, ...updates } : cell) : row
    );
    emitChange(newRows);
  };

  const setAlignment = (align: "left" | "center" | "right") => {
    if (!selectedCell) return;
    if (hasRangeSelection && selRange) {
      const newRows = table.rows.map((row, ri) =>
        row.map((cell, ci) => isInRange(ri, ci) ? { ...cell, align } : cell)
      );
      emitChange(newRows);
    } else {
      updateCell(selectedCell.row, selectedCell.col, { align });
    }
  };

  const toggleBold = () => {
    if (!selectedCell) return;
    if (hasRangeSelection && selRange) {
      const shouldBold = !table.rows[selectedCell.row]?.[selectedCell.col]?.bold;
      const newRows = table.rows.map((row, ri) =>
        row.map((cell, ci) => isInRange(ri, ci) ? { ...cell, bold: shouldBold } : cell)
      );
      emitChange(newRows);
    } else {
      const cell = table.rows[selectedCell.row]?.[selectedCell.col];
      if (cell) updateCell(selectedCell.row, selectedCell.col, { bold: !cell.bold });
    }
  };

  const toggleCellHeader = () => {
    if (!selectedCell) return;
    if (hasRangeSelection && selRange) {
      const anchor = table.rows[selectedCell.row]?.[selectedCell.col];
      const nextHeader = !anchor?.isHeader;
      const newRows = table.rows.map((row, ri) =>
        row.map((cell, ci) => {
          if (!isInRange(ri, ci) || cell.merged) return cell;
          return {
            ...cell,
            isHeader: nextHeader,
            align: nextHeader ? "center" as const : cell.isHeader ? "left" as const : cell.align || "left",
          };
        })
      );
      emitChange(newRows);
      return;
    }
    const cell = table.rows[selectedCell.row]?.[selectedCell.col];
    if (cell) updateCell(selectedCell.row, selectedCell.col, { isHeader: !cell.isHeader });
  };

  const toggleRowHeader = (rowIndex: number) => {
    const isCurrentlyHeader = table.rows[rowIndex]?.every((c) => c.isHeader);
    const newRows = table.rows.map((row, ri) =>
      ri === rowIndex
        ? row.map((cell) => ({ ...cell, isHeader: !isCurrentlyHeader, align: !isCurrentlyHeader ? "center" as const : cell.align || ("left" as const) }))
        : row
    );
    emitChange(newRows);
  };

  // --- 셀 병합 ---
  const mergeCells = () => {
    if (!selRange || !hasRangeSelection) return;
    const { minRow, maxRow, minCol, maxCol } = selRange;
    const cs = maxCol - minCol + 1;
    const rs = maxRow - minRow + 1;

    const topLeftText = table.rows[minRow]?.[minCol]?.text || "";
    const newRows = table.rows.map((row, ri) =>
      row.map((cell, ci) => {
        if (ri === minRow && ci === minCol) {
          return { ...cell, colSpan: cs, rowSpan: rs, merged: false, text: topLeftText };
        }
        if (ri >= minRow && ri <= maxRow && ci >= minCol && ci <= maxCol && !(ri === minRow && ci === minCol)) {
          return { ...cell, merged: true, colSpan: undefined, rowSpan: undefined };
        }
        return cell;
      })
    );
    emitChange(newRows);
    setSelectionEnd(null);
  };

  const unmergeCells = () => {
    if (!selectedCell) return;
    const cell = table.rows[selectedCell.row]?.[selectedCell.col];
    if (!cell || ((cell.colSpan || 1) <= 1 && (cell.rowSpan || 1) <= 1)) return;
    const cs = cell.colSpan || 1;
    const rs = cell.rowSpan || 1;
    const sr = selectedCell.row;
    const sc = selectedCell.col;

    const newRows = table.rows.map((row, ri) =>
      row.map((c, ci) => {
        if (ri === sr && ci === sc) return { ...c, colSpan: undefined, rowSpan: undefined };
        if (ri >= sr && ri < sr + rs && ci >= sc && ci < sc + cs) return { ...c, merged: false };
        return c;
      })
    );
    emitChange(newRows);
  };

  // --- SUM 기능 ---
  const insertColumnSum = () => {
    if (!selectedCell) return;
    updateCell(selectedCell.row, selectedCell.col, {
      formula: "SUM_COL",
      bold: true,
      dateStart: undefined,
      dateEnd: undefined,
      scheduleKind: undefined,
      timeStart: undefined,
      timeEnd: undefined,
    });
  };

  const removeFormula = () => {
    if (!selectedCell) return;
    const cell = table.rows[selectedCell.row]?.[selectedCell.col];
    if (cell?.formula) {
      updateCell(selectedCell.row, selectedCell.col, {
        formula: undefined,
        dateStart: undefined,
        dateEnd: undefined,
        scheduleKind: undefined,
        timeStart: undefined,
        timeEnd: undefined,
        text: "",
      });
    }
  };

  const insertDateRange = () => {
    if (!selectedCell) return;
    updateCell(selectedCell.row, selectedCell.col, {
      formula: "DATE_RANGE",
      align: "center",
      scheduleKind: "range",
      dateStart: undefined,
      dateEnd: undefined,
      timeStart: undefined,
      timeEnd: undefined,
      text: "",
      bold: false,
    });
  };

  const addDateRangeColumn = () => {
    const newRows = table.rows.map((row, ri) => {
      if (ri === 0) {
        return [...row, { text: "일정(기간)", isHeader: true, align: "center" as const }];
      }
      const rowIsAllHeader = row.length > 0 && row.every((c) => c.isHeader);
      if (rowIsAllHeader) {
        return [...row, { text: "", isHeader: true, align: "center" as const }];
      }
      return [...row, { text: "", formula: "DATE_RANGE" as const, scheduleKind: "range" as const, align: "center" as const }];
    });
    emitChange(newRows, { columns: table.columns + 1 });
  };

  const applyCommaFormattingToRange = () => {
    if (!selRange || !hasRangeSelection) return;
    const newRows = table.rows.map((row, ri) =>
      row.map((cell, ci) => {
        if (!isInRange(ri, ci) || cell.merged || cell.formula) return cell;
        if (isNumericText(cell.text)) return { ...cell, text: formatWithComma(cell.text) };
        return cell;
      })
    );
    emitChange(newRows);
  };

  const bulkApplyDateRange = () => {
    if (!selRange || !hasRangeSelection) return;
    const newRows = table.rows.map((row, ri) =>
      row.map((cell, ci) => {
        if (!isInRange(ri, ci) || cell.merged) return cell;
        return {
          ...cell,
          formula: "DATE_RANGE" as const,
          scheduleKind: "range" as const,
          align: "center" as const,
          dateStart: undefined,
          dateEnd: undefined,
          timeStart: undefined,
          timeEnd: undefined,
          text: "",
          bold: false,
        };
      })
    );
    emitChange(newRows);
  };

  const bulkApplySumCol = () => {
    if (!selRange || !hasRangeSelection) return;
    const newRows = table.rows.map((row, ri) =>
      row.map((cell, ci) => {
        if (!isInRange(ri, ci) || cell.merged) return cell;
        return {
          ...cell,
          formula: "SUM_COL",
          bold: true,
          dateStart: undefined,
          dateEnd: undefined,
          scheduleKind: undefined,
          timeStart: undefined,
          timeEnd: undefined,
          text: "",
        };
      })
    );
    emitChange(newRows);
  };

  const addSumRow = () => {
    // 숫자가 있는 열을 우선 찾되, 없으면 마지막 열에 SUM 적용
    let targetCol = table.columns - 1;
    for (let ci = table.columns - 1; ci >= 0; ci--) {
      for (const row of table.rows) {
        const cell = row[ci];
        if (cell && !cell.isHeader && !cell.merged && !cell.formula && isNumericText(cell.text)) {
          targetCol = ci;
          break;
        }
      }
      if (targetCol !== table.columns - 1) break;
    }
    if (targetCol < 1) targetCol = table.columns - 1;

    const sumRow: TableCell[] = Array(table.columns).fill(null).map((_, ci) => {
      if (ci === 0) {
        return { text: "합계", bold: true, isHeader: true, align: "center" as const };
      }
      if (ci === targetCol) {
        return { text: "", bold: true, align: "right" as const, formula: "SUM_COL" };
      }
      return { text: "", bold: false, align: "left" as const };
    });
    emitChange([...table.rows, sumRow]);
  };

  // --- 셀 blur 시 숫자 자동 쉼표 포맷 ---
  const handleCellBlur = (ri: number, ci: number) => {
    setEditingCell(null);
    const cell = table.rows[ri]?.[ci];
    if (cell?.formula) return;
    if (cell && isNumericText(cell.text)) {
      const formatted = formatWithComma(cell.text);
      if (formatted !== cell.text) {
        updateCell(ri, ci, { text: formatted });
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, colIndex: number) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const nextCol = e.shiftKey ? colIndex - 1 : colIndex + 1;
      if (nextCol >= 0 && nextCol < table.columns) {
        setSelectedCell({ row: rowIndex, col: nextCol });
        setEditingCell({ row: rowIndex, col: nextCol });
        setSelectionEnd(null);
      } else if (!e.shiftKey && rowIndex < table.rows.length - 1) {
        setSelectedCell({ row: rowIndex + 1, col: 0 });
        setEditingCell({ row: rowIndex + 1, col: 0 });
        setSelectionEnd(null);
      }
    } else if (e.key === "Enter") {
      /* Excel: Alt+Enter / Shift+Enter = 셀 안 줄바꿈. Enter만 누르면 아래 셀로 이동 */
      if (e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) {
        return;
      }
      e.preventDefault();
      if (rowIndex < table.rows.length - 1) {
        setSelectedCell({ row: rowIndex + 1, col: colIndex });
        setEditingCell({ row: rowIndex + 1, col: colIndex });
        setSelectionEnd(null);
      }
    } else if (e.key === "Escape") {
      setEditingCell(null);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const input = e.target as HTMLTextAreaElement;
      const atStart = input.selectionStart === 0;
      const atEnd = input.selectionEnd === input.value.length;
      let move = false;
      let nr = rowIndex, nc = colIndex;
      if (e.key === "ArrowUp" && rowIndex > 0) { nr = rowIndex - 1; move = true; }
      else if (e.key === "ArrowDown" && rowIndex < table.rows.length - 1) { nr = rowIndex + 1; move = true; }
      else if (e.key === "ArrowLeft" && atStart && colIndex > 0) { nc = colIndex - 1; move = true; }
      else if (e.key === "ArrowRight" && atEnd && colIndex < table.columns - 1) { nc = colIndex + 1; move = true; }
      if (move) {
        e.preventDefault();
        setSelectedCell({ row: nr, col: nc });
        setEditingCell({ row: nr, col: nc });
        setSelectionEnd(null);
      }
    }
  };

  // 셀 선택 상태에서 방향키 이동 (편집 모드가 아닐 때)
  const handleTableKeyDown = (e: React.KeyboardEvent) => {
    if (editingCell || !selectedCell) return;
    const { row, col } = selectedCell;
    let nr = row, nc = col;
    if (e.key === "ArrowUp" && row > 0) nr = row - 1;
    else if (e.key === "ArrowDown" && row < table.rows.length - 1) nr = row + 1;
    else if (e.key === "ArrowLeft" && col > 0) nc = col - 1;
    else if (e.key === "ArrowRight" && col < table.columns - 1) nc = col + 1;
    else if (e.key === "Enter") { setEditingCell({ row, col }); e.preventDefault(); return; }
    else if (e.key === "Delete" || e.key === "Backspace") {
      const c = table.rows[row]?.[col];
      if (c?.formula) {
        updateCell(row, col, {
          formula: undefined,
          dateStart: undefined,
          dateEnd: undefined,
          scheduleKind: undefined,
          timeStart: undefined,
          timeEnd: undefined,
          text: "",
        });
      } else {
        updateCell(row, col, { text: "" });
      }
      e.preventDefault();
      return;
    }
    else return;
    if (nr !== row || nc !== col) {
      e.preventDefault();
      setSelectedCell({ row: nr, col: nc });
      setSelectionEnd(null);
    }
  };

  const handleCellClick = (e: React.MouseEvent, ri: number, ci: number) => {
    if (typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges();
    }
    if (e.shiftKey && selectedCell) {
      setSelectionEnd({ row: ri, col: ci });
    } else {
      setSelectedCell({ row: ri, col: ci });
      setSelectionEnd(null);
    }
  };

  /** Shift+클릭 시 브라우저 기본 텍스트 블록 선택(여러 셀 가로지름) 방지 */
  const handleCellMouseDown = (e: React.MouseEvent, isEditing: boolean) => {
    if (isEditing) return;
    if (e.shiftKey) {
      e.preventDefault();
    }
  };

  const selectedCellData = selectedCell && table.rows[selectedCell.row]?.[selectedCell.col];
  const selectedIsMerged = selectedCellData && ((selectedCellData.colSpan || 1) > 1 || (selectedCellData.rowSpan || 1) > 1);

  useEffect(() => {
    if (selectedCellData?.formula === "DATE_RANGE") {
      setDateDraft({
        start: selectedCellData.dateStart || "",
        end: selectedCellData.dateEnd || "",
      });
      setScheduleKindDraft(selectedCellData.scheduleKind || "range");
      setTimeDraft({
        start: selectedCellData.timeStart || "",
        end: selectedCellData.timeEnd || "",
      });
    }
  }, [
    selectedCell?.row,
    selectedCell?.col,
    selectedCellData?.formula,
    selectedCellData?.dateStart,
    selectedCellData?.dateEnd,
    selectedCellData?.scheduleKind,
    selectedCellData?.timeStart,
    selectedCellData?.timeEnd,
  ]);

  const applyDateRange = () => {
    if (!selectedCell) return;
    if (scheduleKindDraft === "day") {
      updateCell(selectedCell.row, selectedCell.col, {
        scheduleKind: "day",
        dateStart: dateDraft.start || undefined,
        dateEnd: undefined,
        timeStart: timeDraft.start || undefined,
        timeEnd: timeDraft.end || undefined,
      });
    } else {
      let s = dateDraft.start;
      let e = dateDraft.end;
      if (s && e && s > e) [s, e] = [e, s];
      updateCell(selectedCell.row, selectedCell.col, {
        scheduleKind: "range",
        dateStart: s || undefined,
        dateEnd: e || undefined,
        timeStart: undefined,
        timeEnd: undefined,
      });
    }
  };

  return (
    <div className="table-editor">
      <style jsx>{`
        .table-editor {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        }
        .te-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          border-bottom: 1px solid #e2e8f0;
          background: #f8fafc;
          gap: 8px;
        }
        .te-header-left {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1;
          min-width: 0;
        }
        .te-caption-input {
          flex: 1;
          border: 1px solid transparent;
          background: transparent;
          font-size: 14px;
          font-weight: 600;
          color: #1e293b;
          outline: none;
          padding: 4px 8px;
          border-radius: 6px;
          min-width: 120px;
          transition: all 0.15s;
        }
        .te-caption-input:hover {
          border-color: #e2e8f0;
          background: white;
        }
        .te-caption-input:focus {
          border-color: #3b82f6;
          background: white;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
        }
        .te-caption-input::placeholder {
          color: #94a3b8;
          font-weight: 400;
        }
        .te-header-actions {
          display: flex;
          gap: 4px;
          flex-shrink: 0;
        }
        .te-toolbar {
          display: flex;
          gap: 4px;
          padding: 6px 14px;
          border-bottom: 1px solid #e2e8f0;
          background: #fafbfc;
          flex-wrap: wrap;
          align-items: center;
        }
        .te-toolbar-group {
          display: flex;
          gap: 2px;
          align-items: center;
        }
        .te-toolbar-divider {
          width: 1px;
          height: 22px;
          background: #e2e8f0;
          margin: 0 6px;
        }
        .te-toolbar-label {
          font-size: 11px;
          color: #94a3b8;
          margin-right: 4px;
          user-select: none;
        }
        .te-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          padding: 4px 8px;
          border: 1px solid #e2e8f0;
          border-radius: 5px;
          font-size: 12px;
          background: white;
          color: #64748b;
          cursor: pointer;
          transition: all 0.12s;
          white-space: nowrap;
        }
        .te-btn:hover {
          background: #f1f5f9;
          color: #334155;
          border-color: #cbd5e1;
        }
        .te-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }
        .te-btn.active {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }
        .te-btn.active:hover {
          background: #2563eb;
        }
        .te-btn-danger {
          color: #ef4444;
          border-color: #fecaca;
        }
        .te-btn-danger:hover {
          background: #fef2f2;
          color: #dc2626;
          border-color: #fca5a5;
        }
        .te-btn-merge {
          background: #eff6ff;
          color: #2563eb;
          border-color: #bfdbfe;
        }
        .te-btn-merge:hover:not(:disabled) {
          background: #dbeafe;
        }
        .te-btn-sum {
          background: #fef3c7;
          color: #92400e;
          border-color: #fde68a;
        }
        .te-btn-sum:hover:not(:disabled) {
          background: #fde68a;
        }
        .te-btn-daterange {
          background: #d1fae5;
          color: #065f46;
          border-color: #6ee7b7;
        }
        .te-btn-daterange:hover:not(:disabled) {
          background: #a7f3d0;
        }
        .te-btn-sm {
          padding: 3px 6px;
        }
        .te-grid-wrap {
          overflow-x: auto;
          padding: 0;
        }
        .te-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          table-layout: auto;
        }
        .te-col-header {
          padding: 4px 2px;
          text-align: center;
          font-size: 11px;
          font-weight: 600;
          color: #94a3b8;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          border-right: 1px solid #f1f5f9;
          user-select: none;
          position: relative;
        }
        .te-col-header:hover {
          background: #eff6ff;
          color: #3b82f6;
        }
        .te-resize-handle {
          position: absolute;
          right: -2px;
          top: 0;
          bottom: 0;
          width: 5px;
          cursor: col-resize;
          z-index: 5;
          background: transparent;
        }
        .te-resize-handle:hover,
        .te-resize-handle:active {
          background: #3b82f6;
          opacity: 0.4;
        }
        
        .te-row-num {
          width: 36px;
          min-width: 36px;
          max-width: 36px;
          padding: 4px;
          text-align: center;
          font-size: 11px;
          font-weight: 600;
          color: #94a3b8;
          background: #f8fafc;
          border-right: 1px solid #e2e8f0;
          border-bottom: 1px solid #f1f5f9;
          user-select: none;
          vertical-align: middle;
          position: relative;
        }
        .te-row-num:hover {
          background: #eff6ff;
          color: #3b82f6;
        }
        .te-ctx-menu {
          position: fixed;
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 4px;
          z-index: 50;
          box-shadow: 0 8px 24px rgba(0,0,0,0.15);
          min-width: 160px;
        }
        .te-ctx-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 7px 12px;
          border: none;
          background: none;
          font-size: 12px;
          color: #374151;
          cursor: pointer;
          border-radius: 4px;
          text-align: left;
        }
        .te-ctx-item:hover {
          background: #f1f5f9;
        }
        .te-ctx-item.danger {
          color: #ef4444;
        }
        .te-ctx-item.danger:hover {
          background: #fef2f2;
        }
        .te-ctx-item:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .te-ctx-divider {
          height: 1px;
          background: #e2e8f0;
          margin: 4px 0;
        }
        .te-cell {
          border: 1px solid #e2e8f0;
          padding: 0;
          vertical-align: top;
          min-width: 80px;
          position: relative;
          cursor: cell;
        }
        .te-cell.selected {
          outline: 2px solid #3b82f6;
          outline-offset: -1px;
          z-index: 1;
        }
        .te-cell.in-range {
          background: #eff6ff !important;
        }
        .te-cell.header-cell {
          background: #f1f5f9;
        }
        .te-cell-input {
          width: 100%;
          border: none;
          padding: 8px 10px;
           font-size: 13px;
          line-height: 1.5;
          font-family: inherit;
          color: #1e293b;
          outline: none;
          background: transparent;
          resize: vertical;
          display: block;
          min-height: 36px;
          max-height: 220px;
          box-sizing: border-box;
        }
        .te-cell-input.header-input {
          font-weight: 600;
          text-align: center;
        }
        .te-cell-display {
          padding: 8px 10px;
          font-size: 13px;
          line-height: 1.5;
          color: #1e293b;
          min-height: 36px;
          cursor: cell;
          white-space: pre-wrap;
          word-break: break-word;
          user-select: none;
          -webkit-user-select: none;
        }
        .te-cell-display.empty {
          color: #cbd5e1;
        }
        .te-cell-display.header-display {
          font-weight: 600;
          text-align: center;
          color: #334155;
        }
        .te-footer {
          display: flex;
          gap: 8px;
          padding: 8px 14px;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          justify-content: center;
          flex-wrap: wrap;
          align-items: center;
        }
        .te-corner {
          width: 36px;
          min-width: 36px;
          max-width: 36px;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          border-right: 1px solid #e2e8f0;
        }
      `}</style>

      {showHeader && (
        <div className="te-header">
          <div className="te-header-left">
            <GripVertical size={16} color="#94a3b8" style={{ cursor: "grab", flexShrink: 0 }} />
            <Table2 size={16} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              type="text"
              className="te-caption-input"
              value={table.caption || ""}
              onChange={(e) => onChange({ ...table, caption: e.target.value })}
              placeholder="표 제목을 입력하세요"
            />
          </div>
          <div className="te-header-actions">
            {onDuplicate && (
              <button type="button" className="te-btn" onClick={onDuplicate} title="표 복제">
                <Copy size={14} />
              </button>
            )}
            {onDelete && (
              <button type="button" className="te-btn te-btn-danger" onClick={onDelete} title="표 삭제">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 셀 서식 툴바 */}
      {selectedCell && selectedCellData && (
        <div className="te-toolbar">
          <span className="te-toolbar-label">서식</span>
          <div className="te-toolbar-group">
            <button type="button" className={`te-btn te-btn-sm ${selectedCellData.bold ? "active" : ""}`} onClick={toggleBold} title="굵게">
              <Bold size={14} />
            </button>
          </div>

          <div className="te-toolbar-divider" />

          <span className="te-toolbar-label">정렬</span>
          <div className="te-toolbar-group">
            <button type="button" className={`te-btn te-btn-sm ${selectedCellData.align === "left" || !selectedCellData.align ? "active" : ""}`} onClick={() => setAlignment("left")} title="왼쪽">
              <AlignLeft size={14} />
            </button>
            <button type="button" className={`te-btn te-btn-sm ${selectedCellData.align === "center" ? "active" : ""}`} onClick={() => setAlignment("center")} title="가운데">
              <AlignCenter size={14} />
            </button>
            <button type="button" className={`te-btn te-btn-sm ${selectedCellData.align === "right" ? "active" : ""}`} onClick={() => setAlignment("right")} title="오른쪽">
              <AlignRight size={14} />
            </button>
          </div>

          <div className="te-toolbar-divider" />

          <button type="button" className={`te-btn te-btn-sm ${selectedCellData.isHeader ? "active" : ""}`} onClick={toggleCellHeader} title={hasRangeSelection ? "선택 범위 전체 제목 셀 토글" : "제목 셀 토글"}>
            제목{hasRangeSelection ? "(범위)" : ""}
          </button>

          <div className="te-toolbar-divider" />

          {/* 병합/분할 */}
          {hasRangeSelection ? (
            <button type="button" className="te-btn te-btn-sm te-btn-merge" onClick={mergeCells} title="선택된 셀 병합 (Shift+클릭으로 범위 선택)">
              ⊞ 병합
            </button>
          ) : (
            <span style={{ fontSize: 10, color: "#94a3b8" }}>Shift+클릭 → 범위 선택</span>
          )}
          {selectedIsMerged && (
            <button type="button" className="te-btn te-btn-sm te-btn-merge" onClick={unmergeCells} title="병합 해제">
              ⊟ 분할
            </button>
          )}

          {hasRangeSelection && (
            <>
              <div className="te-toolbar-divider" />
              <span className="te-toolbar-label">범위 일괄</span>
              <button type="button" className="te-btn te-btn-sm" onClick={applyCommaFormattingToRange} title="선택 영역의 숫자에 천단위 쉼표 적용">
                천단위 쉼표
              </button>
              <button type="button" className="te-btn te-btn-sm te-btn-daterange" onClick={bulkApplyDateRange} title="선택 영역 전체를 일정·기간 셀로">
                일괄 일정
              </button>
              <button type="button" className="te-btn te-btn-sm te-btn-sum" onClick={bulkApplySumCol} title="선택 영역 전체를 열 합계 셀로">
                일괄 합계
              </button>
            </>
          )}

          <div className="te-toolbar-divider" />

          {/* 수식: 합계 / 일정 (단일 셀) */}
          {!hasRangeSelection && selectedCellData?.formula === "SUM_COL" ? (
            <button type="button" className="te-btn te-btn-sm" onClick={removeFormula} title="자동 합계 해제" style={{ background: "#f59e0b", color: "white", borderColor: "#f59e0b" }}>
              합계 해제
            </button>
          ) : !hasRangeSelection && selectedCellData?.formula === "DATE_RANGE" ? (
            <>
              <span className="te-toolbar-label">일정 유형</span>
              <select
                className="te-btn te-btn-sm"
                style={{ maxWidth: 120 }}
                value={scheduleKindDraft}
                onChange={(e) => setScheduleKindDraft(e.target.value as "day" | "range")}
                title="당일(시간) 또는 기간"
              >
                <option value="range">기간 일정</option>
                <option value="day">당일(시간)</option>
              </select>
              {scheduleKindDraft === "day" ? (
                <>
                  <input
                    type="date"
                    className="te-btn te-btn-sm"
                    style={{ padding: "4px 6px", cursor: "pointer", maxWidth: "132px" }}
                    value={dateDraft.start}
                    onChange={(e) => setDateDraft((d) => ({ ...d, start: e.target.value }))}
                    title="일자"
                  />
                  <input
                    type="time"
                    className="te-btn te-btn-sm"
                    style={{ padding: "4px 6px", cursor: "pointer", maxWidth: "104px" }}
                    value={timeDraft.start}
                    onChange={(e) => setTimeDraft((t) => ({ ...t, start: e.target.value }))}
                    title="시작 시각"
                  />
                  <span style={{ fontSize: 12, color: "#64748b" }}>~</span>
                  <input
                    type="time"
                    className="te-btn te-btn-sm"
                    style={{ padding: "4px 6px", cursor: "pointer", maxWidth: "104px" }}
                    value={timeDraft.end}
                    onChange={(e) => setTimeDraft((t) => ({ ...t, end: e.target.value }))}
                    title="종료 시각"
                  />
                </>
              ) : (
                <>
                  <input
                    type="date"
                    className="te-btn te-btn-sm"
                    style={{ padding: "4px 6px", cursor: "pointer", maxWidth: "132px" }}
                    value={dateDraft.start}
                    onChange={(e) => setDateDraft((d) => ({ ...d, start: e.target.value }))}
                    title="시작일"
                  />
                  <span style={{ fontSize: 12, color: "#64748b" }}>~</span>
                  <input
                    type="date"
                    className="te-btn te-btn-sm"
                    style={{ padding: "4px 6px", cursor: "pointer", maxWidth: "132px" }}
                    value={dateDraft.end}
                    onChange={(e) => setDateDraft((d) => ({ ...d, end: e.target.value }))}
                    title="종료일"
                  />
                </>
              )}
              <button type="button" className="te-btn te-btn-sm te-btn-daterange" onClick={applyDateRange} title="입력값을 셀에 반영">
                적용
              </button>
              <button type="button" className="te-btn te-btn-sm" onClick={removeFormula} title="일정 모드 해제" style={{ background: "#059669", color: "white", borderColor: "#059669" }}>
                일정 해제
              </button>
            </>
          ) : !hasRangeSelection ? (
            <>
              <button type="button" className="te-btn te-btn-sm te-btn-sum" onClick={insertColumnSum} title="이 셀을 자동 열합계로 설정 (위쪽 숫자 자동 합산)">
                열 합계
              </button>
              <button type="button" className="te-btn te-btn-sm te-btn-daterange" onClick={insertDateRange} title="당일(시간) 또는 기간 일정을 셀에 설정">
                <Calendar size={14} style={{ marginRight: 2 }} />
                일정·기간
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* 표 그리드 */}
      <div className="te-grid-wrap" tabIndex={0} onKeyDown={handleTableKeyDown} style={{ outline: "none" }}>
        <table className="te-table" ref={tableRef}>
          <colgroup>
            <col style={{ width: 36 }} />
            {Array.from({ length: table.columns }).map((_, ci) => (
              <col key={ci} style={colWidths[ci] > 0 ? { width: colWidths[ci] } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="te-corner" />
              {Array.from({ length: table.columns }).map((_, ci) => (
                <th key={ci} className="te-col-header"
                  onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, type: "col", index: ci }); }}>
                  {String.fromCharCode(65 + (ci % 26))}
                  {ci >= 26 ? Math.floor(ci / 26) : ""}
                  <div className="te-resize-handle" onMouseDown={(e) => handleResizeStart(e, ci)} title="드래그하여 열 너비 조정" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri}>
                <td className="te-row-num"
                  onContextMenu={(e) => { e.preventDefault(); setContextMenu({ x: e.clientX, y: e.clientY, type: "row", index: ri }); }}>
                  {ri + 1}
                </td>
                {row.map((cell, ci) => {
                  if (cell.merged) return null;
                  const isSelected = selectedCell?.row === ri && selectedCell?.col === ci;
                  const isEditing = editingCell?.row === ri && editingCell?.col === ci;
                  const rangeHighlight = !isSelected && isInRange(ri, ci);

                  return (
                    <td
                      key={ci}
                      className={`te-cell${isSelected ? " selected" : ""}${rangeHighlight ? " in-range" : ""}${cell.isHeader ? " header-cell" : ""}`}
                      onMouseDown={(e) => handleCellMouseDown(e, isEditing)}
                      onClick={(e) => handleCellClick(e, ri, ci)}
                      onDoubleClick={() => {
                        if (cell.formula) return;
                        setEditingCell({ row: ri, col: ci });
                      }}
                      colSpan={cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined}
                      rowSpan={cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined}
                    >
                      {isEditing && !cell.formula ? (
                        <textarea
                          ref={inputRef}
                          className={`te-cell-input${cell.isHeader ? " header-input" : ""}`}
                          value={cell.text}
                          rows={Math.min(12, Math.max(2, (cell.text || "").split("\n").length))}
                          onChange={(e) => updateCell(ri, ci, { text: e.target.value })}
                          onKeyDown={(e) => handleKeyDown(e, ri, ci)}
                          onBlur={() => handleCellBlur(ri, ci)}
                          autoFocus
                          spellCheck={false}
                          style={{ textAlign: cell.align || "left", fontWeight: cell.bold || cell.isHeader ? 600 : 400 }}
                        />
                      ) : (
                        <div
                          className={`te-cell-display${!cell.text ? " empty" : ""}${cell.isHeader ? " header-display" : ""}`}
                          style={{
                            textAlign: cell.align || "left",
                            fontWeight: cell.bold || cell.isHeader ? 600 : 400,
                            background: cell.formula === "SUM_COL" ? "#fffbeb" : cell.formula === "DATE_RANGE" ? "#ecfdf5" : undefined,
                          }}
                        >
                          {cell.formula === "DATE_RANGE" && !cell.text
                            ? "툴바에서 유형·날짜(시간) 선택 후 적용"
                            : cell.text || ""}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 하단 액션 */}
      <div className="te-footer">
        <button type="button" className="te-btn" onClick={() => addRow(table.rows.length - 1)}>
          <Plus size={14} /> 행 추가
        </button>
        <button type="button" className="te-btn" onClick={() => addColumn(table.columns - 1)}>
          <Plus size={14} /> 열 추가
        </button>
        <div className="te-toolbar-divider" />
        <button type="button" className="te-btn" onClick={() => { if (table.rows.length > 0) toggleRowHeader(0); }}>
          첫 행 제목으로
        </button>
        <button type="button" className="te-btn te-btn-sum" onClick={addSumRow} title="모든 숫자 열의 합계를 계산하여 새 행 추가">
          Σ 합계 행 추가
        </button>
        <button type="button" className="te-btn te-btn-daterange" onClick={addDateRangeColumn} title="일정·기간 열 추가 (달력으로 기간 지정, 소요일 자동)">
          <Calendar size={14} /> 일정 열 추가
        </button>
        {colWidths.some((w) => w > 0) && (
          <>
            <div className="te-toolbar-divider" />
            <button type="button" className="te-btn" onClick={() => setColWidths(Array(table.columns).fill(0))} title="모든 열 너비를 초기화합니다">
              너비 초기화
            </button>
          </>
        )}
        <span style={{ fontSize: "11px", color: "#94a3b8", alignSelf: "center" }}>
          {table.rows.length}행 × {table.columns}열
          {" · "}우클릭으로 행/열 조작
          {" · "}
          <span title="Microsoft Excel과 동일">셀 안 줄바꿈: Alt+Enter 또는 Shift+Enter</span>
        </span>
      </div>

      {contextMenu && (
        <div className="te-ctx-menu" style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}>
          {contextMenu.type === "row" ? (
            <>
              <button type="button" className="te-ctx-item" onClick={() => { toggleRowHeader(contextMenu.index); setContextMenu(null); }}>
                <span style={{ width: 16, textAlign: "center", fontWeight: 700 }}>H</span> 행 제목 토글
              </button>
              <div className="te-ctx-divider" />
              <button type="button" className="te-ctx-item" disabled={contextMenu.index === 0}
                onClick={() => { moveRow(contextMenu.index, "up"); setContextMenu(null); }}>
                <ChevronUp size={14} /> 위로 이동
              </button>
              <button type="button" className="te-ctx-item" disabled={contextMenu.index === table.rows.length - 1}
                onClick={() => { moveRow(contextMenu.index, "down"); setContextMenu(null); }}>
                <ChevronDown size={14} /> 아래로 이동
              </button>
              <div className="te-ctx-divider" />
              <button type="button" className="te-ctx-item"
                onClick={() => { addRow(contextMenu.index); setContextMenu(null); }}>
                <Plus size={14} /> 아래에 행 추가
              </button>
              <button type="button" className="te-ctx-item danger" disabled={table.rows.length <= 1}
                onClick={() => { deleteRow(contextMenu.index); setContextMenu(null); }}>
                <Trash2 size={14} /> 행 삭제
              </button>
            </>
          ) : (
            <>
              <button type="button" className="te-ctx-item" disabled={contextMenu.index === 0}
                onClick={() => { moveColumn(contextMenu.index, "left"); setContextMenu(null); }}>
                <ChevronLeft size={14} /> 왼쪽으로 이동
              </button>
              <button type="button" className="te-ctx-item" disabled={contextMenu.index === table.columns - 1}
                onClick={() => { moveColumn(contextMenu.index, "right"); setContextMenu(null); }}>
                <ChevronRight size={14} /> 오른쪽으로 이동
              </button>
              <div className="te-ctx-divider" />
              <button type="button" className="te-ctx-item"
                onClick={() => { addColumn(contextMenu.index); setContextMenu(null); }}>
                <Plus size={14} /> 오른쪽에 열 추가
              </button>
              <button type="button" className="te-ctx-item danger" disabled={table.columns <= 1}
                onClick={() => { deleteColumn(contextMenu.index); setContextMenu(null); }}>
                <Trash2 size={14} /> 열 삭제
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

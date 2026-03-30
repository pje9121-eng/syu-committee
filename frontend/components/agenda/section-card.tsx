"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  Trash2,
  Copy,
  Type,
  Table2,
  Calendar,
  ChevronDown as ChevronDownIcon,
  Layers,
  Banknote,
  ArrowRight,
  Building2,
  Plus,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { useRef, useEffect, useState } from "react";
import TableEditor from "./table-editor";

/** 표 셀 */
export interface TableCell {
  text: string;
  isHeader?: boolean;
  /** 헤더: 메인 아래 작은 글씨 (예: 원·VAT 안내) */
  headerSubtext?: string;
  align?: "left" | "center" | "right";
  bold?: boolean;
  /** 견적표 등: 선정 행 전체 강조 */
  rowTone?: "selected" | "neutral";
  /** 견적표 금액 열: 인쇄·PDF에서 구분 강조 */
  columnKind?: "money";
  colSpan?: number;
  rowSpan?: number;
  merged?: boolean;
  formula?: string;
  dateStart?: string;
  dateEnd?: string;
  scheduleKind?: "day" | "range";
  timeStart?: string;
  timeEnd?: string;
}

/** 표 데이터 */
export interface TableData {
  caption?: string;
  columns: number;
  rows: TableCell[][];
}

/** 드롭다운 옵션 */
export interface DropdownOption {
  value: string;
  label: string;
  isCustom?: boolean;
}

/** 견적업체 항목 */
export interface EstimateVendor {
  name: string;
  amount: string;
  isSelected?: boolean;
}

/** 섹션: 문단, 표, 날짜, 금액, 드롭다운, 그룹, 견적업체 */
export interface AgendaSection {
  id: string;
  title: string;
  content: string;
  order: number;
  isRequired?: boolean;
  fieldType?: "text" | "amount" | "account";
  sectionType?: "paragraph" | "table" | "date" | "amount" | "dropdown" | "group" | "estimate";
  tableData?: TableData;
  dropdownOptions?: DropdownOption[];
  children?: AgendaSection[];
  groupColor?: string;
  isDateRange?: boolean;
  dateEndContent?: string;
  /** 견적업체 목록 (sectionType === "estimate"일 때) */
  estimateVendors?: EstimateVendor[];
  /** 템플릿에서 지정하는 본문 입력란 placeholder */
  contentPlaceholder?: string;
}

interface SectionCardProps {
  section: AgendaSection;
  index: number;
  totalCount: number;
  onChange: (id: string, updates: Partial<AgendaSection>) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  /** 금액 검증용: 모든 섹션 목록 */
  allSections?: AgendaSection[];
  /** true이면 관리자 템플릿 편집 모드 (옵션 편집 등 관리 기능 표시) */
  isTemplateEditor?: boolean;
  /** 읽기 전용 (수정결의 원안 등) */
  readOnly?: boolean;
}

// 기간 계산 유틸
function calcDuration(startStr: string, endStr: string): string {
  if (!startStr || !endStr) return "";
  const start = new Date(startStr);
  const end = new Date(endStr);
  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "종료일이 시작일보다 앞섭니다";
  if (diffDays === 0) return "당일";
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) months--;
  if (months >= 12) {
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return rem === 0 ? `약 ${years}년` : `약 ${years}년 ${rem}개월`;
  }
  if (months > 0) return `약 ${months}개월`;
  return `${diffDays + 1}일`;
}

function formatAmountInput(value: string): string {
  const num = value.replace(/[^0-9]/g, "");
  if (!num) return "";
  return Number(num).toLocaleString("ko-KR");
}

function parseAmountNumber(formatted: string): number {
  return Number(formatted.replace(/[^0-9]/g, "")) || 0;
}

function findEstimateMinAmount(allSections: AgendaSection[], currentIndex: number): number | null {
  for (let i = currentIndex - 1; i >= 0; i--) {
    const s = allSections[i];
    if (s.sectionType === "table" && /견적/.test(s.title)) {
      const amounts: number[] = [];
      for (const row of (s.tableData?.rows || [])) {
        for (const cell of row) {
          if (cell.isHeader) continue;
          const num = parseAmountNumber(cell.text || "");
          if (num > 0) amounts.push(num);
        }
      }
      if (amounts.length > 0) return Math.min(...amounts);
    }
  }
  return null;
}

export default function SectionCard({
  section,
  index,
  totalCount,
  onChange,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  allSections,
  isTemplateEditor = false,
  readOnly = false,
}: SectionCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [showDropdownEditor, setShowDropdownEditor] = useState(false);
  const [newOptionText, setNewOptionText] = useState("");
  const [dropdownSearch, setDropdownSearch] = useState("");
  const [showDropdownList, setShowDropdownList] = useState(false);
  const [addingCustomOption, setAddingCustomOption] = useState(false);
  const [customOptionText, setCustomOptionText] = useState("");
  const [editingOptionIndex, setEditingOptionIndex] = useState<number | null>(null);
  const [editingOptionText, setEditingOptionText] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);
  const isTable = section.sectionType === "table";
  const isDate = section.sectionType === "date";
  const isAmount = section.sectionType === "amount";
  const isDropdown = section.sectionType === "dropdown";
  const isGroup = section.sectionType === "group";
  const isEstimate = section.sectionType === "estimate";

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id, disabled: readOnly });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdownList(false);
        setAddingCustomOption(false);
        setCustomOptionText("");
        setEditingOptionIndex(null);
        setEditingOptionText("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 자동 높이 조절 (문단만)
  useEffect(() => {
    if (!isTable && !isDate && !isAmount && !isDropdown && !isGroup && !isEstimate && textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        textareaRef.current.scrollHeight + "px";
    }
  }, [section.content, isTable, isDate, isAmount, isDropdown, isGroup, isEstimate]);

  const handleContentChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    onChange(section.id, { content: e.target.value });
    e.target.style.height = "auto";
    e.target.style.height = e.target.scrollHeight + "px";
  };

  // 타입 순환: 문단 → 표 → 날짜 → 금액 → 문단 (드롭다운은 관리자 템플릿 전용)
  const SECTION_TYPE_CYCLE = ["paragraph", "table", "date", "amount"] as const;
  const handleToggleType = () => {
    const currentType = section.sectionType || "paragraph";
    if (currentType === "group") return;
    const idx = SECTION_TYPE_CYCLE.indexOf(currentType as any);
    const nextType = idx === -1 ? "paragraph" : SECTION_TYPE_CYCLE[(idx + 1) % SECTION_TYPE_CYCLE.length];
    if (nextType === "table") {
      onChange(section.id, {
        sectionType: "table",
        tableData: section.tableData || {
          caption: section.title || "",
          columns: 3,
          rows: [
            [
              { text: "항목1", isHeader: true, align: "center" },
              { text: "항목2", isHeader: true, align: "center" },
              { text: "항목3", isHeader: true, align: "center" },
            ],
            [
              { text: "", align: "left" },
              { text: "", align: "left" },
              { text: "", align: "left" },
            ],
          ],
        },
      });
    } else {
      onChange(section.id, { sectionType: nextType, content: section.content || "" });
    }
  };

  // 표 데이터 변경 핸들러
  const handleTableChange = (tableBlock: {
    type: "table";
    caption?: string;
    columns: number;
    rows: TableCell[][];
  }) => {
    onChange(section.id, {
      tableData: {
        caption: tableBlock.caption,
        columns: tableBlock.columns,
        rows: tableBlock.rows,
      },
      title: tableBlock.caption || section.title,
    });
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`section-card ${isTable ? "table-card" : ""}`}
    >
      <style jsx>{`
        .section-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          overflow: visible;
          margin-bottom: 16px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
          position: relative;
        }
        .section-card.table-card {
          border-color: #c7d2fe;
          background: #fafbff;
        }
        .section-card.table-card::after {
          content: "";
          position: absolute;
          inset: 0 0 auto;
          height: 6px;
          background: linear-gradient(90deg, #a5b4fc, #2dd4bf);
          border-radius: 0 0 12px 12px;
        }
        .section-card:hover {
          border-color: #d1d5db;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
        }
        .section-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
          border-radius: 12px 12px 0 0;
        }
        .drag-handle {
          cursor: grab;
          padding: 4px;
          color: #9ca3af;
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }
        .drag-handle:hover {
          color: #6b7280;
        }
        .drag-handle:active {
          cursor: grabbing;
        }
        .section-number {
          font-size: 12px;
          font-weight: 600;
          color: #6b7280;
          background: #e5e7eb;
          padding: 2px 8px;
          border-radius: 4px;
          flex-shrink: 0;
        }
        .type-badge {
          font-size: 11px;
          padding: 2px 6px;
          border-radius: 4px;
          font-weight: 500;
          cursor: pointer;
          border: 1px solid transparent;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          flex-shrink: 0;
          transition: all 0.15s;
        }
        .type-badge.paragraph {
          background: #eff6ff;
          color: #2563eb;
          border-color: #bfdbfe;
        }
        .type-badge.paragraph:hover {
          background: #dbeafe;
        }
        .type-badge.table {
          background: #f0fdf4;
          color: #16a34a;
          border-color: #bbf7d0;
        }
        .type-badge.table:hover {
          background: #dcfce7;
        }
        .type-badge.date {
          background: #fff7ed;
          color: #c2410c;
          border-color: #fed7aa;
        }
        .type-badge.date:hover {
          background: #ffedd5;
        }
        .type-badge.amount {
          background: #fefce8;
          color: #a16207;
          border-color: #fde68a;
        }
        .type-badge.amount:hover {
          background: #fef9c3;
        }
        .type-badge.dropdown {
          background: #fdf4ff;
          color: #7e22ce;
          border-color: #e9d5ff;
        }
        .type-badge.dropdown:hover {
          background: #f3e8ff;
        }
        .type-badge.estimate {
          background: #f0fdf4;
          color: #15803d;
          border-color: #86efac;
        }
        .type-badge.estimate:hover {
          background: #dcfce7;
        }
        .type-badge.group {
          background: #eef2ff;
          color: #4338ca;
          border-color: #c7d2fe;
          cursor: default;
        }
        .title-input {
          flex: 1;
          border: none;
          background: transparent;
          font-size: 14px;
          font-weight: 600;
          color: #1f2937;
          outline: none;
          min-width: 0;
        }
        .title-input::placeholder {
          color: #9ca3af;
        }
        .required-badge {
          font-size: 11px;
          padding: 2px 6px;
          background: #fee2e2;
          color: #dc2626;
          border-radius: 4px;
          font-weight: 500;
          flex-shrink: 0;
        }
        .action-buttons {
          display: flex;
          gap: 2px;
          flex-shrink: 0;
        }
        .action-btn {
          padding: 5px;
          background: none;
          border: 1px solid transparent;
          border-radius: 6px;
          cursor: pointer;
          color: #6b7280;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .action-btn:hover {
          background: #f3f4f6;
          border-color: #e5e7eb;
        }
        .action-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .action-btn.delete:hover {
          background: #fee2e2;
          color: #dc2626;
        }
        .section-body {
          padding: 16px;
        }
        .section-body.table-body {
          padding: 0;
        }
        .table-section-wrapper {
          border-top: 1px solid transparent;
          background: #fdfdfd;
          padding: 16px;
          border-radius: 0 0 12px 12px;
          border: 1px solid #e5e7eb;
          border-top: none;
          box-shadow: inset 0 1px 3px rgba(15, 23, 42, 0.04);
          margin: 0;
        }
        .content-textarea {
          width: 100%;
          min-height: 80px;
          padding: 12px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          font-size: 14px;
          line-height: 1.6;
          color: #374151;
          resize: none;
          outline: none;
          transition: border-color 0.2s;
        }
        .content-textarea:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }
        .content-textarea::placeholder {
          color: #9ca3af;
        }
        .char-count {
          text-align: right;
          font-size: 12px;
          color: #9ca3af;
          margin-top: 6px;
        }
      `}</style>

      <div className="section-header">
        {/* 드래그 핸들 */}
        <div
          className="drag-handle"
          style={readOnly ? { opacity: 0.35, cursor: "default" } : undefined}
          {...(!readOnly ? { ...attributes, ...listeners } : {})}
        >
          <GripVertical size={16} />
        </div>

        {/* 섹션 번호 */}
        <span className="section-number">{index + 1}</span>

        {/* 타입 뱃지 (클릭으로 순환 전환) */}
        {!isGroup && (
          <button
            type="button"
            className={`type-badge ${section.sectionType || "paragraph"}`}
            onClick={readOnly || isEstimate ? undefined : handleToggleType}
            title={isEstimate ? "견적업체" : "클릭하여 섹션 타입 변경 (문단→표→날짜→금액)"}
            style={isEstimate || readOnly ? { cursor: "default" } : undefined}
          >
            {isTable ? (
              <><Table2 size={12} />표</>
            ) : isDate ? (
              <><Calendar size={12} />날짜</>
            ) : isAmount ? (
              <><Banknote size={12} />금액</>
            ) : isDropdown ? (
              <><ChevronDownIcon size={12} />드롭다운</>
            ) : isEstimate ? (
              <><Building2 size={12} />견적업체</>
            ) : (
              <><Type size={12} />문단</>
            )}
          </button>
        )}
        {isGroup && (
          <span className="type-badge group"><Layers size={12} />그룹</span>
        )}

        {/* 섹션 제목 입력 */}
        <input
          ref={titleInputRef}
          type="text"
          className="title-input"
          readOnly={readOnly}
          value={section.title}
          onChange={(e) =>
            onChange(section.id, { title: e.target.value })
          }
          placeholder={
            isTable
              ? "표 제목 (예: 사업 개요, 구매 물품 목록)"
              : "섹션 제목 (예: 사업명, 사업내용)"
          }
        />

        {/* 날짜 타입: 단일/기간 토글을 헤더에 배치 */}
        {isDate && !readOnly && (
          <div style={{ display: "flex", gap: 0, borderRadius: 6, overflow: "hidden", border: "1px solid #e5e7eb", flexShrink: 0 }}>
            <button type="button" onClick={() => onChange(section.id, { isDateRange: false, dateEndContent: "" })}
              style={{ padding: "3px 10px", border: "none", fontSize: 11, fontWeight: 600, cursor: "pointer",
                background: !section.isDateRange ? "#c2410c" : "white", color: !section.isDateRange ? "white" : "#9ca3af" }}>
              단일</button>
            <button type="button" onClick={() => onChange(section.id, { isDateRange: true })}
              style={{ padding: "3px 10px", border: "none", borderLeft: "1px solid #e5e7eb", fontSize: 11, fontWeight: 600, cursor: "pointer",
                background: section.isDateRange ? "#c2410c" : "white", color: section.isDateRange ? "white" : "#9ca3af" }}>
              기간</button>
          </div>
        )}

        {/* 필수 표시 */}
        {section.isRequired && (
          <span className="required-badge">필수</span>
        )}

        {/* 견적업체: ㈜ 삽입 */}
        {isEstimate && !readOnly && (
          <button
            type="button"
            onClick={() => {
              const vendors = [...(section.estimateVendors || [])];
              const idx = vendors.findIndex(v => !v.name.endsWith("㈜"));
              if (idx >= 0) {
                vendors[idx] = { ...vendors[idx], name: vendors[idx].name + "㈜" };
              } else if (vendors.length > 0) {
                vendors[0] = { ...vendors[0], name: vendors[0].name + "㈜" };
              }
              onChange(section.id, { estimateVendors: vendors });
            }}
            style={{ padding: "2px 6px", background: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: 4, fontSize: 11, fontWeight: 700, color: "#475569", cursor: "pointer", flexShrink: 0, lineHeight: 1.3 }}
            title="선택된 업체명에 ㈜ 추가"
          >㈜</button>
        )}

        {/* 액션 버튼 */}
        {!readOnly && (
        <div className="action-buttons">
          <button
            type="button"
            className="action-btn"
            onClick={() => onMoveUp(section.id)}
            disabled={index === 0}
            title="위로 이동"
          >
            <ChevronUp size={15} />
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() => onMoveDown(section.id)}
            disabled={index === totalCount - 1}
            title="아래로 이동"
          >
            <ChevronDown size={15} />
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() => onDuplicate(section.id)}
            title="복제"
          >
            <Copy size={15} />
          </button>
          <button
            type="button"
            className="action-btn delete"
            onClick={() => {
              if (confirm("이 섹션을 삭제하시겠습니까?")) {
                onDelete(section.id);
              }
            }}
            title="삭제"
          >
            <Trash2 size={15} />
          </button>
        </div>
        )}
      </div>

      {/* 본문: 타입별 렌더링 */}
      {isTable ? (
        <div className="section-body table-body">
          <div className="table-section-wrapper">
            {readOnly ? (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <tbody>
                  {(section.tableData?.rows || []).map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => {
                        if (cell.merged) return null;
                        const Tag = cell.isHeader ? "th" : "td";
                        return (
                          <Tag
                            key={ci}
                            style={{
                              border: "1px solid #e5e7eb",
                              padding: 8,
                              textAlign:
                              cell.align === "center" || cell.align === "right"
                                ? cell.align
                                : "left",
                              background: cell.isHeader ? "#f1f5f9" : undefined,
                              fontWeight: cell.isHeader ? 600 : 400,
                            }}
                          >
                            {cell.text || ""}
                          </Tag>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
            <TableEditor
              showHeader={false}
              table={{
                type: "table" as const,
                caption: section.tableData?.caption || section.title,
                columns: section.tableData?.columns || 3,
                rows: section.tableData?.rows || [
                  [
                    { text: "항목1", isHeader: true, align: "center" as const },
                    { text: "항목2", isHeader: true, align: "center" as const },
                    { text: "항목3", isHeader: true, align: "center" as const },
                  ],
                  [
                    { text: "", align: "left" as const },
                    { text: "", align: "left" as const },
                    { text: "", align: "left" as const },
                  ],
                ],
              }}
              onChange={handleTableChange}
            />
            )}
          </div>
        </div>
      ) : isDate ? (
        <div className="section-body">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <input
              type="date"
              readOnly={readOnly}
              value={section.content || ""}
              onChange={(e) => onChange(section.id, { content: e.target.value })}
              style={{
                padding: "10px 14px", border: "1px solid #e5e7eb", borderRadius: 8,
                fontSize: 14, color: "#374151", background: readOnly ? "#f9fafb" : "white", outline: "none", cursor: readOnly ? "default" : "pointer",
              }}
            />
            {section.isDateRange && (
              <>
                <ArrowRight size={16} color="#9ca3af" />
                <input
                  type="date"
                  readOnly={readOnly}
                  value={section.dateEndContent || ""}
                  onChange={(e) => onChange(section.id, { dateEndContent: e.target.value })}
                  style={{
                    padding: "10px 14px", border: "1px solid #e5e7eb", borderRadius: 8,
                    fontSize: 14, color: "#374151", background: readOnly ? "#f9fafb" : "white", outline: "none", cursor: readOnly ? "default" : "pointer",
                  }}
                />
              </>
            )}
            {/* 단일 날짜 표시 */}
            {section.content && !section.isDateRange && (
              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                {new Date(section.content).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
              </span>
            )}
            {/* 기간 날짜 표시 + 기간 */}
            {section.isDateRange && section.content && section.dateEndContent && (
              <>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                  {new Date(section.content).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
                  {" ~ "}
                  {new Date(section.dateEndContent).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
                </span>
                <span style={{
                  fontSize: 12, fontWeight: 600, padding: "2px 8px", borderRadius: 6,
                  background: calcDuration(section.content, section.dateEndContent).includes("앞섭") ? "#fef2f2" : "#eff6ff",
                  color: calcDuration(section.content, section.dateEndContent).includes("앞섭") ? "#dc2626" : "#2563eb",
                }}>
                  {calcDuration(section.content, section.dateEndContent)}
                </span>
              </>
            )}
          </div>
        </div>
      ) : isAmount ? (
        <div className="section-body">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ position: "relative", width: 280 }}>
                <input
                  type="text"
                  inputMode="numeric"
                  readOnly={readOnly}
                  value={section.content ? formatAmountInput(section.content) : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    onChange(section.id, { content: raw });
                  }}
                  placeholder="금액을 입력하세요"
                  style={{
                    width: "100%", padding: "10px 40px 10px 14px",
                    border: "1px solid #e5e7eb", borderRadius: 8,
                    fontSize: 15, fontWeight: 600, color: "#374151",
                    background: readOnly ? "#f9fafb" : "white", outline: "none",
                    fontVariantNumeric: "tabular-nums",
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#f59e0b"}
                  onBlur={(e) => e.target.style.borderColor = "#e5e7eb"}
                />
                <span style={{
                  position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
                  fontSize: 14, fontWeight: 600, color: "#9ca3af",
                }}>원</span>
              </div>
              {section.content && parseAmountNumber(section.content) > 0 && (
                <>
                  <span style={{ fontSize: 13, color: "#6b7280" }}>
                    {formatAmountInput(section.content)}원
                  </span>
                  {parseAmountNumber(section.content) >= 100000000 && (
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>
                      ({(parseAmountNumber(section.content) / 100000000).toFixed(parseAmountNumber(section.content) % 100000000 === 0 ? 0 : 1)}억원)
                    </span>
                  )}
                  {parseAmountNumber(section.content) >= 10000 && parseAmountNumber(section.content) < 100000000 && (
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>
                      ({(parseAmountNumber(section.content) / 10000).toFixed(parseAmountNumber(section.content) % 10000 === 0 ? 0 : 1)}만원)
                    </span>
                  )}
                </>
              )}
            </div>
            {allSections && section.content && (() => {
              const minEstimate = findEstimateMinAmount(allSections, index);
              if (minEstimate === null) return null;
              const currentAmount = parseAmountNumber(section.content);
              const isMatch = currentAmount === minEstimate;
              return (
                <div style={{
                  padding: "10px 14px", borderRadius: 8,
                  background: isMatch ? "#f0fdf4" : "#fef2f2",
                  border: `1px solid ${isMatch ? "#bbf7d0" : "#fecaca"}`,
                  fontSize: 13,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, color: isMatch ? "#166534" : "#991b1b", fontWeight: 600 }}>
                    {isMatch ? "✓" : "✗"} 견적 최소금액 검증
                  </div>
                  <div style={{ color: isMatch ? "#15803d" : "#b91c1c", marginTop: 4, fontSize: 12 }}>
                    견적 최소금액: {formatAmountInput(String(minEstimate))}원
                    {!isMatch && (
                      <span> (차이: {formatAmountInput(String(Math.abs(currentAmount - minEstimate)))}원)</span>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      ) : isDropdown ? (
        <div className="section-body">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* 검색 가능한 커스텀 드롭다운 */}
            <div ref={dropdownRef} style={{ position: "relative", maxWidth: 400 }}>
              <div
                onClick={() => !readOnly && setShowDropdownList(!showDropdownList)}
                style={{
                  padding: "10px 14px",
                  border: `1px solid ${showDropdownList ? "#3b82f6" : "#e5e7eb"}`,
                  borderRadius: 8,
                  fontSize: 14,
                  color: section.content ? "#374151" : "#9ca3af",
                  cursor: readOnly ? "default" : "pointer",
                  background: readOnly ? "#f9fafb" : "white",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  transition: "border-color 0.15s",
                  boxShadow: showDropdownList ? "0 0 0 3px rgba(59,130,246,0.1)" : "none",
                }}
              >
                <span>
                  {section.content
                    ? (section.dropdownOptions || []).find(o => o.value === section.content)?.label || section.content
                    : "-- 선택하세요 --"}
                </span>
                <ChevronDownIcon size={16} color="#9ca3af" style={{ transform: showDropdownList ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }} />
              </div>
              {showDropdownList && !readOnly && (
                <div style={{
                  position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
                  background: "white", border: "1px solid #e5e7eb", borderRadius: 8,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 30,
                  maxHeight: 280, display: "flex", flexDirection: "column",
                }}>
                  <div style={{ padding: "8px 10px", borderBottom: "1px solid #f3f4f6" }}>
                    <input
                      type="text"
                      value={dropdownSearch}
                      onChange={(e) => setDropdownSearch(e.target.value)}
                      placeholder="옵션 검색..."
                      autoFocus
                      style={{
                        width: "100%", padding: "8px 10px",
                        border: "1px solid #e5e7eb", borderRadius: 6,
                        fontSize: 13, outline: "none",
                      }}
                      onFocus={(e) => e.target.style.borderColor = "#3b82f6"}
                      onBlur={(e) => e.target.style.borderColor = "#e5e7eb"}
                    />
                  </div>
                  <div style={{ overflowY: "auto", maxHeight: 220 }}>
                    {/* 옵션 추가 영역 - 항상 맨 위 */}
                    {addingCustomOption ? (
                      <div style={{ padding: "8px 10px", borderBottom: "1px solid #e5e7eb", background: "#f0fdf4", display: "flex", gap: 6, alignItems: "center" }}>
                        <input
                          ref={customInputRef}
                          type="text"
                          value={customOptionText}
                          onChange={(e) => setCustomOptionText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && customOptionText.trim()) {
                              const val = customOptionText.trim();
                              const newOpt: DropdownOption = { value: "custom_" + Date.now(), label: val, isCustom: true };
                              const opts = [newOpt, ...(section.dropdownOptions || [])];
                              onChange(section.id, { dropdownOptions: opts, content: newOpt.value });
                              setCustomOptionText("");
                              setAddingCustomOption(false);
                              setShowDropdownList(false);
                              setDropdownSearch("");
                            } else if (e.key === "Escape") {
                              setCustomOptionText("");
                              setAddingCustomOption(false);
                            }
                          }}
                          placeholder="새 옵션을 입력하세요"
                          autoFocus
                          style={{ flex: 1, padding: "6px 8px", border: "1px solid #bbf7d0", borderRadius: 5, fontSize: 13, outline: "none", background: "white" }}
                          onFocus={(e) => e.target.style.borderColor = "#22c55e"}
                          onBlur={(e) => e.target.style.borderColor = "#bbf7d0"}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!customOptionText.trim()) return;
                            const val = customOptionText.trim();
                            const newOpt: DropdownOption = { value: "custom_" + Date.now(), label: val, isCustom: true };
                            const opts = [newOpt, ...(section.dropdownOptions || [])];
                            onChange(section.id, { dropdownOptions: opts, content: newOpt.value });
                            setCustomOptionText("");
                            setAddingCustomOption(false);
                            setShowDropdownList(false);
                            setDropdownSearch("");
                          }}
                          style={{ padding: "5px 10px", background: "#22c55e", color: "white", border: "none", borderRadius: 5, fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}
                        >추가</button>
                        <button
                          type="button"
                          onClick={() => { setCustomOptionText(""); setAddingCustomOption(false); }}
                          style={{ padding: "5px 8px", background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 15, lineHeight: 1 }}
                        >×</button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setAddingCustomOption(true); }}
                        style={{ width: "100%", padding: "9px 14px", border: "none", borderBottom: "1px solid #e5e7eb", background: "#f0fdf4", fontSize: 13, color: "#16a34a", cursor: "pointer", textAlign: "left", fontWeight: 600 }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "#dcfce7"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "#f0fdf4"}
                      >+ 옵션 추가</button>
                    )}
                    {/* 선택 해제 */}
                    <button
                      type="button"
                      onClick={() => { onChange(section.id, { content: "" }); setShowDropdownList(false); setDropdownSearch(""); }}
                      style={{
                        width: "100%", padding: "9px 14px", border: "none", background: !section.content ? "#eff6ff" : "none",
                        fontSize: 13, color: "#9ca3af", cursor: "pointer", textAlign: "left",
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = "#f3f4f6"}
                      onMouseLeave={(e) => e.currentTarget.style.background = !section.content ? "#eff6ff" : "transparent"}
                    >-- 선택 해제 --</button>
                    {/* 옵션 목록 */}
                    {(section.dropdownOptions || [])
                      .filter(opt => !dropdownSearch || opt.label.toLowerCase().includes(dropdownSearch.toLowerCase()))
                      .map((opt, filteredIdx) => {
                        const realIdx = (section.dropdownOptions || []).indexOf(opt);
                        const isEditing = editingOptionIndex === realIdx;
                        return isEditing ? (
                          <div key={opt.value} style={{ display: "flex", gap: 4, alignItems: "center", padding: "6px 10px", borderTop: "1px solid #f3f4f6", background: "#fffbeb" }}>
                            <input
                              type="text"
                              value={editingOptionText}
                              onChange={(e) => setEditingOptionText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && editingOptionText.trim()) {
                                  const opts = [...(section.dropdownOptions || [])];
                                  const wasSelected = section.content === opts[realIdx].value;
                                  opts[realIdx] = { ...opts[realIdx], label: editingOptionText.trim(), value: "custom_" + Date.now() };
                                  const updates: Partial<AgendaSection> = { dropdownOptions: opts };
                                  if (wasSelected) updates.content = opts[realIdx].value;
                                  onChange(section.id, updates);
                                  setEditingOptionIndex(null);
                                  setEditingOptionText("");
                                } else if (e.key === "Escape") {
                                  setEditingOptionIndex(null);
                                  setEditingOptionText("");
                                }
                              }}
                              autoFocus
                              style={{ flex: 1, padding: "5px 8px", border: "1px solid #fde68a", borderRadius: 5, fontSize: 13, outline: "none", background: "white" }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!editingOptionText.trim()) return;
                                const opts = [...(section.dropdownOptions || [])];
                                const wasSelected = section.content === opts[realIdx].value;
                                opts[realIdx] = { ...opts[realIdx], label: editingOptionText.trim(), value: "custom_" + Date.now() };
                                const updates: Partial<AgendaSection> = { dropdownOptions: opts };
                                if (wasSelected) updates.content = opts[realIdx].value;
                                onChange(section.id, updates);
                                setEditingOptionIndex(null);
                                setEditingOptionText("");
                              }}
                              style={{ padding: "4px 8px", background: "#f59e0b", color: "white", border: "none", borderRadius: 4, fontSize: 11, fontWeight: 600, cursor: "pointer" }}
                            >저장</button>
                            <button
                              type="button"
                              onClick={() => { setEditingOptionIndex(null); setEditingOptionText(""); }}
                              style={{ padding: "4px 6px", background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 15, lineHeight: 1 }}
                            >×</button>
                          </div>
                        ) : (
                          <div
                            key={opt.value}
                            style={{
                              display: "flex", alignItems: "center",
                              background: section.content === opt.value ? "#eff6ff" : "transparent",
                              borderTop: "1px solid #f8f9fa",
                            }}
                            onMouseEnter={(e) => { if (section.content !== opt.value) e.currentTarget.style.background = "#f3f4f6"; }}
                            onMouseLeave={(e) => { if (section.content !== opt.value) e.currentTarget.style.background = "transparent"; }}
                          >
                            <button
                              type="button"
                              onClick={() => { onChange(section.id, { content: opt.value }); setShowDropdownList(false); setDropdownSearch(""); }}
                              style={{
                                flex: 1, padding: "9px 14px", border: "none", background: "transparent",
                                fontSize: 13, color: section.content === opt.value ? "#2563eb" : "#374151",
                                fontWeight: section.content === opt.value ? 600 : 400,
                                cursor: "pointer", textAlign: "left",
                              }}
                            >{opt.label}</button>
                            {opt.isCustom && (
                              <div style={{ display: "flex", gap: 2, paddingRight: 8, flexShrink: 0 }}>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setEditingOptionIndex(realIdx); setEditingOptionText(opt.label); }}
                                  style={{ padding: "2px 6px", background: "none", border: "none", color: "#6b7280", cursor: "pointer", fontSize: 11 }}
                                  title="편집"
                                >✏️</button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const opts = (section.dropdownOptions || []).filter((_, idx) => idx !== realIdx);
                                    const updates: Partial<AgendaSection> = { dropdownOptions: opts };
                                    if (section.content === opt.value) updates.content = "";
                                    onChange(section.id, updates);
                                  }}
                                  style={{ padding: "2px 6px", background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 11 }}
                                  title="삭제"
                                >🗑️</button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {(section.dropdownOptions || []).filter(opt => !dropdownSearch || opt.label.toLowerCase().includes(dropdownSearch.toLowerCase())).length === 0 && dropdownSearch.trim() && (
                      <div style={{ padding: "12px 14px", fontSize: 13, color: "#9ca3af", textAlign: "center" }}>
                        검색 결과가 없습니다
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {/* 옵션 편집 토글 - 관리자(템플릿 편집) 전용 */}
            {isTemplateEditor && (
              <>
                <button
                  type="button"
                  onClick={() => setShowDropdownEditor(!showDropdownEditor)}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 4,
                    fontSize: 12, color: "#6b7280", background: "none", border: "none",
                    cursor: "pointer", padding: 0, width: "fit-content",
                  }}
                >
                  <ChevronDownIcon size={13} style={{ transform: showDropdownEditor ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
                  옵션 편집 ({(section.dropdownOptions || []).length}개)
                </button>
                {showDropdownEditor && (
                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 12 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
                      {(section.dropdownOptions || []).map((opt, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) => {
                              const opts = [...(section.dropdownOptions || [])];
                              opts[i] = { ...opts[i], label: e.target.value, value: e.target.value.toLowerCase().replace(/\s+/g, "_") };
                              onChange(section.id, { dropdownOptions: opts });
                            }}
                            style={{ flex: 1, padding: "6px 10px", border: "1px solid #e2e8f0", borderRadius: 6, fontSize: 13 }}
                            placeholder={`옵션 ${i + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const opts = (section.dropdownOptions || []).filter((_, idx) => idx !== i);
                              onChange(section.id, { dropdownOptions: opts });
                            }}
                            style={{ padding: "4px 8px", background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 18, lineHeight: 1 }}
                          >×</button>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        value={newOptionText}
                        onChange={(e) => setNewOptionText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && newOptionText.trim()) {
                            const opts = [...(section.dropdownOptions || []), { value: newOptionText.trim().toLowerCase().replace(/\s+/g, "_"), label: newOptionText.trim() }];
                            onChange(section.id, { dropdownOptions: opts });
                            setNewOptionText("");
                          }
                        }}
                        style={{ flex: 1, padding: "6px 10px", border: "1px solid #e2e8f0", borderRadius: 6, fontSize: 13 }}
                        placeholder="새 옵션 입력 후 Enter"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newOptionText.trim()) return;
                          const opts = [...(section.dropdownOptions || []), { value: newOptionText.trim().toLowerCase().replace(/\s+/g, "_"), label: newOptionText.trim() }];
                          onChange(section.id, { dropdownOptions: opts });
                          setNewOptionText("");
                        }}
                        style={{ padding: "6px 14px", background: "#3b82f6", color: "white", border: "none", borderRadius: 6, fontSize: 13, cursor: "pointer" }}
                      >추가</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : isEstimate ? (
        <div className="section-body">
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {/* 테이블 형태 견적업체 입력 */}
            <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)" }}>
                  <th style={{ padding: "10px 12px", fontWeight: 600, color: "#334155", borderBottom: "2px solid #cbd5e1", textAlign: "center", width: 72 }}>선정</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600, color: "#334155", borderBottom: "2px solid #cbd5e1", textAlign: "center" }}>업체명</th>
                  <th
                    style={{
                      padding: "10px 12px",
                      fontWeight: 600,
                      color: "#334155",
                      borderBottom: "2px solid #cbd5e1",
                      textAlign: "center",
                      verticalAlign: "middle",
                      minWidth: 132,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 3,
                        lineHeight: 1.25,
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "-0.02em" }}>
                        견적금액
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: "#64748b",
                          letterSpacing: "0.02em",
                        }}
                      >
                        원 · VAT 포함
                      </span>
                    </div>
                  </th>
                  <th style={{ padding: "10px 12px", fontWeight: 600, color: "#334155", borderBottom: "2px solid #cbd5e1", textAlign: "center", width: 40 }}></th>
                </tr>
              </thead>
              <tbody>
                {(section.estimateVendors || []).map((vendor, vi) => (
                  <tr
                    key={vi}
                    style={{
                      background: vendor.isSelected ? "linear-gradient(90deg, rgba(22,163,74,0.12) 0%, rgba(240,253,244,0.95) 8%, #f0fdf4 100%)" : "#ffffff",
                      borderBottom: "1px solid #f3f4f6",
                      outline: vendor.isSelected ? "1px solid rgba(22, 163, 74, 0.45)" : undefined,
                      outlineOffset: vendor.isSelected ? -1 : undefined,
                    }}
                  >
                    <td style={{ padding: "8px 12px", textAlign: "center", verticalAlign: "middle" }}>
                      <button type="button" onClick={() => {
                        const vendors = (section.estimateVendors || []).map((v, i) => ({ ...v, isSelected: i === vi ? !v.isSelected : false }));
                        onChange(section.id, { estimateVendors: vendors });
                      }} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                        {vendor.isSelected
                          ? <CheckCircle2 size={20} color="#16a34a" strokeWidth={2.25} />
                          : <Circle size={20} color="#cbd5e1" />}
                        {vendor.isSelected && (
                          <span style={{ fontSize: 10, fontWeight: 700, color: "#15803d", letterSpacing: "0.06em" }}>선정</span>
                        )}
                      </button>
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input type="text" value={vendor.name} onChange={(e) => {
                        const vendors = [...(section.estimateVendors || [])];
                        vendors[vi] = { ...vendors[vi], name: e.target.value };
                        onChange(section.id, { estimateVendors: vendors });
                      }} placeholder="업체명 입력" style={{ width: "100%", padding: "6px 10px", border: "1px solid #e5e7eb", borderRadius: 6, fontSize: 13, outline: "none" }} />
                    </td>
                    <td style={{ padding: "6px 8px" }}>
                      <input type="text" inputMode="numeric" value={vendor.amount ? formatAmountInput(vendor.amount) : ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9]/g, "");
                          const vendors = [...(section.estimateVendors || [])];
                          vendors[vi] = { ...vendors[vi], amount: raw };
                          onChange(section.id, { estimateVendors: vendors });
                        }}
                        placeholder="금액 입력"
                        style={{ width: "100%", padding: "6px 10px", border: "1px solid #e5e7eb", borderRadius: 6, fontSize: 13, outline: "none", textAlign: "right", fontVariantNumeric: "tabular-nums" }}
                      />
                    </td>
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      <button type="button" onClick={() => {
                        const vendors = (section.estimateVendors || []).filter((_, i) => i !== vi);
                        onChange(section.id, { estimateVendors: vendors });
                      }} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", padding: 2, fontSize: 16, lineHeight: 1 }}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* 업체 추가 버튼 */}
            <button type="button" onClick={() => {
              const vendors = [...(section.estimateVendors || []), { name: "", amount: "", isSelected: false }];
              onChange(section.id, { estimateVendors: vendors });
            }} style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
              padding: "8px 0", background: "#f8fafc", border: "1px solid #e5e7eb", borderTop: "none",
              borderRadius: "0 0 8px 8px", fontSize: 13, color: "#6b7280", cursor: "pointer",
            }}>
              <Plus size={14} /> 업체 추가
            </button>
            {/* 선정업체 표시 */}
            {(() => {
              const selected = (section.estimateVendors || []).find(v => v.isSelected);
              if (!selected || !selected.name) return null;
              return (
                <div style={{
                  marginTop: 10, padding: "10px 14px", background: "#f0fdf4", border: "1px solid #bbf7d0",
                  borderRadius: 8, display: "flex", alignItems: "center", gap: 8,
                }}>
                  <CheckCircle2 size={16} color="#16a34a" />
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#166534" }}>선정업체명:</span>
                  <span style={{ fontSize: 13, color: "#166534" }}>{selected.name}</span>
                  {selected.amount && (
                    <span style={{ fontSize: 12, color: "#15803d", marginLeft: 4 }}>
                      ({formatAmountInput(selected.amount)}원)
                    </span>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : isGroup ? (
        <div className="section-body" style={{ background: "#f8fafc", borderTop: "3px solid " + (section.groupColor || "#6366f1") }}>
          <div style={{ fontSize: 13, color: "#94a3b8", textAlign: "center", padding: "8px 0" }}>
            그룹 섹션 — 하위 섹션을 추가하려면 아래 "섹션 추가" 버튼을 사용하세요.
          </div>
        </div>
      ) : (
        <div className="section-body">
          {/* 계정과목 섹션: 부서명 힌트 */}
          {/계정과목/.test(section.title) && !readOnly && (
            <div style={{
              display: "flex", alignItems: "center", gap: 6, marginBottom: 8,
              padding: "6px 10px", background: "#eff6ff", borderRadius: 6, fontSize: 12, color: "#2563eb",
            }}>
              <span style={{ fontWeight: 600 }}>Tip:</span> 내용 입력 시 부서명이 자동 표시됩니다 (예: 학생지원비 → 학생지원비(부서명))
            </div>
          )}
          {isTemplateEditor && !readOnly && !isTable && !isGroup && !isDropdown && !isEstimate && (
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 4 }}>
                입력란 안내 문구 (placeholder)
              </label>
              <input
                type="text"
                value={section.contentPlaceholder || ""}
                onChange={(e) => onChange(section.id, { contentPlaceholder: e.target.value })}
                placeholder="예: 계정과목을 입력하세요. (예: 학생지원비)"
                style={{ width: "100%", padding: "8px 10px", border: "1px solid #e2e8f0", borderRadius: 6, fontSize: 13 }}
              />
            </div>
          )}
          <textarea
            ref={textareaRef}
            className="content-textarea"
            readOnly={readOnly}
            value={section.content}
            onChange={handleContentChange}
            placeholder={
              (section.contentPlaceholder && section.contentPlaceholder.trim())
                ? section.contentPlaceholder
                : /계정과목/.test(section.title)
                  ? "계정과목을 입력하세요. (예: 학생지원비)"
                  : "섹션 내용을 입력하세요."
            }
          />
          <div className="char-count">{section.content.length}자</div>
        </div>
      )}
    </div>
  );
}

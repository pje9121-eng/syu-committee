"use client";

import { useState, useEffect, useRef } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import SectionCard, { AgendaSection } from "./section-card";
import {
  Plus,
  FileSpreadsheet,
  Download,
  Upload,
  Table2,
  Type,
  ChevronDown as ChevronDownIcon,
  Calendar,
  Layers,
  Banknote,
  Building2,
} from "lucide-react";

interface TemplateItem {
  id: number;
  name: string;
  description?: string;
  contentJson: {
    blocks: any[];
  };
  isActive: boolean;
}

interface SectionListProps {
  sections: AgendaSection[];
  onChange: (sections: AgendaSection[]) => void;
  onExcelUpload: () => void;
  /** DB에서 가져온 템플릿 목록 */
  templates?: TemplateItem[];
  /** 드롭다운 섹션 추가 버튼 표시 여부 (관리자 템플릿 편집용, 기본 false) */
  showDropdownButton?: boolean;
  /** 읽기 전용 (수정결의 원안 패널 등) */
  readOnly?: boolean;
}

export default function SectionList({
  sections,
  onChange,
  onExcelUpload,
  templates: propTemplates,
  showDropdownButton = false,
  readOnly = false,
}: SectionListProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | "">(
    ""
  );
  const [dbTemplates, setDbTemplates] = useState<TemplateItem[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [showExcelMenu, setShowExcelMenu] = useState(false);
  const excelMenuRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // DB 템플릿 로드
  useEffect(() => {
    if (propTemplates && propTemplates.length > 0) {
      setDbTemplates(propTemplates);
      return;
    }
    const token =
      localStorage.getItem("accessToken") || localStorage.getItem("token");
    if (!token) return;

    fetch("/api/agenda-templates?activeOnly=true", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setDbTemplates(data))
      .catch(() => {});
  }, [propTemplates]);

  // 엑셀 메뉴 외부 클릭 닫기
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        excelMenuRef.current &&
        !excelMenuRef.current.contains(e.target as Node)
      ) {
        setShowExcelMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = sections.findIndex((s) => s.id === active.id);
      const newIndex = sections.findIndex((s) => s.id === over.id);
      const newSections = arrayMove(sections, oldIndex, newIndex).map(
        (section, index) => ({ ...section, order: index })
      );
      onChange(newSections);
    }
  };

  const handleSectionChange = (
    id: string,
    updates: Partial<AgendaSection>
  ) => {
    onChange(
      sections.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  const handleDelete = (id: string) => {
    onChange(sections.filter((s) => s.id !== id));
  };

  const handleDuplicate = (id: string) => {
    const section = sections.find((s) => s.id === id);
    if (section) {
      const index = sections.findIndex((s) => s.id === id);
      const newSection: AgendaSection = {
        ...JSON.parse(JSON.stringify(section)),
        id: `section-${Date.now()}`,
        title: `${section.title} (복사본)`,
        order: index + 1,
      };
      const newSections = [
        ...sections.slice(0, index + 1),
        newSection,
        ...sections.slice(index + 1),
      ].map((s, i) => ({ ...s, order: i }));
      onChange(newSections);
    }
  };

  const handleMoveUp = (id: string) => {
    const index = sections.findIndex((s) => s.id === id);
    if (index > 0) {
      onChange(
        arrayMove(sections, index, index - 1).map((s, i) => ({
          ...s,
          order: i,
        }))
      );
    }
  };

  const handleMoveDown = (id: string) => {
    const index = sections.findIndex((s) => s.id === id);
    if (index < sections.length - 1) {
      onChange(
        arrayMove(sections, index, index + 1).map((s, i) => ({
          ...s,
          order: i,
        }))
      );
    }
  };

  // 문단 섹션 추가
  const handleAddParagraph = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "",
      content: "",
      order: sections.length,
      sectionType: "paragraph",
    };
    onChange([...sections, newSection]);
  };

  // 표 섹션 추가
  const handleAddTable = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "",
      content: "",
      order: sections.length,
      sectionType: "table",
      tableData: {
        caption: "",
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
    };
    onChange([...sections, newSection]);
  };

  // 날짜 섹션 추가
  const handleAddDate = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "날짜",
      content: "",
      order: sections.length,
      sectionType: "date",
    };
    onChange([...sections, newSection]);
  };

  // 금액 섹션 추가
  const handleAddAmount = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "금액",
      content: "",
      order: sections.length,
      sectionType: "amount",
    };
    onChange([...sections, newSection]);
  };

  // 견적업체 섹션 추가
  const handleAddEstimate = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "견적업체",
      content: "",
      order: sections.length,
      sectionType: "estimate",
      estimateVendors: [
        { name: "", amount: "", isSelected: false },
        { name: "", amount: "", isSelected: false },
        { name: "", amount: "", isSelected: false },
      ],
    };
    onChange([...sections, newSection]);
  };

  // 드롭다운 섹션 추가
  const handleAddDropdown = () => {
    const newSection: AgendaSection = {
      id: `section-${Date.now()}`,
      title: "선택 항목",
      content: "",
      order: sections.length,
      sectionType: "dropdown",
      dropdownOptions: [
        { value: "option1", label: "옵션 1" },
        { value: "option2", label: "옵션 2" },
        { value: "option3", label: "옵션 3" },
      ],
    };
    onChange([...sections, newSection]);
  };

  // Fallback 하드코딩 템플릿 적용
  const handleApplyFallback = (key: string) => {
    const tpl =
      FALLBACK_TEMPLATES[key as keyof typeof FALLBACK_TEMPLATES];
    if (!tpl) return;
    if (
      sections.length > 0 &&
      sections.some((s) => s.title || s.content)
    ) {
      if (!confirm("템플릿을 적용하면 현재 내용이 대체됩니다. 계속하시겠습니까?"))
        return;
    }
    onChange(
      tpl.map((item, index) => ({
        id: `section-${Date.now()}-${index}`,
        title: item.title,
        content: item.content,
        order: index,
        isRequired: item.isRequired,
        sectionType: "paragraph" as const,
      }))
    );
  };

  // DB 템플릿 적용 (sections 데이터 우선, 없으면 blocks에서 변환)
  const handleApplyDbTemplate = (templateId: number) => {
    const template = dbTemplates.find((t) => t.id === templateId);
    if (!template) return;

    if (
      sections.length > 0 &&
      sections.some((s) => s.title || s.content)
    ) {
      if (
        !confirm(
          "템플릿을 적용하면 현재 작성 중인 내용이 대체됩니다. 계속하시겠습니까?"
        )
      ) {
        return;
      }
    }

    // sections 데이터가 있으면 직접 사용 (date, amount, dropdown 등 보존)
    const contentJson = template.contentJson as any;
    if (contentJson.sections && Array.isArray(contentJson.sections) && contentJson.sections.length > 0) {
      const restored: AgendaSection[] = contentJson.sections.map((s: any, i: number) => ({
        ...s,
        id: `section-${Date.now()}-${i}`,
        order: i,
        content: s.content || "",
      }));
      onChange(restored);
      return;
    }

    // blocks에서 변환 (레거시)
    const newSections: AgendaSection[] = [];
    let order = 0;

    for (const block of template.contentJson.blocks) {
      if (block.type === "paragraph") {
        const lines = (block.text || "").split("\n");
        const title = lines[0].replace(/^\d+\.\s*/, "").trim();
        const content = lines.slice(1).join("\n").trim();
        newSections.push({
          id: `section-${Date.now()}-${order}`,
          title: title || `섹션 ${order + 1}`,
          content,
          order,
          isRequired: order < 2,
          sectionType: "paragraph",
        });
        order++;
      } else if (block.type === "table") {
        newSections.push({
          id: `section-${Date.now()}-${order}`,
          title: block.caption || "표",
          content: "",
          order,
          sectionType: "table",
          tableData: {
            caption: block.caption || "",
            columns: block.columns || 2,
            rows: block.rows || [],
          },
        });
        order++;
      }
    }

    if (newSections.length === 0) {
      alert("이 템플릿에는 변환 가능한 내용이 없습니다.");
      return;
    }
    onChange(newSections);
  };

  // 예시 엑셀 다운로드
  const handleDownloadExampleXlsx = async () => {
    if (!selectedTemplateId) {
      alert("먼저 템플릿을 선택해주세요.");
      return;
    }
    setDownloading(true);
    setShowExcelMenu(false);
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        alert("로그인이 필요합니다.");
        return;
      }
      const res = await fetch(
        `/api/agenda-templates/${selectedTemplateId}/example-xlsx`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("엑셀 다운로드 실패");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      // 선택된 템플릿 이름으로 파일명 생성
      const tpl = dbTemplates.find((t) => t.id === selectedTemplateId);
      const safeName = (tpl?.name || "안건양식")
        .replace(/[^가-힣a-zA-Z0-9\s]/g, "")
        .trim();
      a.download = `${safeName}_예시양식.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "오류 발생";
      alert("엑셀 다운로드 실패: " + msg);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="section-list-container">
      <style jsx>{`
        .section-list-container {
          width: 100%;
        }
        .toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 16px;
          padding: 12px 16px;
          background: #f9fafb;
          border-radius: 10px;
          border: 1px solid #e5e7eb;
          flex-wrap: wrap;
        }
        .toolbar-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .template-select {
          padding: 7px 30px 7px 10px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          font-size: 13px;
          background: white;
          cursor: pointer;
          min-width: 160px;
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 8px center;
        }
        .template-select:focus {
          border-color: #3b82f6;
          outline: none;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
        }
        .btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 7px 12px;
          border: none;
          border-radius: 7px;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.12s;
          white-space: nowrap;
        }
        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .btn-apply {
          background: #7c3aed;
          color: white;
        }
        .btn-apply:hover:not(:disabled) {
          background: #6d28d9;
        }
        .btn-text {
          background: #eff6ff;
          color: #2563eb;
          border: 1px solid #bfdbfe;
        }
        .btn-text:hover:not(:disabled) {
          background: #dbeafe;
        }
        .btn-table {
          background: #f0fdf4;
          color: #16a34a;
          border: 1px solid #bbf7d0;
        }
        .btn-table:hover:not(:disabled) {
          background: #dcfce7;
        }
        .btn-date {
          background: #fff7ed;
          color: #c2410c;
          border: 1px solid #fed7aa;
        }
        .btn-date:hover:not(:disabled) {
          background: #ffedd5;
        }
        .btn-amount {
          background: #fefce8;
          color: #a16207;
          border: 1px solid #fde68a;
        }
        .btn-amount:hover:not(:disabled) {
          background: #fef9c3;
        }
        .btn-estimate {
          background: #f0fdf4;
          color: #15803d;
          border: 1px solid #86efac;
        }
        .btn-estimate:hover:not(:disabled) {
          background: #dcfce7;
        }
        .btn-dropdown {
          background: #fdf4ff;
          color: #7e22ce;
          border: 1px solid #e9d5ff;
        }
        .btn-dropdown:hover:not(:disabled) {
          background: #f3e8ff;
        }
        .btn-secondary {
          background: white;
          color: #374151;
          border: 1px solid #d1d5db;
        }
        .btn-secondary:hover:not(:disabled) {
          background: #f9fafb;
          border-color: #9ca3af;
        }
        .divider {
          width: 1px;
          height: 24px;
          background: #e5e7eb;
        }
        .section-count {
          font-size: 12px;
          color: #6b7280;
          font-weight: 500;
        }

        /* 엑셀 드롭다운 */
        .excel-dropdown {
          position: relative;
        }
        .excel-toggle {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 7px 12px;
          border: 1px solid #d1d5db;
          border-radius: 7px;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          background: white;
          color: #374151;
          transition: all 0.12s;
        }
        .excel-toggle:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }
        .excel-menu {
          position: absolute;
          top: calc(100% + 4px);
          right: 0;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
          z-index: 20;
          min-width: 200px;
          overflow: hidden;
        }
        .excel-menu-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 10px 14px;
          border: none;
          background: none;
          font-size: 13px;
          color: #374151;
          cursor: pointer;
          text-align: left;
          transition: background 0.1s;
        }
        .excel-menu-item:hover:not(:disabled) {
          background: #f3f4f6;
        }
        .excel-menu-item:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .excel-menu-item + .excel-menu-item {
          border-top: 1px solid #f3f4f6;
        }
        .excel-menu-desc {
          font-size: 11px;
          color: #9ca3af;
        }

        .empty-state {
          text-align: center;
          padding: 48px;
          background: #f9fafb;
          border: 2px dashed #d1d5db;
          border-radius: 12px;
        }
        .empty-icon {
          color: #9ca3af;
          margin-bottom: 16px;
        }
        .empty-title {
          font-size: 16px;
          font-weight: 600;
          color: #374151;
          margin: 0 0 8px 0;
        }
        .empty-desc {
          font-size: 14px;
          color: #6b7280;
          margin: 0 0 20px 0;
        }
        .add-section-bottom {
          margin-top: 16px;
          display: flex;
          justify-content: center;
          gap: 8px;
        }
      `}</style>

      {/* 툴바 (1줄 레이아웃) */}
      {!readOnly && (
      <div className="toolbar">
        {/* 왼쪽: 템플릿 선택 + 적용 */}
        <div className="toolbar-group">
          <span className="section-count">
            {sections.length}개
          </span>
          <div className="divider" />

          {dbTemplates.length > 0 ? (
            <>
              <select
                className="template-select"
                value={selectedTemplateId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedTemplateId(val ? Number(val) : "");
                }}
              >
                <option value="">템플릿 선택...</option>
                {dbTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-apply"
                disabled={!selectedTemplateId}
                onClick={() => {
                  if (selectedTemplateId)
                    handleApplyDbTemplate(
                      selectedTemplateId as number
                    );
                }}
              >
                적용
              </button>
            </>
          ) : (
            <select
              className="template-select"
              onChange={(e) => {
                if (e.target.value) {
                  const key = e.target
                    .value as keyof typeof FALLBACK_TEMPLATES;
                  handleApplyFallback(key);
                  e.target.value = "";
                }
              }}
              defaultValue=""
            >
              <option value="" disabled>
                템플릿 선택...
              </option>
              <option value="basic">기본안</option>
              <option value="purchase">용역/구매안</option>
              <option value="contract">계약안</option>
              <option value="personnel">인사안</option>
            </select>
          )}
        </div>

        {/* 오른쪽: 추가 버튼 + 엑셀 */}
        <div className="toolbar-group">
          <button
            type="button"
            className="btn btn-text"
            onClick={handleAddParagraph}
            title="문단 섹션 추가"
          >
            <Type size={14} />
            문단
          </button>
          <button
            type="button"
            className="btn btn-table"
            onClick={handleAddTable}
            title="표 섹션 추가"
          >
            <Table2 size={14} />표
          </button>
          <button
            type="button"
            className="btn btn-date"
            onClick={handleAddDate}
            title="날짜 입력 섹션 추가"
          >
            <Calendar size={14} />날짜
          </button>
          <button
            type="button"
            className="btn btn-amount"
            onClick={handleAddAmount}
            title="금액 입력 섹션 추가"
          >
            <Banknote size={14} />금액
          </button>
          <button
            type="button"
            className="btn btn-estimate"
            onClick={handleAddEstimate}
            title="견적업체 섹션 추가"
          >
            <Building2 size={14} />견적업체
          </button>
          {showDropdownButton && (
            <button
              type="button"
              className="btn btn-dropdown"
              onClick={handleAddDropdown}
              title="드롭다운 선택 섹션 추가"
            >
              <ChevronDownIcon size={14} />드롭다운
            </button>
          )}

          <div className="divider" />

          {/* 엑셀 드롭다운 */}
          <div className="excel-dropdown" ref={excelMenuRef}>
            <button
              type="button"
              className="excel-toggle"
              onClick={() => setShowExcelMenu(!showExcelMenu)}
            >
              <FileSpreadsheet size={14} />
              엑셀
              <ChevronDownIcon size={12} />
            </button>
            {showExcelMenu && (
              <div className="excel-menu">
                <button
                  type="button"
                  className="excel-menu-item"
                  disabled={!selectedTemplateId || downloading}
                  onClick={handleDownloadExampleXlsx}
                >
                  <Download size={16} color="#0369a1" />
                  <div>
                    {downloading
                      ? "생성 중..."
                      : "예시 엑셀 다운로드"}
                    <div className="excel-menu-desc">
                      {selectedTemplateId
                        ? "선택한 템플릿 기반 양식"
                        : "먼저 템플릿을 선택하세요"}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className="excel-menu-item"
                  onClick={() => {
                    setShowExcelMenu(false);
                    onExcelUpload();
                  }}
                >
                  <Upload size={16} color="#059669" />
                  <div>
                    엑셀 파일 업로드
                    <div className="excel-menu-desc">
                      .xlsx 파일로 섹션 가져오기
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* 섹션 리스트 */}
      {sections.length === 0 ? (
        readOnly ? (
          <div className="empty-state" style={{ padding: 32 }}>
            <p className="empty-desc" style={{ margin: 0 }}>내용이 없습니다.</p>
          </div>
        ) : (
        <div className="empty-state">
          <FileSpreadsheet size={48} className="empty-icon" />
          <p className="empty-title">안건 내용을 작성하세요</p>
          <p className="empty-desc">
            위 툴바에서 템플릿을 선택하거나, 문단/표를 추가하세요.
          </p>
          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (dbTemplates.length > 0 && dbTemplates[0]) {
                  setSelectedTemplateId(dbTemplates[0].id);
                  handleApplyDbTemplate(dbTemplates[0].id);
                }
              }}
            >
              기본 템플릿 적용
            </button>
            <button
              type="button"
              className="btn btn-text"
              onClick={handleAddParagraph}
            >
              <Type size={14} />
              문단 추가
            </button>
            <button
              type="button"
              className="btn btn-table"
              onClick={handleAddTable}
            >
              <Table2 size={14} />표 추가
            </button>
          </div>
        </div>
        )
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={sections.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            {sections.map((section, index) => (
              <SectionCard
                key={section.id}
                section={section}
                index={index}
                totalCount={sections.length}
                onChange={handleSectionChange}
                onDelete={handleDelete}
                onDuplicate={handleDuplicate}
                onMoveUp={handleMoveUp}
                onMoveDown={handleMoveDown}
                allSections={sections}
                isTemplateEditor={showDropdownButton}
                readOnly={readOnly}
              />
            ))}
          </SortableContext>
        </DndContext>
      )}

      {/* 하단 추가 버튼 */}
      {sections.length > 0 && !readOnly && (
        <div className="add-section-bottom">
          <button
            type="button"
            className="btn btn-text"
            onClick={handleAddParagraph}
          >
            <Plus size={14} />
            문단 추가
          </button>
          <button
            type="button"
            className="btn btn-table"
            onClick={handleAddTable}
          >
            <Plus size={14} />표 추가
          </button>
          <button
            type="button"
            className="btn btn-date"
            onClick={handleAddDate}
          >
            <Plus size={14} />날짜 추가
          </button>
          <button
            type="button"
            className="btn btn-amount"
            onClick={handleAddAmount}
          >
            <Plus size={14} />금액 추가
          </button>
          <button
            type="button"
            className="btn btn-estimate"
            onClick={handleAddEstimate}
          >
            <Plus size={14} />견적업체 추가
          </button>
          {showDropdownButton && (
            <button
              type="button"
              className="btn btn-dropdown"
              onClick={handleAddDropdown}
            >
              <Plus size={14} />드롭다운 추가
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Fallback 하드코딩 템플릿
const FALLBACK_TEMPLATES = {
  basic: [
    { title: "사업명", content: "", isRequired: true },
    { title: "사업내용", content: "", isRequired: true },
    { title: "사업기간", content: "" },
  ],
  purchase: [
    { title: "사업명", content: "", isRequired: true },
    { title: "사업내용", content: "", isRequired: true },
    { title: "업체선정방법", content: "" },
    { title: "견적금액", content: "" },
    { title: "계정과목", content: "" },
  ],
  contract: [
    { title: "사업명", content: "", isRequired: true },
    { title: "계약 내용", content: "", isRequired: true },
    { title: "계약 기간", content: "" },
    { title: "계약 금액", content: "" },
    { title: "계약 업체", content: "" },
    { title: "계정과목", content: "" },
  ],
  personnel: [
    { title: "대상자", content: "", isRequired: true },
    { title: "인사 내용", content: "", isRequired: true },
    { title: "발령 일자", content: "" },
    { title: "비고", content: "" },
  ],
};

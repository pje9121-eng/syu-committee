"use client";

import { X, FileText, Calendar, User, Paperclip, Edit, Send } from "lucide-react";
import AgendaContentRenderer from "@/components/agenda/agenda-content-renderer";
import type { AgendaDisplayBlock } from "@/lib/agenda-content-display";
import { normalizeTableRows } from "@/lib/agenda-content-display";

interface TableCell {
  text: string;
  isHeader?: boolean;
  align?: "left" | "center" | "right";
  bold?: boolean;
  colSpan?: number;
  rowSpan?: number;
  merged?: boolean;
  formula?: string;
  scheduleKind?: "day" | "range";
  dateStart?: string;
  dateEnd?: string;
  timeStart?: string;
  timeEnd?: string;
}

interface TableBlock {
  type: "table";
  caption?: string;
  columns: number;
  rows: TableCell[][];
}

interface ParagraphBlock {
  type: "paragraph";
  text: string;
}

type ContentBlock = ParagraphBlock | TableBlock;

interface Meeting {
  id: number;
  title: string;
  scheduledAt: string;
  location?: string;
  committeeName?: string;
}

interface AttachedFile {
  name: string;
  size: number;
  type: string;
}

interface AgendaPreviewProps {
  title: string;
  /** @deprecated displayBlocks 우선 */
  contentBlocks?: ContentBlock[];
  displayBlocks?: AgendaDisplayBlock[];
  meeting?: Meeting | null;
  author?: { name?: string; email?: string; department?: string };
  attachedFiles?: AttachedFile[];
  onClose: () => void;
  onEdit: () => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
}

function blocksFromLegacyContentBlocks(contentBlocks: ContentBlock[]): AgendaDisplayBlock[] {
  return contentBlocks.map((b) =>
    b.type === "table"
      ? {
          type: "table" as const,
          caption: b.caption,
          columns: b.columns,
          rows: normalizeTableRows(b.rows),
        }
      : { type: "paragraph" as const, text: b.text }
  );
}

export default function AgendaPreview({
  title,
  contentBlocks = [],
  displayBlocks,
  meeting,
  author,
  attachedFiles = [],
  onClose,
  onEdit,
  onSubmit,
  isSubmitting = false,
}: AgendaPreviewProps) {
  const resolvedDisplayBlocks = displayBlocks ?? blocksFromLegacyContentBlocks(contentBlocks);
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: 20,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: "white",
          borderRadius: 16,
          width: "100%",
          maxWidth: 900,
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
        }}
      >
        {/* 헤더 */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 24px",
            borderBottom: "1px solid #e5e7eb",
            background: "#f9fafb",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <FileText size={20} color="#3b82f6" />
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0, color: "#111827" }}>
              안건 미리보기
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 8,
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            title="닫기"
          >
            <X size={20} color="#6b7280" />
          </button>
        </div>

        {/* 본문 */}
        <div style={{ flex: 1, overflow: "auto", padding: "24px 32px" }}>
          {/* 회의 정보 */}
          {meeting && (
            <div
              style={{
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: 8,
                padding: 16,
                marginBottom: 24,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Calendar size={16} color="#2563eb" />
                <span style={{ fontSize: 14, fontWeight: 600, color: "#1e40af" }}>
                  회의 정보
                </span>
              </div>
              <p style={{ fontSize: 15, fontWeight: 600, color: "#1e3a8a", margin: "0 0 4px 0" }}>
                {meeting.title}
              </p>
              <p style={{ fontSize: 13, color: "#3b82f6", margin: 0 }}>
                {formatDate(meeting.scheduledAt)}
                {meeting.location && ` · ${meeting.location}`}
              </p>
            </div>
          )}

          {/* 안건 제목 */}
          <div style={{ marginBottom: 24 }}>
            <h1
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#111827",
                margin: 0,
                paddingBottom: 16,
                borderBottom: "2px solid #3b82f6",
              }}
            >
              {title || (
                <span style={{ color: "#9ca3af" }}>(제목이 입력되지 않았습니다)</span>
              )}
            </h1>
            {title && (
              <p style={{ margin: "6px 0 0", fontSize: 13, color: "#6b7280" }}>
                다음과 같이 {title}{(() => {
                  const last = title.charCodeAt(title.length - 1);
                  return (last - 0xAC00) >= 0 && (last - 0xAC00) % 28 !== 0 ? "을" : "를";
                })()} 제안함
              </p>
            )}
          </div>

          {/* 작성자 정보 */}
          {author && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 24,
                padding: 12,
                background: "#f9fafb",
                borderRadius: 8,
              }}
            >
              <User size={16} color="#6b7280" />
              <span style={{ fontSize: 13, color: "#374151" }}>
                작성자: {author.name || author.email}
                {author.department && ` (${author.department})`}
              </span>
            </div>
          )}

          {/* 본문 내용 */}
          <div style={{ marginBottom: 24 }}>
            <h3
              style={{
                fontSize: 20,
                fontWeight: 600,
                color: "#111827",
                margin: "0 0 24px 0",
                paddingBottom: 16,
                borderBottom: "2px solid #e5e7eb",
              }}
            >
              안건 내용
            </h3>
            {resolvedDisplayBlocks.length === 0 ? (
              <p style={{ color: "#9ca3af", fontStyle: "italic", fontSize: 14 }}>
                (내용이 입력되지 않았습니다)
              </p>
            ) : (
              <AgendaContentRenderer blocks={resolvedDisplayBlocks} variant="modal" />
            )}
          </div>

          {/* 첨부파일 */}
          {attachedFiles.length > 0 && (
            <div
              style={{
                marginTop: 24,
                padding: 16,
                background: "#f9fafb",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <Paperclip size={16} color="#6b7280" />
                <span style={{ fontSize: 14, fontWeight: 600, color: "#374151" }}>
                  첨부파일 ({attachedFiles.length}개)
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {attachedFiles.map((file, index) => (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 12px",
                      background: "white",
                      borderRadius: 6,
                      border: "1px solid #e5e7eb",
                    }}
                  >
                    <FileText size={14} color="#6b7280" />
                    <span style={{ fontSize: 13, color: "#374151", flex: 1 }}>
                      {file.name}
                    </span>
                    <span style={{ fontSize: 12, color: "#9ca3af" }}>
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 푸터 버튼 */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 24px",
            borderTop: "1px solid #e5e7eb",
            background: "#f9fafb",
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "10px 20px",
              background: "white",
              border: "1px solid #d1d5db",
              borderRadius: 8,
              fontSize: 14,
              color: "#374151",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            닫기
          </button>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={onEdit}
              style={{
                padding: "10px 20px",
                background: "white",
                border: "1px solid #3b82f6",
                borderRadius: 8,
                fontSize: 14,
                color: "#3b82f6",
                cursor: "pointer",
                fontWeight: 500,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Edit size={16} />
              계속 수정하기
            </button>
            <button
              onClick={onSubmit}
              disabled={isSubmitting}
              style={{
                padding: "10px 24px",
                background: isSubmitting ? "#9ca3af" : "#3b82f6",
                border: "none",
                borderRadius: 8,
                fontSize: 14,
                color: "white",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Send size={16} />
              {isSubmitting ? "제출 중..." : "제출하기"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

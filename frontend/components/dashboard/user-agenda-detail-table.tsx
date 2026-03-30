"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Edit3, X, Eye, FilePenLine } from "lucide-react";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import { getDisplayBlocksFromContentJson } from "@/lib/agenda-content-display";
import AgendaContentRenderer from "@/components/agenda/agenda-content-renderer";

export interface DashboardAgendaItem {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  createdAt: string;
  updatedAt?: string;
  type?: string;
  amendmentOfId?: number | null;
  amendmentSequence?: number;
  createdBy?: { id: number; name?: string };
  meeting?: { id: number; title: string };
}

export const AGENDA_STATUS_LABELS: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  draft: {
    label: "임시저장",
    color: "var(--su-text-muted)",
    bg: "var(--su-bg-soft)",
  },
  submitted: {
    label: "제출됨",
    color: "var(--su-text-secondary)",
    bg: "var(--su-bg-light)",
  },
  approved: {
    label: "승인됨",
    color: "var(--su-text-secondary)",
    bg: "var(--su-bg-soft)",
  },
  rejected: {
    label: "반려됨",
    color: "var(--su-danger)",
    bg: "var(--su-bg-light)",
  },
  changes_requested: {
    label: "수정요청",
    color: "var(--su-danger)",
    bg: "var(--su-bg-light)",
  },
};

function formatShortDate(dateStr: string) {
  const date = new Date(dateStr);
  return date.toLocaleDateString("ko-KR", {
    month: "short",
    day: "numeric",
  });
}

function getPrimaryAgendaHref(agenda: DashboardAgendaItem): string {
  if (agenda.amendmentOfId) {
    return agenda.status === "draft"
      ? `/agenda/amend/${agenda.id}`
      : `/agenda/${agenda.id}`;
  }
  if (
    agenda.status === "draft" ||
    agenda.status === "changes_requested" ||
    agenda.status === "rejected"
  ) {
    return `/agenda/${agenda.id}/edit`;
  }
  return `/agenda/${agenda.id}`;
}

function isAgendaEditableRow(agenda: DashboardAgendaItem): boolean {
  if (agenda.amendmentOfId) {
    return agenda.status === "draft";
  }
  return (
    agenda.status === "draft" ||
    agenda.status === "changes_requested" ||
    agenda.status === "rejected"
  );
}

function canDeleteAgendaRow(
  agenda: DashboardAgendaItem,
  user: { id: number; role: string } | null | undefined,
): boolean {
  if (!user) return false;
  if (agenda.status === "approved") return false;
  if (user.role === "ADMIN") {
    return true;
  }
  if (!agenda.createdBy?.id || user.id !== agenda.createdBy.id) return false;
  return (
    agenda.status === "draft" ||
    agenda.status === "changes_requested" ||
    agenda.status === "rejected"
  );
}

export function UserAgendaDetailTable({
  agendas,
  user,
  amendmentDraftByOriginal,
  onStartAmendment,
  onDeleteAgenda,
}: {
  agendas: DashboardAgendaItem[];
  user: { id: number; role: string } | null | undefined;
  amendmentDraftByOriginal: Record<number, number | null>;
  onStartAmendment: (originalId: number) => void;
  /** 삭제 완료 시 true, 취소·실패 시 false */
  onDeleteAgenda?: (id: number) => boolean | Promise<boolean>;
}) {
  const [previewAgenda, setPreviewAgenda] = useState<DashboardAgendaItem | null>(
    null,
  );
  const [previewDetail, setPreviewDetail] = useState<{
    contentJson?: { blocks?: unknown[]; sections?: unknown };
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const closePreview = useCallback(() => {
    setPreviewAgenda(null);
    setPreviewDetail(null);
    setPreviewLoading(false);
  }, []);

  useEffect(() => {
    if (!previewAgenda) return;
    setPreviewLoading(true);
    setPreviewDetail(null);
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") || localStorage.getItem("token")
        : null;
    void fetch(`/api/agenda-items/${previewAgenda.id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { contentJson?: unknown } | null) => {
        setPreviewDetail(
          data && typeof data === "object" && data.contentJson != null
            ? { contentJson: data.contentJson }
            : null,
        );
      })
      .catch(() => setPreviewDetail(null))
      .finally(() => setPreviewLoading(false));
  }, [previewAgenda]);

  useEffect(() => {
    if (!previewAgenda) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewAgenda, closePreview]);

  const agendaTableHead = (
    <thead>
      <tr style={{ borderBottom: "1px solid var(--su-border-default)" }}>
        <th
          style={{
            textAlign: "left",
            padding: "8px 14px",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--su-text-muted)",
          }}
        >
          안건 제목
        </th>
        <th
          style={{
            textAlign: "left",
            padding: "8px 14px",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--su-text-muted)",
          }}
        >
          회의
        </th>
        <th
          style={{
            textAlign: "center",
            padding: "8px 14px",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--su-text-muted)",
          }}
        >
          상태
        </th>
        <th
          style={{
            textAlign: "center",
            padding: "8px 14px",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--su-text-muted)",
          }}
        >
          작성일
        </th>
      </tr>
    </thead>
  );

  const previewBlocks = previewDetail?.contentJson
    ? getDisplayBlocksFromContentJson(
        previewDetail.contentJson as Parameters<
          typeof getDisplayBlocksFromContentJson
        >[0],
      )
    : [];

  return (
    <div style={{ overflowX: "auto" }}>
      {previewAgenda ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="agenda-preview-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: "rgba(15, 23, 42, 0.45)",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 720,
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              background: "var(--su-bg-white)",
              borderRadius: "var(--su-radius-md, 12px)",
              boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
              overflow: "hidden",
              border: "1px solid var(--su-border-light)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                padding: "14px 16px",
                borderBottom: "1px solid var(--su-border-light)",
                flexShrink: 0,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p
                  id="agenda-preview-title"
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 700,
                    color: "var(--su-text-primary)",
                    lineHeight: 1.35,
                  }}
                >
                  {formatAgendaTitleLine(
                    previewAgenda.title,
                    previewAgenda.handlingDepartments,
                  )}
                </p>
                <p
                  style={{
                    margin: "6px 0 0",
                    fontSize: 12,
                    color: "var(--su-text-muted)",
                  }}
                >
                  {previewAgenda.meeting?.title || "회의 미지정"} ·{" "}
                  {AGENDA_STATUS_LABELS[previewAgenda.status]?.label ||
                    previewAgenda.status}
                </p>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                {isAgendaEditableRow(previewAgenda) ? (
                  <Link
                    href={getPrimaryAgendaHref(previewAgenda)}
                    onClick={closePreview}
                    title="수정"
                    aria-label="안건 수정"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "var(--su-primary)",
                      color: "#fff",
                      textDecoration: "none",
                    }}
                  >
                    <Edit3 size={18} strokeWidth={2} />
                  </Link>
                ) : (
                  <Link
                    href={getPrimaryAgendaHref(previewAgenda)}
                    onClick={closePreview}
                    title="상세 보기"
                    aria-label="안건 상세"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "var(--su-bg-soft)",
                      color: "var(--su-text-secondary)",
                      textDecoration: "none",
                      border: "1px solid var(--su-border-light)",
                    }}
                  >
                    <Eye size={18} strokeWidth={2} />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="닫기"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    border: "1px solid var(--su-border-light)",
                    background: "var(--su-bg-white)",
                    color: "var(--su-text-muted)",
                    cursor: "pointer",
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "16px 18px",
                minHeight: 120,
              }}
            >
              {previewLoading ? (
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "var(--su-text-muted)",
                  }}
                >
                  본문을 불러오는 중…
                </p>
              ) : previewBlocks.length === 0 ? (
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "var(--su-text-muted)",
                  }}
                >
                  표시할 본문이 없습니다.
                </p>
              ) : (
                <AgendaContentRenderer blocks={previewBlocks} variant="modal" />
              )}
            </div>

            <div
              style={{
                flexShrink: 0,
                padding: "12px 16px",
                borderTop: "1px solid var(--su-border-light)",
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
                justifyContent: "flex-end",
                background: "var(--su-bg-light)",
              }}
            >
              {previewAgenda.amendmentOfId && previewAgenda.amendmentOfId > 0 ? (
                <Link
                  href={`/agenda/${previewAgenda.amendmentOfId}`}
                  onClick={closePreview}
                  style={{
                    fontSize: 12,
                    color: "var(--su-text-muted)",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  원안건 보기
                </Link>
              ) : null}
              {previewAgenda.status === "approved" &&
              !previewAgenda.amendmentOfId &&
              previewAgenda.type !== "file" &&
              user &&
              (user.id === previewAgenda.createdBy?.id ||
                user.role === "ADMIN") ? (
                <button
                  type="button"
                  onClick={() => {
                    onStartAmendment(previewAgenda.id);
                    closePreview();
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    padding: "8px 12px",
                    borderRadius: "var(--su-radius-sm)",
                    border: "1px solid var(--su-border-default)",
                    background: "var(--su-bg-white)",
                    color: "var(--su-primary)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <FilePenLine size={15} />
                  {amendmentDraftByOriginal[previewAgenda.id]
                    ? "수정결의 계속작성"
                    : "수정결의"}
                </button>
              ) : null}
              {onDeleteAgenda && canDeleteAgendaRow(previewAgenda, user) ? (
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      const ok = await onDeleteAgenda(previewAgenda.id);
                      if (ok) closePreview();
                    })();
                  }}
                  style={{
                    fontSize: 12,
                    padding: "8px 12px",
                    borderRadius: "var(--su-radius-sm)",
                    border: "1px solid var(--su-border-light)",
                    background: "var(--su-bg-white)",
                    color: "var(--su-danger)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  삭제
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        {agendaTableHead}
        <tbody>
          {agendas.map((agenda) => (
            <tr
              key={agenda.id}
              style={{ borderBottom: "1px solid var(--su-border-light)" }}
            >
              <td style={{ padding: "10px 14px" }}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 6,
                  }}
                >
                  {agenda.amendmentOfId ? (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        padding: "2px 7px",
                        borderRadius: 6,
                        background: "var(--su-bg-soft)",
                        color: "var(--su-text-secondary)",
                        border: "1px solid var(--su-border-light)",
                      }}
                    >
                      수정결의
                      {agenda.amendmentSequence != null
                        ? ` #${agenda.amendmentSequence}`
                        : ""}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    title="클릭하여 미리보기"
                    onClick={() => setPreviewAgenda(agenda)}
                    style={{
                      fontSize: 13,
                      color: "var(--su-text-primary)",
                      fontWeight: 500,
                      lineHeight: 1.4,
                      textAlign: "left",
                      background: "none",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      font: "inherit",
                    }}
                  >
                    {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                  </button>
                </div>
              </td>
              <td style={{ padding: "10px 14px" }}>
                <span style={{ fontSize: 12, color: "var(--su-text-muted)" }}>
                  {agenda.meeting?.title || "-"}
                </span>
              </td>
              <td style={{ padding: "10px 14px", textAlign: "center" }}>
                <span
                  style={{
                    display: "inline-block",
                    padding: "3px 10px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 600,
                    background:
                      AGENDA_STATUS_LABELS[agenda.status]?.bg ||
                      "var(--su-bg-soft)",
                    color:
                      AGENDA_STATUS_LABELS[agenda.status]?.color ||
                      "var(--su-text-muted)",
                    border: "1px solid var(--su-border-light)",
                  }}
                >
                  {AGENDA_STATUS_LABELS[agenda.status]?.label || agenda.status}
                </span>
              </td>
              <td
                style={{
                  padding: "10px 14px",
                  textAlign: "center",
                  fontSize: 12,
                  color: "var(--su-text-muted)",
                }}
              >
                {formatShortDate(agenda.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

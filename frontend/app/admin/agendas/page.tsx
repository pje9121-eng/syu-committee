"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import { AdminAgendaReviewPanel } from "@/components/agenda/admin-agenda-review-panel";

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  createdBy?: { id: number; name: string; email: string };
  /** 수정결의안이면 원안건 작성자, 그 외에는 createdBy와 동일 */
  displayAuthor?: { id: number; name: string; email: string } | null;
  meeting?: { id: number; title: string };
  submittingDepartment?: { id: number; name: string };
  submittedAt?: string;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

/** 관리자 검토 화면: 임시저장 제외 (작성자는 대시보드/내 안건에서만 조회) */
const ADMIN_REVIEW_STATUSES = new Set([
  "submitted",
  "approved",
  "rejected",
  "changes_requested",
]);

const STATUS_LABELS: Record<string, string> = {
  draft: "임시저장",
  submitted: "제출됨",
  approved: "승인됨",
  rejected: "반려됨",
  changes_requested: "수정요청",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "#999",
  submitted: "#FF9800",
  approved: "#4CAF50",
  rejected: "#F44336",
  changes_requested: "#2196F3",
};

export default function AdminAgendasPage() {
  const router = useRouter();
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  useEffect(() => {
    fetchAgendas();
  }, []);

  const fetchAgendas = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const response = await fetch("/api/agenda-items?limit=500&page=1", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error("안건 목록 조회 실패");

      const data = await response.json();
      setAgendas(data.data ?? []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    const date = new Date(dateStr);
    return date.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const reviewableAgendas = useMemo(
    () => agendas.filter((a) => ADMIN_REVIEW_STATUSES.has(a.status)),
    [agendas],
  );

  const filteredAgendas = useMemo(
    () =>
      reviewableAgendas.filter((agenda) =>
        selectedStatus === "all" ? true : agenda.status === selectedStatus,
      ),
    [reviewableAgendas, selectedStatus],
  );

  useEffect(() => {
    if (loading) return;
    const hash =
      typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    if (!hash.startsWith("agenda-")) return;
    const id = Number(hash.slice("agenda-".length));
    if (!Number.isFinite(id)) return;
    const t = window.setTimeout(() => {
      document
        .getElementById(`agenda-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [loading, reviewableAgendas.length, selectedStatus]);

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 32 }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: "var(--su-text)",
            margin: 0,
            marginBottom: 8,
          }}
        >
          안건 관리
        </h1>
        <p style={{ fontSize: 14, color: "var(--su-text-muted)", margin: 0 }}>
          제출·승인·반려·수정요청 안건만 표시합니다. 임시저장은 안건 작성자 본인 대시보드에서만
          확인할 수 있습니다.
        </p>
      </div>

      {error && (
        <div
          style={{
            padding: 16,
            background: "#FEE",
            border: "1px solid #FCC",
            borderRadius: 8,
            marginBottom: 24,
          }}
        >
          <p style={{ color: "#C33", margin: 0 }}>{error}</p>
        </div>
      )}

      {/* Filter */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        {["all", "submitted", "approved", "rejected", "changes_requested"].map(
          (status) => (
            <button
              key={status}
              onClick={() => setSelectedStatus(status)}
              style={{
                padding: "8px 16px",
                background:
                  selectedStatus === status
                    ? "var(--su-primary)"
                    : "var(--su-card-bg)",
                border: "1px solid var(--su-border)",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                color:
                  selectedStatus === status ? "white" : "var(--su-text)",
                cursor: "pointer",
              }}
            >
              {status === "all" ? "전체" : STATUS_LABELS[status]}
            </button>
          )
        )}
      </div>

      {/* Agenda List */}
      {filteredAgendas.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: 64,
            background: "var(--su-card-bg)",
            borderRadius: 12,
            border: "1px solid var(--su-border)",
          }}
        >
          <p
            style={{
              fontSize: 16,
              color: "var(--su-text-muted)",
              margin: 0,
            }}
          >
            {reviewableAgendas.length === 0
              ? "검토 대상 안건이 없습니다. (임시저장은 작성자 대시보드에서 확인)"
              : selectedStatus === "all"
                ? "해당 조건의 안건이 없습니다."
                : `${STATUS_LABELS[selectedStatus]} 상태의 안건이 없습니다.`}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {filteredAgendas.map((agenda) => (
            <div
              key={agenda.id}
              id={`agenda-${agenda.id}`}
              style={{
                background: "var(--su-card-bg)",
                border: "1px solid var(--su-border)",
                borderRadius: 12,
                padding: 24,
                scrollMarginTop: 88,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: 16,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                    <h3 style={{ margin: 0 }}>
                      <Link
                        href={`/agenda/${agenda.id}`}
                        style={{
                          fontSize: 18,
                          fontWeight: 600,
                          color: "var(--su-primary)",
                          textDecoration: "none",
                        }}
                      >
                        {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                      </Link>
                    </h3>
                    <div
                      style={{
                        padding: "4px 12px",
                        background: STATUS_COLORS[agenda.status] + "20",
                        color: STATUS_COLORS[agenda.status],
                        borderRadius: 16,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {STATUS_LABELS[agenda.status]}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: 12,
                      fontSize: 13,
                      color: "var(--su-text-muted)",
                    }}
                  >
                    <div>
                      <strong>안건 작성자:</strong>{" "}
                      {agenda.displayAuthor?.name ??
                        agenda.createdBy?.name ??
                        "-"}
                    </div>
                    <div>
                      <strong>회의:</strong> {agenda.meeting?.title || "-"}
                    </div>
                    <div>
                      <strong>부서:</strong>{" "}
                      {agenda.submittingDepartment?.name || "-"}
                    </div>
                    <div>
                      <strong>제출일:</strong> {formatDate(agenda.submittedAt)}
                    </div>
                  </div>
                  {agenda.rejectionReason && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 12,
                        background: "#FEE",
                        border: "1px solid #FCC",
                        borderRadius: 6,
                      }}
                    >
                      <strong style={{ fontSize: 13, color: "#C33" }}>
                        반려/수정요청 사유:
                      </strong>
                      <p style={{ fontSize: 13, color: "#C33", margin: "4px 0 0 0" }}>
                        {agenda.rejectionReason}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Review Section — 상세(/agenda/[id])에서도 동일 패널 사용 */}
              {agenda.status === "submitted" &&
                (reviewingId === agenda.id ? (
                  <AdminAgendaReviewPanel
                    agendaId={agenda.id}
                    variant="inline"
                    onCancel={() => setReviewingId(null)}
                    onCompleted={() => {
                      setReviewingId(null);
                      void fetchAgendas();
                    }}
                  />
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      justifyContent: "flex-end",
                    }}
                  >
                    <Link
                      href={`/agenda/${agenda.id}`}
                      style={{
                        padding: "8px 16px",
                        background: "var(--su-card-bg)",
                        border: "1px solid var(--su-border)",
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--su-text)",
                        textDecoration: "none",
                        display: "inline-block",
                      }}
                    >
                      미리보기·검토(상세)
                    </Link>
                    <button
                      type="button"
                      onClick={() => setReviewingId(agenda.id)}
                      style={{
                        padding: "8px 16px",
                        background: "var(--su-primary)",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        color: "white",
                        cursor: "pointer",
                      }}
                    >
                      여기서 검토
                    </button>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

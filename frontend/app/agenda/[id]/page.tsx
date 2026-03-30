"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import AgendaContentRenderer from "@/components/agenda/agenda-content-renderer";
import { AdminAgendaReviewPanel } from "@/components/agenda/admin-agenda-review-panel";
import { getDisplayBlocksFromContentJson } from "@/lib/agenda-content-display";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";

interface AgendaContent {
  blocks: Array<{
    type: string;
    content?: string;
    rows?: Array<{ cells: string[] }>;
    headers?: string[];
  }>;
}

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  contentJson: AgendaContent;
  status: string;
  orderNum: number;
  createdBy?: {
    id: number;
    name: string;
    email: string;
  };
  meeting?: {
    id: number;
    title: string;
    committeeId: number;
    committeeName?: string;
  };
  voteApproved?: number;
  voteRejected?: number;
  voteAbstained?: number;
  voteNote?: string;
  votedAt?: string;
  createdAt: string;
  updatedAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "임시저장",
  submitted: "제출됨",
  approved: "승인됨",
  rejected: "반려됨",
  changes_requested: "수정요청",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "#9E9E9E",
  submitted: "#2196F3",
  approved: "#4CAF50",
  rejected: "#F44336",
  changes_requested: "#FF9800",
};

function readAuthToken(): string | null {
  return localStorage.getItem("accessToken") || localStorage.getItem("token");
}

function normEmail(e: string | null | undefined): string {
  if (e == null || typeof e !== "string") return "";
  return e.trim().toLowerCase();
}

export default function AgendaDetailPage() {
  const router = useRouter();
  const params = useParams();
  const agendaId = params?.id;

  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    if (agendaId) {
      fetchAgendaDetail();
    }
  }, [agendaId]);

  const fetchAgendaDetail = async () => {
    try {
      const token = readAuthToken();
      const userDataStr = localStorage.getItem("user");

      if (userDataStr) {
        setUser(JSON.parse(userDataStr));
      }

      const response = await fetch(
        `/api/agenda-items/${agendaId}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      if (!response.ok) {
        throw new Error("안건을 불러올 수 없습니다.");
      }

      const data = await response.json();
      setAgenda(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("정말 이 안건을 삭제하시겠습니까?")) return;

    try {
      const token = readAuthToken();
      const response = await fetch(
        `/api/agenda-items/${agendaId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("안건 삭제에 실패했습니다.");
      }

      alert("안건이 삭제되었습니다.");
      router.replace("/dashboard");
    } catch (err: any) {
      alert(err.message);
    }
  };

  const downloadPdf = async () => {
    try {
      const token = readAuthToken();
      const response = await fetch(
        `/api/agenda-items/${agendaId}/pdf`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/pdf",
          },
        }
      );

      const ct = (response.headers.get("content-type") || "").toLowerCase();
      const buf = await response.arrayBuffer();

      if (!response.ok) {
        let msg = "PDF 다운로드에 실패했습니다.";
        try {
          const t = new TextDecoder().decode(buf);
          const j = JSON.parse(t) as { message?: string };
          if (j?.message) msg = j.message;
        } catch {
          /* ignore */
        }
        throw new Error(msg);
      }

      if (!ct.includes("pdf") && buf.byteLength > 0) {
        try {
          const t = new TextDecoder().decode(buf.slice(0, 500));
          if (t.trim().startsWith("{")) {
            const j = JSON.parse(new TextDecoder().decode(buf)) as {
              message?: string;
            };
            throw new Error(j?.message || "PDF 대신 오류 응답을 받았습니다.");
          }
        } catch (e) {
          if (e instanceof Error && e.message.includes("PDF")) throw e;
        }
      }

      const blob = new Blob([buf], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safe = (agenda?.title || "안건").replace(/[/\\?%*:|"<>]/g, "_");
      a.download = `${safe}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const displayBlocks = useMemo(
    () => getDisplayBlocksFromContentJson(agenda?.contentJson ?? null),
    [agenda?.contentJson],
  );

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  if (error || !agenda) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#C33" }}>{error || "안건을 찾을 수 없습니다."}</p>
        <Link
          href="/dashboard"
          style={{
            marginTop: 16,
            display: "inline-block",
            color: "var(--su-primary)",
            textDecoration: "none",
          }}
        >
          ← 대시보드로
        </Link>
      </div>
    );
  }

  const userEmailNorm = normEmail(user?.email);
  const authorEmailNorm = normEmail(agenda.createdBy?.email);
  const canEdit =
    user &&
    (user.role === "ADMIN" ||
      user.id === agenda.createdBy?.id ||
      (userEmailNorm.length > 0 && userEmailNorm === authorEmailNorm));

  return (
    <div style={{ minHeight: "100vh", background: "var(--su-bg)" }}>
      {/* Header */}
      <div
        style={{
          background: "var(--su-card-bg)",
          borderBottom: "1px solid var(--su-border)",
          padding: "24px 32px",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <button
            type="button"
            onClick={() => router.replace("/dashboard")}
            style={{
              fontSize: 14,
              color: "var(--su-primary)",
              textDecoration: "none",
              marginBottom: 12,
              display: "inline-block",
              background: "none",
              border: "none",
              padding: 0,
              cursor: "pointer",
              font: "inherit",
            }}
          >
            ← 대시보드
          </button>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <h1
                  style={{
                    fontSize: 28,
                    fontWeight: 700,
                    color: "var(--su-text)",
                    margin: 0,
                  }}
                >
                  {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                </h1>
                <div
                  style={{
                    padding: "4px 12px",
                    background: STATUS_COLORS[agenda.status] + "20",
                    color: STATUS_COLORS[agenda.status],
                    borderRadius: 12,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {STATUS_LABELS[agenda.status]}
                </div>
              </div>
              <div style={{ display: "flex", gap: 16, fontSize: 14, color: "var(--su-text-muted)" }}>
                {agenda.createdBy && (
                  <span>작성자: {agenda.createdBy.name}</span>
                )}
                {agenda.meeting?.committeeName && (
                  <span>위원회: {agenda.meeting.committeeName}</span>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={downloadPdf}
                style={{
                  padding: "10px 20px",
                  background: "#FF9800",
                  color: "white",
                  border: "none",
                  borderRadius: 6,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                📄 PDF 다운로드
              </button>
              {canEdit && agenda.status === "draft" && (
                <>
                  <Link
                    href={`/agenda/${agendaId}/edit`}
                    style={{
                      padding: "10px 20px",
                      background: "var(--su-primary)",
                      color: "white",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 14,
                      fontWeight: 600,
                      textDecoration: "none",
                      display: "inline-block",
                    }}
                  >
                    수정
                  </Link>
                  <button
                    onClick={handleDelete}
                    style={{
                      padding: "10px 20px",
                      background: "#F44336",
                      color: "white",
                      border: "none",
                      borderRadius: 6,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    삭제
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1200, margin: "32px auto", padding: "0 32px" }}>
        {/* Vote Results */}
        {agenda.votedAt && (
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 24,
              marginBottom: 24,
            }}
          >
            <h3
              style={{
                fontSize: 18,
                fontWeight: 600,
                color: "var(--su-text)",
                margin: 0,
                marginBottom: 16,
              }}
            >
              투표 결과
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              <div>
                <p style={{ fontSize: 12, color: "var(--su-text-muted)", margin: 0 }}>찬성</p>
                <p style={{ fontSize: 24, fontWeight: 700, color: "#4CAF50", margin: 0 }}>
                  {agenda.voteApproved || 0}
                </p>
              </div>
              <div>
                <p style={{ fontSize: 12, color: "var(--su-text-muted)", margin: 0 }}>반대</p>
                <p style={{ fontSize: 24, fontWeight: 700, color: "#F44336", margin: 0 }}>
                  {agenda.voteRejected || 0}
                </p>
              </div>
              <div>
                <p style={{ fontSize: 12, color: "var(--su-text-muted)", margin: 0 }}>기권</p>
                <p style={{ fontSize: 24, fontWeight: 700, color: "#9E9E9E", margin: 0 }}>
                  {agenda.voteAbstained || 0}
                </p>
              </div>
            </div>
            {agenda.voteNote && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--su-border)" }}>
                <p style={{ fontSize: 12, color: "var(--su-text-muted)", margin: 0, marginBottom: 4 }}>
                  투표 메모
                </p>
                <p style={{ fontSize: 14, color: "var(--su-text)", margin: 0 }}>{agenda.voteNote}</p>
              </div>
            )}
          </div>
        )}

        {/* Main Content */}
        <div
          style={{
            background: "var(--su-card-bg)",
            border: "1px solid var(--su-border)",
            borderRadius: 12,
            padding: 32,
          }}
        >
          <h2
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: "var(--su-text)",
              margin: 0,
              marginBottom: 24,
              paddingBottom: 16,
              borderBottom: "2px solid var(--su-border)",
            }}
          >
            안건 내용
          </h2>
          {displayBlocks.length === 0 ? (
            <p
              style={{
                color: "var(--su-text-muted)",
                fontSize: 15,
                margin: 0,
              }}
            >
              등록된 본문이 없습니다.
            </p>
          ) : (
            <AgendaContentRenderer blocks={displayBlocks} variant="page" />
          )}
        </div>

        {user?.role === "ADMIN" && agenda.status === "submitted" ? (
          <AdminAgendaReviewPanel
            agendaId={agenda.id}
            variant="card"
            onCompleted={() => void fetchAgendaDetail()}
          />
        ) : null}

        {/* Metadata */}
        <div
          style={{
            marginTop: 24,
            padding: 16,
            background: "var(--su-card-bg)",
            border: "1px solid var(--su-border)",
            borderRadius: 8,
            fontSize: 13,
            color: "var(--su-text-muted)",
          }}
        >
          <div style={{ display: "flex", gap: 24 }}>
            <span>작성일: {new Date(agenda.createdAt).toLocaleString("ko-KR")}</span>
            <span>수정일: {new Date(agenda.updatedAt).toLocaleString("ko-KR")}</span>
            {agenda.votedAt && (
              <span>투표일: {new Date(agenda.votedAt).toLocaleString("ko-KR")}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MeetingSectionCard,
  MetaGrid,
  shellHeader,
  shellPage,
  workspaceFrame,
  workspacePanel,
  MEETINGS_CONTENT_MAX,
} from "./_ui/meeting-layout";

interface MeetingParticipant {
  id: number;
  userId: number;
  userName?: string;
  userEmail?: string;
  role: string;
  attendanceStatus: string;
}

interface Meeting {
  id: number;
  title: string;
  committeeId: number;
  committeeName?: string;
  scheduledAt: string | null;
  location?: string;
  zoomLink?: string;
  agendaDeadline: string | null;
  status: string;
  createdById: number;
  createdByName?: string;
  description?: string;
  participants?: MeetingParticipant[];
  createdAt: string;
  updatedAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "작성중",
  open: "안건제출 가능",
  closed: "안건마감",
  in_progress: "진행중",
  completed: "완료",
  cancelled: "취소",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "#999",
  open: "#4CAF50",
  closed: "#FF9800",
  in_progress: "#2196F3",
  completed: "#9E9E9E",
  cancelled: "#F44336",
};

export default function MeetingsPage() {
  const router = useRouter();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [purgeBusy, setPurgeBusy] = useState(false);

  useEffect(() => {
    fetchMeetings();
  }, []);

  const statusSummary = useMemo(() => {
    const m: Record<string, number> = {};
    for (const x of meetings) {
      m[x.status] = (m[x.status] || 0) + 1;
    }
    return m;
  }, [meetings]);

  const fetchMeetings = async () => {
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const userDataStr = localStorage.getItem("user");
      if (userDataStr) {
        setUser(JSON.parse(userDataStr));
      }

      const response = await fetch("/api/meetings", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("회의 목록을 불러오는데 실패했습니다.");
      }

      const data = await response.json();
      setMeetings(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "미정";
    const date = new Date(dateStr);
    return date.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isDeadlinePassed = (deadlineStr: string | null | undefined) => {
    if (!deadlineStr) return false;
    return new Date(deadlineStr) < new Date();
  };

  const getToken = () =>
    localStorage.getItem("accessToken") || localStorage.getItem("token");

  const canDeleteMeeting = (m: Meeting) =>
    !!user &&
    (user.role === "ADMIN" || Number(user.id) === Number(m.createdById));

  const deleteMeeting = async (meeting: Meeting) => {
    if (
      !confirm(
        `「${meeting.title}」 회의를 삭제할까요? 연결된 안건·참석 정보 등이 함께 정리될 수 있습니다.`,
      )
    ) {
      return;
    }
    const token = getToken();
    if (!token) return;
    setDeletingId(meeting.id);
    setError("");
    try {
      const res = await fetch(`/api/meetings/${meeting.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as { message?: unknown }));
        const msg = Array.isArray(body.message)
          ? body.message.join(", ")
          : typeof body.message === "string"
            ? body.message
            : "삭제에 실패했습니다.";
        throw new Error(msg);
      }
      await fetchMeetings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "삭제에 실패했습니다.");
    } finally {
      setDeletingId(null);
    }
  };

  const deleteAllMeetings = async () => {
    if (!confirm("등록된 모든 회의를 삭제할까요? 이 작업은 되돌릴 수 없습니다."))
      return;
    if (!confirm("전체 삭제를 최종 확인합니다. 계속할까요?")) return;
    const token = getToken();
    if (!token) return;
    setPurgeBusy(true);
    setError("");
    try {
      const res = await fetch("/api/meetings/admin/all", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as { message?: unknown }));
        const msg = Array.isArray(body.message)
          ? body.message.join(", ")
          : typeof body.message === "string"
            ? body.message
            : "전체 삭제에 실패했습니다.";
        throw new Error(msg);
      }
      await fetchMeetings();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "전체 삭제에 실패했습니다.",
      );
    } finally {
      setPurgeBusy(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  const summaryParts = [
    `총 ${meetings.length}건`,
    statusSummary.draft ? `작성중 ${statusSummary.draft}` : null,
    statusSummary.open ? `안건제출 ${statusSummary.open}` : null,
    statusSummary.in_progress ? `진행 ${statusSummary.in_progress}` : null,
    statusSummary.completed ? `완료 ${statusSummary.completed}` : null,
  ].filter(Boolean);

  return (
    <div style={shellPage}>
      <div style={shellHeader}>
        <div style={{ maxWidth: MEETINGS_CONTENT_MAX, margin: "0 auto", padding: "22px 24px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: "1 1 260px" }}>
              <p
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "var(--su-text-muted)",
                  margin: "0 0 6px",
                  textTransform: "uppercase",
                }}
              >
                Meeting hub
              </p>
              <h1
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: "var(--su-text)",
                  margin: "0 0 8px",
                  letterSpacing: "-0.03em",
                }}
              >
                회의 관리
              </h1>
              <div
                style={{
                  height: 3,
                  width: 48,
                  borderRadius: 2,
                  background: "var(--su-primary)",
                  marginBottom: 10,
                }}
              />
              <p
                style={{
                  fontSize: 14,
                  color: "var(--su-text-muted)",
                  margin: 0,
                  lineHeight: 1.55,
                  maxWidth: 520,
                }}
              >
                행정위원회 일정·안건을 한눈에 확인합니다. 카드마다 일정·상태·주요
                조치가 구분되어 표시됩니다.
              </p>
            </div>

            {user && user.role === "ADMIN" && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  disabled={purgeBusy || meetings.length === 0}
                  onClick={() => void deleteAllMeetings()}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "11px 18px",
                    background: meetings.length === 0 ? "#e5e7eb" : "#fef2f2",
                    color: meetings.length === 0 ? "#9ca3af" : "#b91c1c",
                    border: "1px solid",
                    borderColor: meetings.length === 0 ? "#e5e7eb" : "#fecaca",
                    borderRadius: 8,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor:
                      purgeBusy || meetings.length === 0
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {purgeBusy ? "삭제 중…" : "전체 삭제"}
                </button>
                <Link
                  href="/admin/meetings/new"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "11px 20px",
                    background: "var(--su-primary)",
                    color: "white",
                    borderRadius: 8,
                    textDecoration: "none",
                    fontWeight: 700,
                    fontSize: 14,
                    boxShadow: "0 2px 6px rgba(15,23,42,0.12)",
                  }}
                >
                  + 새 회의 등록
                </Link>
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: 20,
              padding: "14px 18px",
              borderRadius: 10,
              border: "1px solid var(--su-border)",
              background: "var(--su-bg)",
            }}
          >
            <span style={{ fontSize: 13, color: "var(--su-text)", fontWeight: 600 }}>
              요약: {summaryParts.join(" · ")}
            </span>
          </div>
        </div>
      </div>

      <div style={workspaceFrame}>
        {error && (
          <div
            style={{
              padding: 16,
              background: "#FEE",
              border: "1px solid #FCC",
              borderRadius: 10,
              marginBottom: 20,
            }}
          >
            <p style={{ color: "#C33", margin: 0 }}>{error}</p>
          </div>
        )}

        <div style={workspacePanel}>
          <MeetingSectionCard title="회의 목록" accent="var(--su-primary)">
            {meetings.length === 0 ? (
              <p
                style={{
                  textAlign: "center",
                  padding: 40,
                  margin: 0,
                  color: "var(--su-text-muted)",
                  fontSize: 15,
                }}
              >
                등록된 회의가 없습니다.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {meetings.map((meeting) => {
                  const st = meeting.status;
                  const stColor = STATUS_COLORS[st] || "#999";
                  const metaItems = [
                    { label: "회의 일시", value: formatDate(meeting.scheduledAt) },
                    {
                      label: "안건 마감",
                      value: formatDate(meeting.agendaDeadline),
                      warn: isDeadlinePassed(meeting.agendaDeadline),
                    },
                    ...(meeting.location
                      ? [{ label: "장소", value: meeting.location }]
                      : []),
                    {
                      label: "참석자",
                      value: `${meeting.participants?.length ?? 0}명`,
                    },
                  ];
                  return (
                    <article
                      key={meeting.id}
                      style={{
                        border: "1px solid var(--su-border)",
                        borderRadius: 12,
                        overflow: "hidden",
                        background: "var(--su-card-bg)",
                        boxShadow: "0 1px 4px rgba(15,23,42,0.06)",
                        transition: "box-shadow 0.2s, border-color 0.2s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "var(--su-primary)";
                        e.currentTarget.style.boxShadow =
                          "0 6px 20px rgba(15,23,42,0.08)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "var(--su-border)";
                        e.currentTarget.style.boxShadow =
                          "0 1px 4px rgba(15,23,42,0.06)";
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: 12,
                          padding: "18px 20px",
                          borderBottom: "1px solid var(--su-border)",
                          background:
                            "linear-gradient(180deg, rgba(15,23,42,0.02) 0%, transparent 100%)",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <Link
                            href={`/meetings/${meeting.id}`}
                            style={{ textDecoration: "none", color: "inherit" }}
                          >
                            <h3
                              style={{
                                fontSize: 18,
                                fontWeight: 700,
                                color: "var(--su-text)",
                                margin: "0 0 6px",
                                lineHeight: 1.35,
                              }}
                            >
                              {meeting.title}
                            </h3>
                          </Link>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              color: "var(--su-text-muted)",
                              fontWeight: 600,
                            }}
                          >
                            {meeting.committeeName || "위원회"}
                          </p>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            flexShrink: 0,
                            flexWrap: "wrap",
                            justifyContent: "flex-end",
                          }}
                        >
                          <span
                            style={{
                              padding: "6px 14px",
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 700,
                              background: stColor + "22",
                              color: stColor,
                              border: `1px solid ${stColor}44`,
                            }}
                          >
                            {STATUS_LABELS[st] || st}
                          </span>
                          {canDeleteMeeting(meeting) && (
                            <button
                              type="button"
                              disabled={deletingId === meeting.id}
                              onClick={() => void deleteMeeting(meeting)}
                              style={{
                                padding: "7px 12px",
                                fontSize: 12,
                                fontWeight: 700,
                                color: "#b91c1c",
                                background: "#fff5f5",
                                border: "1px solid #fecaca",
                                borderRadius: 8,
                                cursor:
                                  deletingId === meeting.id ? "wait" : "pointer",
                              }}
                            >
                              {deletingId === meeting.id ? "삭제 중…" : "삭제"}
                            </button>
                          )}
                        </div>
                      </div>

                      <div style={{ padding: "16px 18px", background: "var(--su-bg)" }}>
                        <MetaGrid
                          items={metaItems.map((it) => ({
                            label: it.label,
                            value: it.value,
                            warn: it.warn,
                          }))}
                        />
                      </div>

                      {meeting.description ? (
                        <div
                          style={{
                            padding: "14px 20px",
                            borderTop: "1px solid var(--su-border)",
                            fontSize: 13,
                            color: "var(--su-text-muted)",
                            lineHeight: 1.6,
                            background: "var(--su-card-bg)",
                          }}
                        >
                          <span style={{ fontWeight: 700, color: "var(--su-text)" }}>
                            비고{" "}
                          </span>
                          {meeting.description}
                        </div>
                      ) : null}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          gap: 10,
                          padding: "12px 18px",
                          borderTop: "1px solid var(--su-border)",
                          background: "var(--su-bg)",
                        }}
                      >
                        <Link
                          href={`/meetings/${meeting.id}`}
                          style={{
                            padding: "8px 16px",
                            borderRadius: 8,
                            fontSize: 13,
                            fontWeight: 700,
                            color: "var(--su-primary)",
                            border: "1px solid var(--su-primary)",
                            background: "var(--su-card-bg)",
                            textDecoration: "none",
                          }}
                        >
                          상세 보기 →
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </MeetingSectionCard>
        </div>
      </div>
    </div>
  );
}

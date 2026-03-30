"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import {
  ActionStrip,
  MeetingSectionCard,
  MetaGrid,
  shellHeader,
  shellPage,
  workspaceFrame,
  workspacePanel,
  MEETINGS_CONTENT_MAX,
} from "../_ui/meeting-layout";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import { dedupeDraftAgendasForDashboard } from "@/lib/dedupe-draft-agendas";

interface Participant {
  id: number;
  userId: number;
  userName?: string;
  userEmail?: string;
  role: string;
  attendanceStatus: string;
}

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  createdBy?: { name: string };
  orderNum: number;
  createdAt?: string;
  updatedAt?: string;
  amendmentOfId?: number | null;
  meeting?: { id: number; title?: string };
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
  createdById?: number;
  createdByName?: string;
  description?: string;
  participants?: Participant[];
  createdAt: string;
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

const ATTENDANCE_LABELS: Record<string, string> = {
  pending: "응답 대기",
  accepted: "참석",
  declined: "불참",
};

const ROLE_LABELS: Record<string, string> = {
  chair: "의장",
  member: "위원",
  observer: "참관",
};

const AGENDA_STATUS_LABELS: Record<string, string> = {
  draft: "임시저장",
  submitted: "제출됨",
  approved: "승인됨",
  rejected: "반려됨",
  changes_requested: "수정요청",
};

const AGENDA_STATUS_CHIP: Record<
  string,
  { background: string; color: string }
> = {
  draft: { background: "var(--su-bg-soft)", color: "var(--su-text-muted)" },
  submitted: {
    background: "var(--su-bg-light)",
    color: "var(--su-text-secondary)",
  },
  approved: {
    background: "var(--su-bg-soft)",
    color: "var(--su-text-secondary)",
  },
  rejected: { background: "var(--su-bg-light)", color: "var(--su-danger)" },
  changes_requested: {
    background: "var(--su-bg-light)",
    color: "var(--su-danger)",
  },
};

export default function MeetingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const meetingId = params?.id;

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState<any>(null);
  const [showAttendanceForm, setShowAttendanceForm] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState("");
  const [attendanceComment, setAttendanceComment] = useState("");

  useEffect(() => {
    if (meetingId) {
      fetchMeetingDetail();
    }
  }, [meetingId]);

  const fetchMeetingDetail = async () => {
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      const userDataStr = localStorage.getItem("user");

      if (!token) {
        router.push("/auth/login");
        return;
      }

      if (userDataStr) {
        setUser(JSON.parse(userDataStr));
      }

      const meetingResponse = await fetch(`/api/meetings/${meetingId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!meetingResponse.ok) throw new Error("회의 정보 조회 실패");

      const meetingData = await meetingResponse.json();
      setMeeting(meetingData);

      const agendasResponse = await fetch(
        `/api/agenda-items?meetingId=${meetingId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (agendasResponse.ok) {
        const agendasData = await agendasResponse.json();
        const raw = (agendasData.data || []) as Agenda[];
        const meetingNumericId =
          typeof meetingId === "string"
            ? Number(meetingId)
            : Number(meetingId?.[0]);
        const withMeeting = raw.map((a) => ({
          ...a,
          meeting: a.meeting ?? {
            id: Number.isFinite(meetingNumericId) ? meetingNumericId : 0,
          },
        }));
        const deduped = dedupeDraftAgendasForDashboard(withMeeting);
        deduped.sort((a, b) => a.orderNum - b.orderNum);
        setAgendas(deduped);
      }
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

  const getMyParticipation = () => {
    if (!user || !meeting?.participants) return null;
    return meeting.participants.find(
      (p) => Number(p.userId) === Number(user.id),
    );
  };

  const canEditMeeting =
    user &&
    meeting &&
    (user.role === "ADMIN" ||
      Number(user.id) === Number(meeting.createdById));

  const handleAttendanceUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendanceStatus) {
      alert("참석 여부를 선택해주세요.");
      return;
    }

    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      const res = await fetch(`/api/meetings/${meetingId}/attendance`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          attendanceStatus,
          comment: attendanceComment,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "참석 응답 업데이트 실패");
      }

      alert("참석 응답이 업데이트되었습니다.");
      setShowAttendanceForm(false);
      fetchMeetingDetail();
    } catch (err: any) {
      alert(err.message || "참석 응답 업데이트 중 오류가 발생했습니다.");
    }
  };

  const openAttendanceForm = () => {
    const myP = getMyParticipation();
    if (myP) {
      setAttendanceStatus(myP.attendanceStatus);
      setAttendanceComment("");
      setShowAttendanceForm(true);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#C33" }}>{error || "회의를 찾을 수 없습니다."}</p>
        <Link
          href="/meetings"
          style={{
            marginTop: 16,
            display: "inline-block",
            color: "var(--su-primary)",
            textDecoration: "none",
          }}
        >
          ← 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const myParticipation = getMyParticipation();
  const stColor = STATUS_COLORS[meeting.status] || "#999";
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("accessToken") || localStorage.getItem("token")
      : null;

  const summaryMeta = [
    { label: "위원회", value: meeting.committeeName || "—" },
    {
      label: "회의 일시",
      value: formatDate(meeting.scheduledAt),
    },
    {
      label: "안건 마감",
      value: formatDate(meeting.agendaDeadline),
      warn: isDeadlinePassed(meeting.agendaDeadline),
    },
    {
      label: "진행 상태",
      value: STATUS_LABELS[meeting.status] || meeting.status,
    },
  ];

  return (
    <div style={shellPage}>
      <div style={shellHeader}>
        <div style={{ maxWidth: MEETINGS_CONTENT_MAX, margin: "0 auto", padding: "20px 24px 24px" }}>
          <Link
            href="/meetings"
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "var(--su-primary)",
              textDecoration: "none",
              display: "inline-block",
              marginBottom: 14,
            }}
          >
            ← 회의 목록
          </Link>

          <div
            style={{
              border: "1px solid var(--su-border)",
              borderRadius: 14,
              overflow: "hidden",
              background: "var(--su-card-bg)",
              boxShadow: "0 2px 14px rgba(15,23,42,0.07)",
            }}
          >
            <header
              style={{
                padding: "18px 22px 12px",
                borderBottom: "1px solid var(--su-border)",
                borderLeft: "4px solid var(--su-primary)",
                background:
                  "linear-gradient(180deg, rgba(15,23,42,0.03) 0%, transparent 100%)",
              }}
            >
              <p
                style={{
                  margin: "0 0 6px",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "var(--su-text-muted)",
                  textTransform: "uppercase",
                }}
              >
                회의 요약
              </p>
              <h1
                style={{
                  margin: 0,
                  fontSize: 24,
                  fontWeight: 800,
                  color: "var(--su-text)",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.3,
                }}
              >
                {meeting.title}
              </h1>
              <div
                style={{
                  marginTop: 10,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 12px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  background: stColor + "18",
                  color: stColor,
                  border: `1px solid ${stColor}55`,
                }}
              >
                {STATUS_LABELS[meeting.status] || meeting.status}
              </div>
            </header>

            <div style={{ padding: "18px 20px 8px" }}>
              <MetaGrid items={summaryMeta} />
            </div>

            <ActionStrip>
              {canEditMeeting && (
                <Link
                  href={`/admin/meetings/${meeting.id}/edit`}
                  style={{
                    padding: "9px 16px",
                    background: "var(--su-card-bg)",
                    color: "var(--su-text)",
                    border: "1px solid var(--su-border)",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  회의 수정
                </Link>
              )}
              {user &&
                (user.role === "ADMIN" || user.role === "COMMITTEE_MEMBER") && (
                  <Link
                    href={`/meetings/${meetingId}/room`}
                    style={{
                      padding: "9px 18px",
                      background:
                        meeting.status === "in_progress"
                          ? "linear-gradient(135deg, #3b82f6, #2563eb)"
                          : "#3b82f6",
                      color: "white",
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 700,
                      textDecoration: "none",
                    }}
                  >
                    회의방 입장
                  </Link>
                )}
              {meeting.status === "completed" && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    const t =
                      localStorage.getItem("accessToken") ||
                      localStorage.getItem("token");
                    fetch(`/api/meetings/${meetingId}/minutes-pdf`, {
                      headers: { Authorization: `Bearer ${t}` },
                    })
                      .then((res) => res.blob())
                      .then((blob) => {
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `회의록_${meeting.title}.pdf`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        window.URL.revokeObjectURL(url);
                      })
                      .catch((err) =>
                        alert("PDF 다운로드 실패: " + err.message),
                      );
                  }}
                  style={{
                    padding: "9px 16px",
                    background: "#F44336",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  회의록 PDF
                </button>
              )}
            </ActionStrip>
          </div>
        </div>
      </div>

      <div style={workspaceFrame}>
        <div style={workspacePanel}>
          <MeetingSectionCard
            title="일정 · 장소 · 온라인"
            description="일정과 장소, 화상 링크를 한 블록에서 확인합니다."
            accent="#64748b"
          >
            <MetaGrid
              items={[
                { label: "회의 일시", value: formatDate(meeting.scheduledAt) },
                {
                  label: "안건 제출 마감",
                  value: formatDate(meeting.agendaDeadline),
                  warn: isDeadlinePassed(meeting.agendaDeadline),
                },
                {
                  label: "장소",
                  value: meeting.location || "미입력",
                },
                {
                  label: "Zoom / 화상",
                  value: meeting.zoomLink ? (
                    <a
                      href={meeting.zoomLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        color: "var(--su-primary)",
                        fontWeight: 700,
                      }}
                    >
                      링크 열기 →
                    </a>
                  ) : (
                    "—"
                  ),
                },
              ]}
            />
          </MeetingSectionCard>

          <MeetingSectionCard
            title="회의 안내 · 비고"
            description="운영 공지나 참고 문구는 본문과 분리된 패널에 표시합니다."
            accent="#0d9488"
          >
            {meeting.description ? (
              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  lineHeight: 1.75,
                  color: "var(--su-text)",
                  whiteSpace: "pre-wrap",
                  padding: "14px 16px",
                  background: "var(--su-bg)",
                  border: "1px solid var(--su-border)",
                  borderRadius: 10,
                }}
              >
                {meeting.description}
              </p>
            ) : (
              <p style={{ margin: 0, color: "var(--su-text-muted)", fontSize: 14 }}>
                등록된 안내 문구가 없습니다.
              </p>
            )}
          </MeetingSectionCard>

          {myParticipation && (
            <MeetingSectionCard
              title="내 참석 정보"
              description="읽기 전용 요약과 응답 변경은 아래에서 구분됩니다."
              accent="var(--su-primary)"
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  padding: "14px 16px",
                  background: "var(--su-bg)",
                  border: "1px solid var(--su-border)",
                  borderRadius: 10,
                }}
              >
                <p style={{ margin: 0, fontSize: 14, color: "var(--su-text)" }}>
                  <strong>역할</strong> {ROLE_LABELS[myParticipation.role]} ·{" "}
                  <strong>응답</strong>{" "}
                  {ATTENDANCE_LABELS[myParticipation.attendanceStatus]}
                </p>
                <button
                  type="button"
                  onClick={openAttendanceForm}
                  style={{
                    padding: "8px 14px",
                    background: "var(--su-primary)",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  참석 응답 변경
                </button>
              </div>

              {showAttendanceForm && (
                <div
                  style={{
                    marginTop: 18,
                    padding: 18,
                    borderRadius: 10,
                    border: "1px dashed var(--su-border)",
                    background: "var(--su-card-bg)",
                  }}
                >
                  <h3
                    style={{
                      margin: "0 0 12px",
                      fontSize: 15,
                      fontWeight: 700,
                      color: "var(--su-text)",
                    }}
                  >
                    응답 수정
                  </h3>
                  <form onSubmit={handleAttendanceUpdate}>
                    <label
                      style={{
                        display: "block",
                        fontSize: 13,
                        fontWeight: 600,
                        marginBottom: 6,
                        color: "var(--su-text)",
                      }}
                    >
                      참석 여부 *
                    </label>
                    <select
                      value={attendanceStatus}
                      onChange={(e) => setAttendanceStatus(e.target.value)}
                      required
                      style={{
                        width: "100%",
                        marginBottom: 12,
                        padding: 10,
                        borderRadius: 8,
                        border: "1px solid var(--su-border)",
                        background: "var(--su-card-bg)",
                        color: "var(--su-text)",
                      }}
                    >
                      <option value="pending">응답 대기</option>
                      <option value="accepted">참석</option>
                      <option value="declined">불참</option>
                    </select>
                    <label
                      style={{
                        display: "block",
                        fontSize: 13,
                        fontWeight: 600,
                        marginBottom: 6,
                        color: "var(--su-text)",
                      }}
                    >
                      코멘트 (선택)
                    </label>
                    <textarea
                      value={attendanceComment}
                      onChange={(e) => setAttendanceComment(e.target.value)}
                      rows={3}
                      style={{
                        width: "100%",
                        marginBottom: 12,
                        padding: 10,
                        borderRadius: 8,
                        border: "1px solid var(--su-border)",
                        background: "var(--su-card-bg)",
                        color: "var(--su-text)",
                        resize: "vertical",
                      }}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="submit"
                        style={{
                          padding: "8px 16px",
                          background: "var(--su-primary)",
                          color: "white",
                          border: "none",
                          borderRadius: 8,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        저장
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAttendanceForm(false)}
                        style={{
                          padding: "8px 16px",
                          background: "var(--su-bg)",
                          border: "1px solid var(--su-border)",
                          borderRadius: 8,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        취소
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </MeetingSectionCard>
          )}

          <MeetingSectionCard
            title={`참석자 (${meeting.participants?.length || 0}명)`}
            description="명단은 행 단위로 구분됩니다."
            accent="#475569"
            flush
          >
            <div style={{ padding: "8px 12px 16px" }}>
              {meeting.participants?.length ? (
                meeting.participants.map((p, idx) => (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                      padding: "12px 14px",
                      marginBottom: idx < (meeting.participants?.length ?? 0) - 1 ? 10 : 0,
                      background: "var(--su-bg)",
                      border: "1px solid var(--su-border)",
                      borderRadius: 10,
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: "var(--su-text)",
                        }}
                      >
                        {p.userName}
                      </span>
                      <span
                        style={{
                          marginLeft: 8,
                          fontSize: 12,
                          color: "var(--su-text-muted)",
                        }}
                      >
                        {p.userEmail}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          background: "var(--su-primary)" + "22",
                          color: "var(--su-primary)",
                        }}
                      >
                        {ROLE_LABELS[p.role]}
                      </span>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          background:
                            p.attendanceStatus === "accepted"
                              ? "#4CAF5022"
                              : p.attendanceStatus === "declined"
                                ? "#F4433622"
                                : "#99999922",
                          color:
                            p.attendanceStatus === "accepted"
                              ? "#2e7d32"
                              : p.attendanceStatus === "declined"
                                ? "#c62828"
                                : "#757575",
                        }}
                      >
                        {ATTENDANCE_LABELS[p.attendanceStatus]}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ padding: 16, color: "var(--su-text-muted)", margin: 0 }}>
                  등록된 참석자가 없습니다.
                </p>
              )}
            </div>
          </MeetingSectionCard>

          <MeetingSectionCard
            title={`안건 목록 (${agendas.length}건)`}
            description="안건은 카드로 구분하며, 다운로드·제출 등 조작은 상단 도구줄에 둡니다."
            accent="#d97706"
            flush
          >
            <div
              style={{
                padding: "12px 16px",
                borderBottom: "1px solid var(--su-border)",
                background: "var(--su-bg)",
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                justifyContent: "flex-end",
                alignItems: "center",
              }}
            >
              {agendas.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (!token) return;
                      const res = await fetch(
                        `/api/meetings/${meetingId}/agendas-pdf`,
                        {
                          headers: { Authorization: `Bearer ${token}` },
                        },
                      );
                      if (!res.ok) throw new Error("PDF 생성 실패");
                      const blob = await res.blob();
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `안건자료_${meeting.title}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      window.URL.revokeObjectURL(url);
                    } catch (err: unknown) {
                      const message =
                        err instanceof Error ? err.message : "오류 발생";
                      alert("PDF 다운로드 실패: " + message);
                    }
                  }}
                  style={{
                    padding: "8px 14px",
                    background: "#f59e0b",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  통합 PDF
                </button>
              )}
              {user &&
                user.role === "USER" &&
                !isDeadlinePassed(meeting.agendaDeadline) && (
                  <Link
                    href={`/agenda/new?meetingId=${meetingId}`}
                    style={{
                      padding: "8px 14px",
                      background: "var(--su-primary)",
                      color: "white",
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 700,
                      textDecoration: "none",
                    }}
                  >
                    + 안건 제출
                  </Link>
                )}
            </div>

            <div style={{ padding: "16px 18px 20px" }}>
              {agendas.length === 0 ? (
                <p
                  style={{
                    textAlign: "center",
                    padding: 28,
                    margin: 0,
                    color: "var(--su-text-muted)",
                  }}
                >
                  등록된 안건이 없습니다.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {agendas.map((agenda, index) => (
                    <div
                      key={agenda.id}
                      style={{
                        padding: "16px 16px",
                        border: "1px solid var(--su-border)",
                        borderRadius: 10,
                        background: "var(--su-bg)",
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              flexWrap: "wrap",
                              marginBottom: 6,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 12,
                                fontWeight: 800,
                                color: "var(--su-text-muted)",
                              }}
                            >
                              {index + 1}.
                            </span>
                            <Link
                              href={`/agenda/${agenda.id}`}
                              style={{
                                fontSize: 16,
                                fontWeight: 700,
                                color: "var(--su-text)",
                                textDecoration: "none",
                              }}
                            >
                              {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                            </Link>
                            <span
                              style={{
                                padding: "2px 10px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 600,
                                border: "1px solid var(--su-border-light)",
                                ...(AGENDA_STATUS_CHIP[agenda.status] ?? {
                                  background: "var(--su-bg-soft)",
                                  color: "var(--su-text-muted)",
                                }),
                              }}
                            >
                              {AGENDA_STATUS_LABELS[agenda.status] ?? agenda.status}
                            </span>
                          </div>
                          {agenda.createdBy ? (
                            <p
                              style={{
                                margin: "8px 0 0",
                                fontSize: 12,
                                color: "var(--su-text-muted)",
                              }}
                            >
                              작성자: {agenda.createdBy.name}
                            </p>
                          ) : null}
                        </div>
                        {(agenda.status === "approved" ||
                          agenda.status === "submitted") && (
                          <button
                            type="button"
                            onClick={() => {
                              const t =
                                localStorage.getItem("accessToken") ||
                                localStorage.getItem("token");
                              fetch(`/api/agenda-items/${agenda.id}/pdf`, {
                                headers: { Authorization: `Bearer ${t}` },
                              })
                                .then((res) => res.blob())
                                .then((blob) => {
                                  const url = window.URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = `안건_${agenda.title}.pdf`;
                                  document.body.appendChild(a);
                                  a.click();
                                  document.body.removeChild(a);
                                  window.URL.revokeObjectURL(url);
                                })
                                .catch((err) =>
                                  alert("PDF 다운로드 실패: " + err.message),
                                );
                            }}
                            style={{
                              padding: "7px 12px",
                              background: "#FF9800",
                              color: "white",
                              border: "none",
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            PDF
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </MeetingSectionCard>

        </div>
      </div>
    </div>
  );
}

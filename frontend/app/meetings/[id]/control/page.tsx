"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Play, Square, Check, X, Minus, Video, Users, ExternalLink, FileText, Download, PenTool } from "lucide-react";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";

interface Participant {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  attendanceStatus: string;
  comment?: string;
}

interface Meeting {
  id: number;
  title: string;
  status: string;
  scheduledAt: string | null;
  committeeName?: string;
  zoomLink?: string;
  location?: string;
  participants?: Participant[];
}

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  orderNum: number;
  voteApproved?: number;
  voteRejected?: number;
  voteAbstained?: number;
  voteNote?: string;
  votedAt?: string;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "작성중",
  open: "안건제출 가능",
  closed: "안건마감",
  in_progress: "진행중",
  completed: "완료",
  cancelled: "취소",
};

export default function MeetingControlPage() {
  const router = useRouter();
  const params = useParams();
  const meetingId = params?.id;

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentAgendaIndex, setCurrentAgendaIndex] = useState(0);
  
  // 의결 입력 상태
  const [voteApproved, setVoteApproved] = useState(0);
  const [voteRejected, setVoteRejected] = useState(0);
  const [voteAbstained, setVoteAbstained] = useState(0);
  const [voteNote, setVoteNote] = useState("");
  
  // 전자서명 상태
  const [signatureStatus, setSignatureStatus] = useState<"pending" | "signed" | "declined">("pending");
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  useEffect(() => {
    if (meetingId) {
      fetchMeetingAndAgendas();
    }
  }, [meetingId]);

  const fetchMeetingAndAgendas = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }

      // 회의 정보 조회
      const meetingRes = await fetch(`/api/meetings/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!meetingRes.ok) throw new Error("회의 정보 조회 실패");

      const meetingData = await meetingRes.json();
      setMeeting(meetingData);

      // 안건 목록 조회
      const agendasRes = await fetch(
        `/api/agenda-items?meetingId=${meetingId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (agendasRes.ok) {
        const agendasData = await agendasRes.json();
        const sortedAgendas = (agendasData.data || []).sort(
          (a: Agenda, b: Agenda) => a.orderNum - b.orderNum
        );
        setAgendas(sortedAgendas);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStartMeeting = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("accessToken") || localStorage.getItem("token");
      const res = await fetch(`/api/meetings/${meetingId}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "회의 시작 실패");
      }

      alert("회의가 시작되었습니다.");
      fetchMeetingAndAgendas();
    } catch (err: any) {
      alert(err.message || "회의 시작 중 오류가 발생했습니다.");
    }
  };

            const handleCloseMeeting = async () => {
              if (!confirm("회의를 종료하시겠습니까? 회의록이 자동으로 생성됩니다.")) return;

              try {
                const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
                
                // 회의 종료
                const closeRes = await fetch(`/api/meetings/${meetingId}/close`, {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                });

                if (!closeRes.ok) {
                  const error = await closeRes.json();
                  throw new Error(error.message || "회의 종료 실패");
                }

                // 회의록 생성
                const minutesRes = await fetch(`/api/meetings/${meetingId}/generate-minutes`, {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                });

                if (minutesRes.ok) {
                  const result = await minutesRes.json();
                  alert(`회의가 종료되고 회의록이 생성되었습니다. (ID: ${result.minuteId})`);
                } else {
                  alert("회의가 종료되었으나 회의록 생성 중 오류가 발생했습니다.");
                }

                fetchMeetingAndAgendas();
              } catch (err: any) {
                alert(err.message || "회의 종료 중 오류가 발생했습니다.");
              }
            };

  const handleRecordVote = async () => {
    const currentAgenda = agendas[currentAgendaIndex];
    if (!currentAgenda) return;

    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const res = await fetch(
        `/api/agenda-items/${currentAgenda.id}/vote`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            approved: voteApproved,
            rejected: voteRejected,
            abstained: voteAbstained,
            note: voteNote,
          }),
        }
      );

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "의결 기록 실패");
      }

      alert("의결 결과가 기록되었습니다.");
      
      // 입력 초기화
      setVoteApproved(0);
      setVoteRejected(0);
      setVoteAbstained(0);
      setVoteNote("");

      // 다음 안건으로 이동
      if (currentAgendaIndex < agendas.length - 1) {
        setCurrentAgendaIndex(currentAgendaIndex + 1);
      }

      fetchMeetingAndAgendas();
    } catch (err: any) {
      alert(err.message || "의결 기록 중 오류가 발생했습니다.");
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "일정 미정";
    const date = new Date(dateStr);
    return date.toLocaleString("ko-KR");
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
        <p style={{ color: "#F44336" }}>{error || "회의를 찾을 수 없습니다."}</p>
        <Link href="/meetings" style={{ color: "var(--su-primary)", marginTop: 16, display: "inline-block" }}>
          ← 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const currentAgenda = agendas[currentAgendaIndex];
  const canStartMeeting = meeting.status === "open" || meeting.status === "draft";
  const canCloseMeeting = meeting.status === "in_progress";
  const isInProgress = meeting.status === "in_progress";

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
          <Link
            href={`/meetings/${meetingId}`}
            style={{
              fontSize: 14,
              color: "var(--su-primary)",
              textDecoration: "none",
              marginBottom: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <ArrowLeft size={16} />
            회의 상세로 돌아가기
          </Link>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--su-text)", margin: 0 }}>
                {meeting.title}
              </h1>
              <p style={{ fontSize: 14, color: "var(--su-text-muted)", margin: "4px 0 0 0" }}>
                {meeting.committeeName} · {formatDate(meeting.scheduledAt)}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div
                style={{
                  padding: "8px 16px",
                  background: isInProgress ? "#4CAF5020" : "#99999920",
                  color: isInProgress ? "#4CAF50" : "#999999",
                  borderRadius: 20,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {STATUS_LABELS[meeting.status]}
              </div>
              {canStartMeeting && (
                <button
                  onClick={handleStartMeeting}
                  style={{
                    padding: "8px 16px",
                    background: "#4CAF50",
                    color: "white",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Play size={16} />
                  회의 시작
                </button>
              )}
              {canCloseMeeting && (
                <button
                  onClick={handleCloseMeeting}
                  style={{
                    padding: "8px 16px",
                    background: "#F44336",
                    color: "white",
                    border: "none",
                    borderRadius: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Square size={16} />
                  회의 종료
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: 32 }}>
        {/* Zoom 링크 및 참석자 */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
          {/* Zoom 링크 */}
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 20,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Video size={18} color="#3b82f6" />
              <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>온라인 회의</h3>
            </div>
            {meeting.zoomLink ? (
              <a
                href={meeting.zoomLink}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "12px 20px",
                  background: "#3b82f6",
                  color: "white",
                  borderRadius: 8,
                  textDecoration: "none",
                  fontWeight: 500,
                  fontSize: 14,
                }}
              >
                <ExternalLink size={16} />
                Zoom 회의 참여하기
              </a>
            ) : (
              <p style={{ fontSize: 14, color: "var(--su-text-muted)", margin: 0 }}>
                장소: {meeting.location || "지정되지 않음"}
              </p>
            )}
          </div>

          {/* 참석자 */}
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 20,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Users size={18} color="#10b981" />
              <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
                참석자 ({meeting.participants?.length || 0}명)
              </h3>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {meeting.participants?.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    background: p.attendanceStatus === "confirmed" ? "#dcfce7" : 
                               p.attendanceStatus === "declined" ? "#fee2e2" : "#f3f4f6",
                    borderRadius: 20,
                    fontSize: 13,
                  }}
                >
                  <span>{p.userName}</span>
                  {p.attendanceStatus === "confirmed" && <Check size={12} color="#16a34a" />}
                  {p.attendanceStatus === "declined" && <X size={12} color="#dc2626" />}
                </div>
              ))}
              {(meeting.participants?.length || 0) > 8 && (
                <span style={{ padding: "6px 12px", fontSize: 13, color: "var(--su-text-muted)" }}>
                  +{(meeting.participants?.length || 0) - 8}명
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 안건 통합파일 다운로드 */}
        <div
          style={{
            background: "var(--su-card-bg)",
            border: "1px solid var(--su-border)",
            borderRadius: 12,
            padding: 20,
            marginBottom: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <FileText size={20} color="#f59e0b" />
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>안건 통합 자료</h3>
                <p style={{ fontSize: 13, color: "var(--su-text-muted)", margin: "4px 0 0 0" }}>
                  회의 안건 및 첨부자료를 다운로드하세요
                </p>
              </div>
            </div>
            <button
              onClick={async () => {
                try {
                  const token = localStorage.getItem("token");
                  if (!token) {
                    alert("로그인이 필요합니다.");
                    return;
                  }
                  const res = await fetch(`/api/meetings/${meetingId}/agendas-pdf`, {
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  if (!res.ok) {
                    const errText = await res.text();
                    throw new Error(errText || "PDF 다운로드 실패");
                  }
                  const blob = await res.blob();
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  const disposition = res.headers.get("Content-Disposition");
                  const filenameMatch = disposition?.match(/filename="?(.+)"?/);
                  a.download = filenameMatch ? decodeURIComponent(filenameMatch[1]) : "안건자료.pdf";
                  document.body.appendChild(a);
                  a.click();
                  window.URL.revokeObjectURL(url);
                  document.body.removeChild(a);
                } catch (err: unknown) {
                  const message = err instanceof Error ? err.message : "알 수 없는 오류";
                  alert(`PDF 다운로드 중 오류가 발생했습니다: ${message}`);
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                background: "#f59e0b",
                color: "white",
                border: "none",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Download size={16} />
              PDF 다운로드
            </button>
          </div>
        </div>

        {!isInProgress ? (
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 48,
              textAlign: "center",
            }}
          >
            {meeting.status === "completed" ? (
              // 회의 종료 후 전자서명 UI
              <div>
                <PenTool size={48} color="#3b82f6" style={{ marginBottom: 16 }} />
                <h3 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px 0" }}>전자서명</h3>
                <p style={{ fontSize: 14, color: "var(--su-text-muted)", margin: "0 0 24px 0" }}>
                  회의 참석을 확인하고 전자서명을 진행해주세요
                </p>
                {signatureStatus === "pending" ? (
                  <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
                    <button
                      onClick={() => {
                        if (confirm("전자서명을 완료하시겠습니까?")) {
                          setSignatureStatus("signed");
                          alert("전자서명이 완료되었습니다. (실제 서명 기능은 추후 연동 예정)");
                        }
                      }}
                      style={{
                        padding: "12px 32px",
                        background: "#3b82f6",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 15,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      전자서명 하기
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("서명을 거절하시겠습니까?")) {
                          setSignatureStatus("declined");
                        }
                      }}
                      style={{
                        padding: "12px 32px",
                        background: "white",
                        color: "#6b7280",
                        border: "1px solid #d1d5db",
                        borderRadius: 8,
                        fontSize: 15,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      서명 거절
                    </button>
                  </div>
                ) : signatureStatus === "signed" ? (
                  <div style={{ color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <Check size={24} />
                    <span style={{ fontSize: 16, fontWeight: 600 }}>전자서명 완료</span>
                  </div>
                ) : (
                  <div style={{ color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <X size={24} />
                    <span style={{ fontSize: 16, fontWeight: 600 }}>서명 거절됨</span>
                  </div>
                )}
              </div>
            ) : (
              <p style={{ fontSize: 16, color: "var(--su-text-muted)", margin: 0 }}>
                {canStartMeeting
                  ? '회의를 시작하려면 "회의 시작" 버튼을 클릭하세요.'
                  : "회의가 종료되었습니다."}
              </p>
            )}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 24 }}>
            {/* 안건 목록 */}
            <div
              style={{
                background: "var(--su-card-bg)",
                border: "1px solid var(--su-border)",
                borderRadius: 12,
                padding: 16,
                height: "fit-content",
              }}
            >
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 12px 0" }}>
                안건 목록 ({agendas.length}개)
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {agendas.map((agenda, index) => (
                  <button
                    key={agenda.id}
                    onClick={() => setCurrentAgendaIndex(index)}
                    style={{
                      padding: 12,
                      background:
                        currentAgendaIndex === index
                          ? "var(--su-primary)"
                          : agenda.votedAt
                          ? "#4CAF5020"
                          : "var(--su-bg)",
                      color:
                        currentAgendaIndex === index
                          ? "white"
                          : "var(--su-text)",
                      border: "1px solid var(--su-border)",
                      borderRadius: 6,
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s",
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      {index + 1}. {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                    </div>
                    {agenda.votedAt && (
                      <div style={{ fontSize: 11, opacity: 0.8 }}>
                        ✓ 의결 완료
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 의결 진행 */}
            {currentAgenda && (
              <div
                style={{
                  background: "var(--su-card-bg)",
                  border: "1px solid var(--su-border)",
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <div style={{ marginBottom: 24 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px 0" }}>
                    {currentAgendaIndex + 1}. {formatAgendaTitleLine(currentAgenda.title, currentAgenda.handlingDepartments)}
                  </h2>
                </div>

                {currentAgenda.votedAt ? (
                  // 이미 의결된 안건
                  <div
                    style={{
                      padding: 24,
                      background: "#4CAF5010",
                      border: "1px solid #4CAF5030",
                      borderRadius: 8,
                    }}
                  >
                    <h3 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 16px 0" }}>
                      의결 완료
                    </h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 6 }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#4CAF50" }}>
                          {currentAgenda.voteApproved}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--su-text-muted)" }}>찬성</div>
                      </div>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 6 }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#F44336" }}>
                          {currentAgenda.voteRejected}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--su-text-muted)" }}>반대</div>
                      </div>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 6 }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#999" }}>
                          {currentAgenda.voteAbstained}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--su-text-muted)" }}>기권</div>
                      </div>
                    </div>
                    {currentAgenda.voteNote && (
                      <div style={{ marginTop: 12, padding: 12, background: "white", borderRadius: 6 }}>
                        <div style={{ fontSize: 12, color: "var(--su-text-muted)", marginBottom: 4 }}>
                          메모
                        </div>
                        <div style={{ fontSize: 14 }}>{currentAgenda.voteNote}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  // 의결 입력 폼
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 16px 0" }}>
                      의결 결과 입력
                    </h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                          찬성
                        </label>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button
                            onClick={() => setVoteApproved(Math.max(0, voteApproved - 1))}
                            style={{
                              width: 32,
                              height: 32,
                              background: "var(--su-bg)",
                              border: "1px solid var(--su-border)",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            <Minus size={16} />
                          </button>
                          <input
                            type="number"
                            value={voteApproved}
                            onChange={(e) => setVoteApproved(Math.max(0, parseInt(e.target.value) || 0))}
                            style={{
                              flex: 1,
                              padding: "8px 12px",
                              border: "1px solid var(--su-border)",
                              borderRadius: 6,
                              fontSize: 16,
                              fontWeight: 600,
                              textAlign: "center",
                            }}
                          />
                          <button
                            onClick={() => setVoteApproved(voteApproved + 1)}
                            style={{
                              width: 32,
                              height: 32,
                              background: "#4CAF50",
                              color: "white",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            <Check size={16} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                          반대
                        </label>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button
                            onClick={() => setVoteRejected(Math.max(0, voteRejected - 1))}
                            style={{
                              width: 32,
                              height: 32,
                              background: "var(--su-bg)",
                              border: "1px solid var(--su-border)",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            <Minus size={16} />
                          </button>
                          <input
                            type="number"
                            value={voteRejected}
                            onChange={(e) => setVoteRejected(Math.max(0, parseInt(e.target.value) || 0))}
                            style={{
                              flex: 1,
                              padding: "8px 12px",
                              border: "1px solid var(--su-border)",
                              borderRadius: 6,
                              fontSize: 16,
                              fontWeight: 600,
                              textAlign: "center",
                            }}
                          />
                          <button
                            onClick={() => setVoteRejected(voteRejected + 1)}
                            style={{
                              width: 32,
                              height: 32,
                              background: "#F44336",
                              color: "white",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                          기권
                        </label>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button
                            onClick={() => setVoteAbstained(Math.max(0, voteAbstained - 1))}
                            style={{
                              width: 32,
                              height: 32,
                              background: "var(--su-bg)",
                              border: "1px solid var(--su-border)",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            <Minus size={16} />
                          </button>
                          <input
                            type="number"
                            value={voteAbstained}
                            onChange={(e) => setVoteAbstained(Math.max(0, parseInt(e.target.value) || 0))}
                            style={{
                              flex: 1,
                              padding: "8px 12px",
                              border: "1px solid var(--su-border)",
                              borderRadius: 6,
                              fontSize: 16,
                              fontWeight: 600,
                              textAlign: "center",
                            }}
                          />
                          <button
                            onClick={() => setVoteAbstained(voteAbstained + 1)}
                            style={{
                              width: 32,
                              height: 32,
                              background: "#999",
                              color: "white",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                        의결 결과 메모
                      </label>
                      <input
                        type="text"
                        value={voteNote}
                        onChange={(e) => setVoteNote(e.target.value)}
                        placeholder="예: 원안 가결, 수정 가결 등"
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          border: "1px solid var(--su-border)",
                          borderRadius: 6,
                          fontSize: 14,
                        }}
                      />
                    </div>

                    <button
                      onClick={handleRecordVote}
                      style={{
                        width: "100%",
                        padding: "12px 24px",
                        background: "var(--su-primary)",
                        color: "white",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 15,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      의결 결과 기록
                    </button>

                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button
                        onClick={() => setCurrentAgendaIndex(Math.max(0, currentAgendaIndex - 1))}
                        disabled={currentAgendaIndex === 0}
                        style={{
                          flex: 1,
                          padding: "8px 16px",
                          background: "var(--su-bg)",
                          color: "var(--su-text)",
                          border: "1px solid var(--su-border)",
                          borderRadius: 6,
                          fontSize: 13,
                          cursor: currentAgendaIndex === 0 ? "not-allowed" : "pointer",
                          opacity: currentAgendaIndex === 0 ? 0.5 : 1,
                        }}
                      >
                        ← 이전 안건
                      </button>
                      <button
                        onClick={() =>
                          setCurrentAgendaIndex(Math.min(agendas.length - 1, currentAgendaIndex + 1))
                        }
                        disabled={currentAgendaIndex === agendas.length - 1}
                        style={{
                          flex: 1,
                          padding: "8px 16px",
                          background: "var(--su-bg)",
                          color: "var(--su-text)",
                          border: "1px solid var(--su-border)",
                          borderRadius: 6,
                          fontSize: 13,
                          cursor: currentAgendaIndex === agendas.length - 1 ? "not-allowed" : "pointer",
                          opacity: currentAgendaIndex === agendas.length - 1 ? 0.5 : 1,
                        }}
                      >
                        다음 안건 →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

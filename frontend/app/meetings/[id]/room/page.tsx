"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Play,
  Square,
  Video,
  ExternalLink,
  Users,
  MessageSquare,
  Send,
  Trash2,
  Check,
  X,
  HelpCircle,
  ThumbsUp,
  ThumbsDown,
  Minus,
  FileText,
  Download,
  Lock,
  Unlock,
  ChevronDown,
  ChevronUp,
  Copy,
  Clock,
} from "lucide-react";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";

/* ────────── 타입 정의 ────────── */
interface Participant {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  attendanceStatus: string;
  comment?: string;
}

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  orderNum: number;
  type: string;
  pdfPath?: string;
  voteApproved: number;
  voteRejected: number;
  voteAbstained: number;
  voteNote?: string;
  votedAt?: string;
  departmentName?: string;
  createdByName?: string;
}

interface MyVote {
  agendaId: number;
  choice: string;
  votedAt: string;
}

interface VoteSummary {
  approve: number;
  reject: number;
  abstain: number;
  total: number;
}

interface ChatMessage {
  id: number;
  userId: number;
  userName: string;
  message: string;
  isDeleted: boolean;
  createdAt: string;
}

interface MeetingData {
  id: number;
  title: string;
  committeeName?: string;
  committeeId?: number;
  scheduledAt: string;
  location?: string;
  zoomLink?: string;
  agendaDeadline: string;
  status: string;
  description?: string;
  createdById?: number;
  createdByName?: string;
}

interface RoomData {
  meeting: MeetingData;
  participants: Participant[];
  agendas: Agenda[];
  myVotes: MyVote[];
  voteSummaries: Record<number, VoteSummary>;
  chatMessages: ChatMessage[];
}

const STATUS_LABELS: Record<string, string> = {
  draft: "준비중",
  open: "안건제출 가능",
  closed: "안건마감",
  in_progress: "진행중",
  completed: "종료",
  cancelled: "취소",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "#64748b",
  open: "#10b981",
  closed: "#f59e0b",
  in_progress: "#3b82f6",
  completed: "#6366f1",
  cancelled: "#ef4444",
};

/* ────────── 컴포넌트 ────────── */
export default function MeetingRoomPage() {
  const router = useRouter();
  const params = useParams();
  const meetingId = params?.id as string;

  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // 채팅
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatPollRef = useRef<NodeJS.Timeout | null>(null);
  const lastChatIdRef = useRef(0);

  // 안건/투표
  const [selectedAgendaId, setSelectedAgendaId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"agendas" | "participants">("agendas");

  // 참석자 패널
  const [showParticipants, setShowParticipants] = useState(false);

  const getToken = () => localStorage.getItem("accessToken") || localStorage.getItem("token");

  const isAdmin = user?.role === "ADMIN";
  const isCommittee = user?.role === "COMMITTEE_MEMBER";
  const canVote = isAdmin || isCommittee;
  const meeting = roomData?.meeting;
  const isInProgress = meeting?.status === "in_progress";
  const isCompleted = meeting?.status === "completed";

  /* ────────── 데이터 로드 ────────── */
  const fetchRoomData = useCallback(async () => {
    try {
      const token = getToken();
      if (!token) { router.push("/auth/login"); return; }

      const res = await fetch(`/api/meeting-room/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("회의방 데이터를 불러올 수 없습니다.");
      const data: RoomData = await res.json();
      setRoomData(data);
      setChatMessages(data.chatMessages);
      if (data.chatMessages.length > 0) {
        lastChatIdRef.current = data.chatMessages[data.chatMessages.length - 1].id;
      }
      if (!selectedAgendaId && data.agendas.length > 0) {
        setSelectedAgendaId(data.agendas[0].id);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [meetingId, router, selectedAgendaId]);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) setUser(JSON.parse(userStr));
    fetchRoomData();
  }, [fetchRoomData]);

  /* ────────── 채팅 폴링 ────────── */
  useEffect(() => {
    if (!meetingId || isCompleted) return;

    const pollChat = async () => {
      try {
        const token = getToken();
        if (!token) return;
        const afterParam = lastChatIdRef.current > 0 ? `?afterId=${lastChatIdRef.current}` : "";
        const res = await fetch(`/api/meeting-room/${meetingId}/chat${afterParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const newMsgs: ChatMessage[] = await res.json();
          if (newMsgs.length > 0) {
            setChatMessages((prev) => [...prev, ...newMsgs]);
            lastChatIdRef.current = newMsgs[newMsgs.length - 1].id;
          }
        }
      } catch {}
    };

    chatPollRef.current = setInterval(pollChat, 3000);
    return () => { if (chatPollRef.current) clearInterval(chatPollRef.current); };
  }, [meetingId, isCompleted]);

  // 채팅 자동 스크롤
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  /* ────────── 채팅 전송 ────────── */
  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    try {
      const token = getToken();
      const res = await fetch(`/api/meeting-room/${meetingId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: chatInput.trim() }),
      });
      if (res.ok) {
        const msg: ChatMessage = await res.json();
        setChatMessages((prev) => [...prev, msg]);
        lastChatIdRef.current = msg.id;
        setChatInput("");
      }
    } catch {}
  };

  /* ────────── 채팅 삭제 (관리자) ────────── */
  const handleDeleteChat = async (msgId: number) => {
    if (!confirm("이 메시지를 삭제하시겠습니까?")) return;
    try {
      const token = getToken();
      await fetch(`/api/meeting-room/${meetingId}/chat/${msgId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setChatMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, message: "[삭제된 메시지]", isDeleted: true } : m))
      );
    } catch {}
  };

  /* ────────── 투표 ────────── */
  const handleVote = async (agendaId: number, choice: string) => {
    try {
      const token = getToken();
      const res = await fetch(`/api/meeting-room/${meetingId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agendaId, choice }),
      });
      if (res.ok) {
        fetchRoomData(); // 전체 리프레시
      }
    } catch {}
  };

  /* ────────── 회의 시작/종료 ────────── */
  const handleStartMeeting = async () => {
    try {
      const token = getToken();
      await fetch(`/api/meetings/${meetingId}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchRoomData();
    } catch (err: any) {
      alert(err.message || "회의 시작 중 오류");
    }
  };

  const handleCloseMeeting = async () => {
    if (!confirm("회의를 종료하시겠습니까?")) return;
    try {
      const token = getToken();
      await fetch(`/api/meetings/${meetingId}/close`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchRoomData();
    } catch (err: any) {
      alert(err.message || "회의 종료 중 오류");
    }
  };

  /* ────────── 참석 응답 ────────── */
  const handleAttendance = async (status: string) => {
    try {
      const token = getToken();
      await fetch(`/api/meeting-room/${meetingId}/attendance`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      fetchRoomData();
    } catch {}
  };

  /* ────────── 로딩/에러 ────────── */
  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 16, color: "#64748b" }}>회의방을 불러오는 중...</div>
        </div>
      </div>
    );
  }

  if (error || !roomData) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <p style={{ color: "#ef4444", marginBottom: 16 }}>{error || "회의를 찾을 수 없습니다."}</p>
        <Link href="/meetings" style={{ color: "#3b82f6" }}>← 회의 목록으로</Link>
      </div>
    );
  }

  const selectedAgenda = roomData.agendas.find((a) => a.id === selectedAgendaId);
  const myVoteForSelected = roomData.myVotes.find((v) => v.agendaId === selectedAgendaId);
  const voteSummary = selectedAgendaId ? roomData.voteSummaries[selectedAgendaId] : null;
  const canStartMeeting = isAdmin && (meeting?.status === "open" || meeting?.status === "draft" || meeting?.status === "closed");
  const canCloseMeeting = isAdmin && isInProgress;
  const isVoteLocked = selectedAgenda?.voteNote?.includes("[투표 마감]");
  const myParticipant = roomData.participants.find((p) => p.userId === user?.id);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div style={{ height: "calc(100vh - 72px)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* ─── 헤더 바 ─── */}
      <div
        style={{
          background: isInProgress
            ? "linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)"
            : isCompleted
            ? "linear-gradient(135deg, #4338ca 0%, #6366f1 100%)"
            : "linear-gradient(135deg, #334155 0%, #475569 100%)",
          color: "white",
          padding: "12px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link href={`/meetings/${meetingId}`} style={{ color: "white", opacity: 0.8 }}>
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{meeting?.title}</h1>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>
              {meeting?.committeeName} · {meeting?.scheduledAt ? new Date(meeting.scheduledAt).toLocaleDateString("ko-KR") : ""}
            </div>
          </div>
          <span
            style={{
              padding: "4px 12px",
              background: "rgba(255,255,255,0.2)",
              borderRadius: 16,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {STATUS_LABELS[meeting?.status || ""] || meeting?.status}
          </span>
          {isInProgress && (
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, opacity: 0.85 }}>
              <span style={{ width: 8, height: 8, background: "#4ade80", borderRadius: "50%", animation: "pulse 2s infinite" }} />
              라이브
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {/* 참석 응답 (위원) */}
          {myParticipant && !isAdmin && (
            <div style={{ display: "flex", gap: 4 }}>
              <button
                onClick={() => handleAttendance("accepted")}
                style={{
                  padding: "6px 12px",
                  background: myParticipant.attendanceStatus === "accepted" ? "#22c55e" : "rgba(255,255,255,0.15)",
                  border: "none",
                  borderRadius: 6,
                  color: "white",
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Check size={14} />참석
              </button>
              <button
                onClick={() => handleAttendance("declined")}
                style={{
                  padding: "6px 12px",
                  background: myParticipant.attendanceStatus === "declined" ? "#ef4444" : "rgba(255,255,255,0.15)",
                  border: "none",
                  borderRadius: 6,
                  color: "white",
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <X size={14} />불참
              </button>
            </div>
          )}

          {/* 참석자 토글 */}
          <button
            onClick={() => setShowParticipants(!showParticipants)}
            style={{
              padding: "6px 12px",
              background: "rgba(255,255,255,0.15)",
              border: "none",
              borderRadius: 6,
              color: "white",
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Users size={14} />
            {roomData.participants.length}명
          </button>

          {/* 회의 컨트롤 (관리자) */}
          {canStartMeeting && (
            <button onClick={handleStartMeeting} style={{
              padding: "6px 16px", background: "#22c55e", border: "none", borderRadius: 6,
              color: "white", fontSize: 13, fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 4,
            }}>
              <Play size={14} />회의 시작
            </button>
          )}
          {canCloseMeeting && (
            <button onClick={handleCloseMeeting} style={{
              padding: "6px 16px", background: "#ef4444", border: "none", borderRadius: 6,
              color: "white", fontSize: 13, fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 4,
            }}>
              <Square size={14} />회의 종료
            </button>
          )}
        </div>
      </div>

      {/* ─── 참석자 패널 (토글) ─── */}
      {showParticipants && (
        <div style={{
          background: "#f8fafc", borderBottom: "1px solid #e2e8f0",
          padding: "12px 24px", display: "flex", flexWrap: "wrap", gap: 8, flexShrink: 0,
        }}>
          {roomData.participants.map((p) => (
            <div key={p.id} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "4px 12px",
              background: p.attendanceStatus === "accepted" ? "#dcfce7" : p.attendanceStatus === "declined" ? "#fee2e2" : "#f3f4f6",
              borderRadius: 20, fontSize: 12,
            }}>
              <span style={{ fontWeight: 500 }}>{p.userName}</span>
              <span style={{ color: "#64748b", fontSize: 11 }}>
                {p.role === "chair" ? "의장" : p.role === "observer" ? "참관" : "위원"}
              </span>
              {p.attendanceStatus === "accepted" && <Check size={12} color="#16a34a" />}
              {p.attendanceStatus === "declined" && <X size={12} color="#dc2626" />}
              {p.attendanceStatus === "pending" && <Clock size={12} color="#64748b" />}
            </div>
          ))}
        </div>
      )}

      {/* ─── 메인 3패널 레이아웃 ─── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* ─── 좌측: 안건 패널 ─── */}
        <div style={{ width: 320, borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid #e2e8f0", background: "#f8fafc" }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0, color: "#1e293b" }}>
              안건 목록 ({roomData.agendas.length})
            </h3>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {roomData.agendas.map((agenda) => {
              const isSelected = selectedAgendaId === agenda.id;
              const myVote = roomData.myVotes.find((v) => v.agendaId === agenda.id);
              const summary = roomData.voteSummaries[agenda.id];

              return (
                <button
                  key={agenda.id}
                  onClick={() => setSelectedAgendaId(agenda.id)}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    background: isSelected ? "#eff6ff" : "transparent",
                    border: "none",
                    borderBottom: "1px solid #f1f5f9",
                    borderLeft: isSelected ? "3px solid #3b82f6" : "3px solid transparent",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: isSelected ? "#1e40af" : "#1e293b", marginBottom: 4 }}>
                    {agenda.orderNum}. {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {myVote && (
                      <span style={{
                        fontSize: 10, padding: "2px 6px", borderRadius: 4, fontWeight: 600,
                        background: myVote.choice === "approve" ? "#dcfce7" : myVote.choice === "reject" ? "#fee2e2" : "#f3f4f6",
                        color: myVote.choice === "approve" ? "#166534" : myVote.choice === "reject" ? "#991b1b" : "#374151",
                      }}>
                        {myVote.choice === "approve" ? "찬성" : myVote.choice === "reject" ? "반대" : "기권"}
                      </span>
                    )}
                    {summary && (
                      <span style={{ fontSize: 10, color: "#64748b" }}>
                        투표 {summary.total}명
                      </span>
                    )}
                    {agenda.voteNote?.includes("[투표 마감]") && (
                      <Lock size={10} color="#64748b" />
                    )}
                  </div>
                  {agenda.departmentName && (
                    <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                      {agenda.departmentName}
                    </div>
                  )}
                </button>
              );
            })}
            {roomData.agendas.length === 0 && (
              <div style={{ padding: 24, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                등록된 안건이 없습니다.
              </div>
            )}
          </div>
        </div>

        {/* ─── 중앙: 안건 상세 + Zoom + 투표 ─── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Zoom 영역 */}
          {meeting?.zoomLink && (
            <div style={{
              padding: "12px 20px",
              background: "linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)",
              display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "white" }}>
                <Video size={18} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>Zoom 회의</span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <a
                  href={meeting.zoomLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    padding: "6px 16px",
                    background: "rgba(255,255,255,0.2)",
                    color: "white",
                    borderRadius: 6,
                    textDecoration: "none",
                    fontSize: 13,
                    fontWeight: 500,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <ExternalLink size={14} />
                  Zoom 참여
                </a>
                <button
                  onClick={() => { navigator.clipboard.writeText(meeting.zoomLink!); alert("링크가 복사되었습니다."); }}
                  style={{
                    padding: "6px 12px", background: "rgba(255,255,255,0.1)", border: "none",
                    borderRadius: 6, color: "white", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, fontSize: 12,
                  }}
                >
                  <Copy size={14} />복사
                </button>
              </div>
            </div>
          )}

          {/* 안건 상세 영역 */}
          <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
            {selectedAgenda ? (
              <div>
                {/* 안건 제목 */}
                <div style={{ marginBottom: 20 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700, color: "#1e293b", margin: 0 }}>
                    {selectedAgenda.orderNum}. {formatAgendaTitleLine(selectedAgenda.title, selectedAgenda.handlingDepartments)}
                  </h2>
                  <div style={{ display: "flex", gap: 12, marginTop: 8, fontSize: 12, color: "#94a3b8" }}>
                    {selectedAgenda.departmentName && <span>부서: {selectedAgenda.departmentName}</span>}
                    {selectedAgenda.createdByName && <span>작성자: {selectedAgenda.createdByName}</span>}
                  </div>
                </div>

                {/* PDF 다운로드 */}
                {selectedAgenda.pdfPath && (
                  <div style={{
                    padding: "12px 16px", background: "#fffbeb", border: "1px solid #fde68a",
                    borderRadius: 8, marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <FileText size={18} color="#f59e0b" />
                      <span style={{ fontSize: 13, fontWeight: 500 }}>첨부 자료</span>
                    </div>
                    <a
                      href={`/api/agenda-items/${selectedAgenda.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: "6px 14px", background: "#f59e0b", color: "white",
                        borderRadius: 6, textDecoration: "none", fontSize: 12, fontWeight: 600,
                        display: "flex", alignItems: "center", gap: 4,
                      }}
                    >
                      <Download size={14} />PDF 보기
                    </a>
                  </div>
                )}

                {/* 투표 영역 */}
                <div style={{
                  background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>투표</h3>
                    {isVoteLocked && (
                      <span style={{ fontSize: 12, color: "#dc2626", display: "flex", alignItems: "center", gap: 4 }}>
                        <Lock size={14} />투표 마감
                      </span>
                    )}
                  </div>

                  {/* 투표 집계 */}
                  {voteSummary && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16 }}>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 8, border: "1px solid #dcfce7" }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#16a34a" }}>{voteSummary.approve}</div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>찬성</div>
                      </div>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 8, border: "1px solid #fee2e2" }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#dc2626" }}>{voteSummary.reject}</div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>반대</div>
                      </div>
                      <div style={{ textAlign: "center", padding: 12, background: "white", borderRadius: 8, border: "1px solid #f3f4f6" }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: "#64748b" }}>{voteSummary.abstain}</div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>기권</div>
                      </div>
                    </div>
                  )}

                  {/* 내 투표 버튼 (위원/관리자, 진행 중일 때만) */}
                  {canVote && isInProgress && !isVoteLocked && (
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: "#374151", marginBottom: 8 }}>
                        {myVoteForSelected ? "투표 변경" : "투표하기"}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        {[
                          { choice: "approve", label: "찬성", icon: ThumbsUp, color: "#16a34a", bg: "#dcfce7" },
                          { choice: "reject", label: "반대", icon: ThumbsDown, color: "#dc2626", bg: "#fee2e2" },
                          { choice: "abstain", label: "기권", icon: Minus, color: "#64748b", bg: "#f3f4f6" },
                        ].map(({ choice, label, icon: Icon, color, bg }) => {
                          const isMyChoice = myVoteForSelected?.choice === choice;
                          return (
                            <button
                              key={choice}
                              onClick={() => handleVote(selectedAgendaId!, choice)}
                              style={{
                                flex: 1,
                                padding: "12px 16px",
                                background: isMyChoice ? bg : "white",
                                border: isMyChoice ? `2px solid ${color}` : "1px solid #e2e8f0",
                                borderRadius: 8,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 6,
                                fontWeight: isMyChoice ? 700 : 500,
                                color: isMyChoice ? color : "#374151",
                                fontSize: 14,
                                transition: "all 0.15s",
                              }}
                            >
                              <Icon size={16} />
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 투표 마감/재개 (관리자) */}
                  {isAdmin && isInProgress && selectedAgendaId && (
                    <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
                      <button
                        onClick={async () => {
                          const token = getToken();
                          const action = isVoteLocked ? "unlock" : "lock";
                          await fetch(`/api/meeting-room/${meetingId}/votes/${selectedAgendaId}/${action}`, {
                            method: "POST",
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          fetchRoomData();
                        }}
                        style={{
                          padding: "6px 14px",
                          background: isVoteLocked ? "#f0fdf4" : "#fef2f2",
                          border: `1px solid ${isVoteLocked ? "#bbf7d0" : "#fecaca"}`,
                          borderRadius: 6,
                          color: isVoteLocked ? "#166534" : "#991b1b",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {isVoteLocked ? <Unlock size={14} /> : <Lock size={14} />}
                        {isVoteLocked ? "투표 재개" : "투표 마감"}
                      </button>
                    </div>
                  )}

                  {/* 완료 상태 메시지 */}
                  {isCompleted && (
                    <div style={{ textAlign: "center", padding: 16, color: "#64748b", fontSize: 13 }}>
                      회의가 종료되었습니다. 투표가 마감되었습니다.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                <FileText size={48} color="#d1d5db" style={{ marginBottom: 12 }} />
                <p style={{ fontSize: 14 }}>좌측에서 안건을 선택하세요.</p>
              </div>
            )}
          </div>
        </div>

        {/* ─── 우측: 채팅 패널 ─── */}
        <div style={{
          width: 340,
          borderLeft: "1px solid #e2e8f0",
          display: "flex",
          flexDirection: "column",
          background: "#fff",
          flexShrink: 0,
        }}>
          <div style={{
            padding: "12px 16px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}>
            <MessageSquare size={16} color="#3b82f6" />
            <h3 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>채팅</h3>
            <span style={{ fontSize: 11, color: "#94a3b8" }}>
              {chatMessages.length}개 메시지
            </span>
          </div>

          {/* 채팅 메시지 목록 */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px" }}>
            {chatMessages.map((msg) => {
              const isMe = msg.userId === user?.id;
              return (
                <div key={msg.id} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
                    <span style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isMe ? "#3b82f6" : "#374151",
                    }}>
                      {msg.userName}
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ fontSize: 10, color: "#94a3b8" }}>{formatTime(msg.createdAt)}</span>
                      {isAdmin && !msg.isDeleted && (
                        <button
                          onClick={() => handleDeleteChat(msg.id)}
                          style={{
                            background: "none", border: "none", cursor: "pointer",
                            padding: 2, opacity: 0.5,
                          }}
                          title="메시지 삭제"
                        >
                          <Trash2 size={12} color="#ef4444" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{
                    fontSize: 13,
                    color: msg.isDeleted ? "#94a3b8" : "#1e293b",
                    fontStyle: msg.isDeleted ? "italic" : "normal",
                    background: isMe ? "#eff6ff" : "#f8fafc",
                    padding: "8px 12px",
                    borderRadius: 8,
                    lineHeight: 1.5,
                  }}>
                    {msg.message}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
            {chatMessages.length === 0 && (
              <div style={{ textAlign: "center", padding: 24, color: "#94a3b8", fontSize: 13 }}>
                아직 채팅 메시지가 없습니다.
              </div>
            )}
          </div>

          {/* 채팅 입력 */}
          {!isCompleted && (
            <div style={{
              padding: "12px 16px",
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              gap: 8,
            }}>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendChat(); } }}
                placeholder="메시지를 입력하세요..."
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontSize: 13,
                  outline: "none",
                }}
              />
              <button
                onClick={handleSendChat}
                disabled={!chatInput.trim()}
                style={{
                  padding: "8px 14px",
                  background: chatInput.trim() ? "#3b82f6" : "#e2e8f0",
                  border: "none",
                  borderRadius: 8,
                  color: chatInput.trim() ? "white" : "#94a3b8",
                  cursor: chatInput.trim() ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <Send size={16} />
              </button>
            </div>
          )}
          {isCompleted && (
            <div style={{ padding: "12px 16px", borderTop: "1px solid #e2e8f0", textAlign: "center", color: "#94a3b8", fontSize: 12 }}>
              회의가 종료되어 채팅이 비활성화되었습니다.
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Video,
  ExternalLink,
  Users,
  Calendar,
  Clock,
  Play,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Wifi,
  WifiOff,
} from "lucide-react";

interface Participant {
  id: number;
  userId: number;
  userName: string;
  role: string;
  attendanceStatus: string;
}

interface Meeting {
  id: number;
  title: string;
  committeeName?: string;
  scheduledAt: string;
  location?: string;
  zoomLink?: string;
  agendaDeadline: string;
  status: string;
  description?: string;
  participants?: Participant[];
  createdByName?: string;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; icon: any }
> = {
  draft: { label: "준비중", color: "#64748b", bg: "#f1f5f9", icon: Clock },
  open: { label: "안건접수중", color: "#f59e0b", bg: "#fffbeb", icon: AlertCircle },
  closed: { label: "안건마감", color: "#f97316", bg: "#fff7ed", icon: Clock },
  in_progress: { label: "진행중", color: "#22c55e", bg: "#f0fdf4", icon: Play },
  completed: { label: "종료", color: "#6366f1", bg: "#eef2ff", icon: CheckCircle },
  cancelled: { label: "취소", color: "#ef4444", bg: "#fef2f2", icon: AlertCircle },
};

export default function OnlineMeetingsPage() {
  const router = useRouter();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [filter, setFilter] = useState<"all" | "active" | "upcoming" | "past">("all");

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) setUser(JSON.parse(userStr));
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const res = await fetch("/api/meetings", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("회의 목록 조회 실패");
      const data = await res.json();
      setMeetings(Array.isArray(data) ? data : data.data || []);
    } catch {
      setMeetings([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  };

  const filtered = meetings.filter((m) => {
    if (filter === "active") return m.status === "in_progress";
    if (filter === "upcoming") return ["draft", "open", "closed"].includes(m.status);
    if (filter === "past") return ["completed", "cancelled"].includes(m.status);
    return true;
  });

  const activeCount = meetings.filter((m) => m.status === "in_progress").length;
  const upcomingCount = meetings.filter((m) => ["draft", "open", "closed"].includes(m.status)).length;

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#64748b" }}>로딩 중...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px 32px", maxWidth: 1200, margin: "0 auto" }}>
      {/* 헤더 */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: "linear-gradient(135deg, #3b82f6, #2563eb)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Video size={22} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0, color: "#1e293b" }}>
              온라인 회의
            </h1>
            <p style={{ fontSize: 14, color: "#64748b", margin: 0 }}>
              회의방에 입장하여 Zoom, 안건 심의, 투표, 채팅을 진행합니다.
            </p>
          </div>
        </div>
      </div>

      {/* 상태 요약 카드 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
        <div style={{
          background: "white", borderRadius: 12, padding: "16px 20px",
          border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: 14,
        }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: "#f0fdf4",
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Wifi size={20} color="#22c55e" />
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#1e293b" }}>{activeCount}</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>진행중인 회의</div>
          </div>
        </div>
        <div style={{
          background: "white", borderRadius: 12, padding: "16px 20px",
          border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: 14,
        }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: "#fffbeb",
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Calendar size={20} color="#f59e0b" />
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#1e293b" }}>{upcomingCount}</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>예정된 회의</div>
          </div>
        </div>
        <div style={{
          background: "white", borderRadius: 12, padding: "16px 20px",
          border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: 14,
        }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: "#f1f5f9",
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CheckCircle size={20} color="#6366f1" />
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#1e293b" }}>{meetings.length}</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>전체 회의</div>
          </div>
        </div>
      </div>

      {/* 필터 탭 */}
      <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
        {[
          { key: "all", label: "전체" },
          { key: "active", label: `진행중 (${activeCount})` },
          { key: "upcoming", label: `예정 (${upcomingCount})` },
          { key: "past", label: "종료" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            style={{
              padding: "8px 18px",
              borderRadius: 8,
              border: filter === tab.key ? "1px solid #3b82f6" : "1px solid #e2e8f0",
              background: filter === tab.key ? "#eff6ff" : "white",
              color: filter === tab.key ? "#2563eb" : "#64748b",
              fontSize: 13,
              fontWeight: filter === tab.key ? 600 : 500,
              cursor: "pointer",
              transition: "all 0.15s",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 회의 목록 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {filtered.length === 0 && (
          <div style={{
            textAlign: "center", padding: 60, background: "white",
            borderRadius: 12, border: "1px solid #e2e8f0",
          }}>
            <WifiOff size={40} color="#d1d5db" style={{ marginBottom: 12 }} />
            <p style={{ fontSize: 15, color: "#64748b", margin: 0 }}>
              {filter === "active" ? "현재 진행중인 회의가 없습니다." : "회의가 없습니다."}
            </p>
          </div>
        )}

        {filtered.map((meeting) => {
          const statusCfg = STATUS_CONFIG[meeting.status] || STATUS_CONFIG.draft;
          const StatusIcon = statusCfg.icon;
          const isLive = meeting.status === "in_progress";
          const participantCount = meeting.participants?.length || 0;
          const acceptedCount = meeting.participants?.filter((p) => p.attendanceStatus === "accepted").length || 0;

          return (
            <div
              key={meeting.id}
              style={{
                background: "white",
                borderRadius: 12,
                border: isLive ? "2px solid #22c55e" : "1px solid #e2e8f0",
                padding: "20px 24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                transition: "all 0.2s",
                boxShadow: isLive ? "0 0 0 4px rgba(34, 197, 94, 0.1)" : "0 1px 3px rgba(0,0,0,0.04)",
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  {/* 라이브 인디케이터 */}
                  {isLive && (
                    <span style={{
                      display: "flex", alignItems: "center", gap: 4,
                      padding: "3px 10px", background: "#f0fdf4",
                      border: "1px solid #bbf7d0", borderRadius: 20,
                      fontSize: 11, fontWeight: 700, color: "#16a34a",
                    }}>
                      <span style={{
                        width: 6, height: 6, borderRadius: "50%",
                        background: "#22c55e", animation: "pulse 2s infinite",
                      }} />
                      LIVE
                    </span>
                  )}
                  {!isLive && (
                    <span style={{
                      display: "flex", alignItems: "center", gap: 4,
                      padding: "3px 10px", background: statusCfg.bg,
                      borderRadius: 20, fontSize: 11, fontWeight: 600,
                      color: statusCfg.color,
                    }}>
                      <StatusIcon size={12} />
                      {statusCfg.label}
                    </span>
                  )}
                  {meeting.committeeName && (
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>{meeting.committeeName}</span>
                  )}
                </div>

                <h3 style={{ fontSize: 16, fontWeight: 600, color: "#1e293b", margin: "0 0 6px 0" }}>
                  {meeting.title}
                </h3>

                <div style={{ display: "flex", gap: 16, fontSize: 12, color: "#64748b" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Calendar size={13} />
                    {formatDate(meeting.scheduledAt)} {formatTime(meeting.scheduledAt)}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Users size={13} />
                    참석자 {acceptedCount}/{participantCount}명
                  </span>
                  {meeting.zoomLink && (
                    <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#3b82f6" }}>
                      <Video size={13} />
                      Zoom
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, marginLeft: 16, flexShrink: 0 }}>
                {meeting.zoomLink && (
                  <a
                    href={meeting.zoomLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "8px 14px",
                      background: "#f0f9ff",
                      border: "1px solid #bae6fd",
                      borderRadius: 8,
                      textDecoration: "none",
                      fontSize: 13,
                      fontWeight: 500,
                      color: "#0369a1",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <ExternalLink size={14} />
                    Zoom
                  </a>
                )}
                <Link
                  href={`/meetings/${meeting.id}/room`}
                  style={{
                    padding: "8px 18px",
                    background: isLive
                      ? "linear-gradient(135deg, #22c55e 0%, #16a34a 100%)"
                      : "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                    borderRadius: 8,
                    textDecoration: "none",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "white",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    boxShadow: isLive ? "0 2px 8px rgba(34, 197, 94, 0.35)" : "0 2px 8px rgba(59, 130, 246, 0.25)",
                  }}
                >
                  회의방 입장
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}

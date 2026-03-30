"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import { dedupeDraftAgendasForDashboard } from "@/lib/dedupe-draft-agendas";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  department?: { name: string };
}

interface Agenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  status: string;
  meeting?: {
    id: number;
    title: string;
  };
  createdAt: string;
  updatedAt?: string;
  amendmentOfId?: number | null;
  rejectionReason?: string;
}

interface Meeting {
  id: number;
  title: string;
  scheduledAt: string;
  status: string;
  committee?: {
    name: string;
  };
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

const MEETING_STATUS_LABELS: Record<string, string> = {
  draft: "작성중",
  open: "안건제출 가능",
  closed: "안건마감",
  in_progress: "진행중",
  completed: "완료",
  cancelled: "취소",
};

export default function MyPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // SSR 환경에서 window 객체 접근 방지
      if (typeof window === "undefined") {
        return;
      }

      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const userDataStr = localStorage.getItem("user");

      if (!token || !userDataStr) {
        router.push("/auth/login");
        return;
      }

      let userData;
      try {
        userData = JSON.parse(userDataStr);
      } catch (parseError) {
        console.error("사용자 데이터 파싱 실패:", parseError);
        router.push("/auth/login");
        return;
      }

      if (!userData || typeof userData !== "object") {
        router.push("/auth/login");
        return;
      }

      setUser(userData);

      // USER: 내가 제출한 안건 조회
      if (userData.role === "USER" || userData.role === "ADMIN") {
        try {
          const agendasRes = await fetch(
            "/api/agenda-items",
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (agendasRes.ok) {
            const agendasData = await agendasRes.json();
            const items = agendasData?.items || agendasData || [];
            const arr = Array.isArray(items) ? items : [];
            setAgendas(dedupeDraftAgendasForDashboard(arr));
          }
        } catch (agendaError) {
          console.error("안건 조회 실패:", agendaError);
          setAgendas([]);
        }
      }

      // COMMITTEE_MEMBER: 참석한 회의 조회
      if (userData.role === "COMMITTEE_MEMBER" || userData.role === "ADMIN") {
        try {
          const meetingsRes = await fetch(
            "/api/meetings",
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (meetingsRes.ok) {
            const meetingsData = await meetingsRes.json();
            // 배열인지 확인
            setMeetings(Array.isArray(meetingsData) ? meetingsData : []);
          }
        } catch (meetingError) {
          console.error("회의 조회 실패:", meetingError);
          setMeetings([]);
        }
      }
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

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
          <h1
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: "var(--su-text)",
              margin: 0,
              marginBottom: 8,
            }}
          >
            마이페이지
          </h1>
          <p
            style={{
              fontSize: 14,
              color: "var(--su-text-muted)",
              margin: 0,
            }}
          >
            내 정보와 활동 내역을 확인하세요
          </p>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1200, margin: "32px auto", padding: "0 32px" }}>
        {/* 프로필 */}
        <div
          style={{
            background: "var(--su-card-bg)",
            border: "1px solid var(--su-border)",
            borderRadius: 12,
            padding: 24,
            marginBottom: 24,
          }}
        >
          <h2
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: "var(--su-text)",
              margin: 0,
              marginBottom: 16,
            }}
          >
            내 정보
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
            <div>
              <p style={{ fontSize: 13, color: "var(--su-text-muted)", margin: 0, marginBottom: 4 }}>
                이름
              </p>
              <p style={{ fontSize: 15, fontWeight: 500, color: "var(--su-text)", margin: 0 }}>
                {user.name}
              </p>
            </div>
            <div>
              <p style={{ fontSize: 13, color: "var(--su-text-muted)", margin: 0, marginBottom: 4 }}>
                이메일
              </p>
              <p style={{ fontSize: 15, fontWeight: 500, color: "var(--su-text)", margin: 0 }}>
                {user.email}
              </p>
            </div>
            <div>
              <p style={{ fontSize: 13, color: "var(--su-text-muted)", margin: 0, marginBottom: 4 }}>
                역할
              </p>
              <p style={{ fontSize: 15, fontWeight: 500, color: "var(--su-text)", margin: 0 }}>
                {user.role === "USER" && "안건 작성자"}
                {user.role === "COMMITTEE_MEMBER" && "위원회 위원"}
                {user.role === "ADMIN" && "시스템 관리자"}
              </p>
            </div>
            {user.department && (
              <div>
                <p style={{ fontSize: 13, color: "var(--su-text-muted)", margin: 0, marginBottom: 4 }}>
                  부서
                </p>
                <p style={{ fontSize: 15, fontWeight: 500, color: "var(--su-text)", margin: 0 }}>
                  {user.department.name}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* USER: 내가 제출한 안건 */}
        {(user.role === "USER" || user.role === "ADMIN") && (
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 24,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h2
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  color: "var(--su-text)",
                  margin: 0,
                }}
              >
                내가 제출한 안건 ({agendas.length}개)
              </h2>
              <Link
                href="/agenda/new"
                style={{
                  padding: "8px 16px",
                  background: "var(--su-primary)",
                  color: "white",
                  borderRadius: 6,
                  fontSize: 14,
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                + 새 안건 작성
              </Link>
            </div>

            {agendas.length === 0 ? (
              <p style={{ fontSize: 14, color: "var(--su-text-muted)", textAlign: "center", padding: 32 }}>
                아직 작성한 안건이 없습니다.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {agendas.map((agenda) => (
                  <Link
                    key={agenda.id}
                    href={`/agenda/${agenda.id}`}
                    style={{
                      padding: 16,
                      background: "var(--su-bg)",
                      border: "1px solid var(--su-border)",
                      borderRadius: 8,
                      textDecoration: "none",
                      display: "block",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <h3
                          style={{
                            fontSize: 16,
                            fontWeight: 500,
                            color: "var(--su-text)",
                            margin: 0,
                            marginBottom: 4,
                          }}
                        >
                          {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                        </h3>
                        {agenda.meeting && (
                          <p
                            style={{
                              fontSize: 13,
                              color: "var(--su-text-muted)",
                              margin: 0,
                            }}
                          >
                            회의: {agenda.meeting.title}
                          </p>
                        )}
                      </div>
                      <div
                        style={{
                          padding: "4px 12px",
                          background: (STATUS_COLORS[agenda.status] || "#9E9E9E") + "20",
                          color: STATUS_COLORS[agenda.status] || "#9E9E9E",
                          borderRadius: 12,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {STATUS_LABELS[agenda.status] || agenda.status || "알 수 없음"}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--su-text-muted)" }}>
                      <span>
                        제출일: {new Date(agenda.createdAt).toLocaleDateString("ko-KR")}
                      </span>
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
                        <p
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#C33",
                            margin: 0,
                            marginBottom: 4,
                          }}
                        >
                          {agenda.status === "rejected" ? "반려 사유" : "수정 요청 사유"}
                        </p>
                        <p style={{ fontSize: 13, color: "#C33", margin: 0 }}>
                          {agenda.rejectionReason}
                        </p>
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COMMITTEE_MEMBER: 참석한 회의 */}
        {(user.role === "COMMITTEE_MEMBER" || user.role === "ADMIN") && (
          <div
            style={{
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 12,
              padding: 24,
            }}
          >
            <h2
              style={{
                fontSize: 20,
                fontWeight: 600,
                color: "var(--su-text)",
                margin: 0,
                marginBottom: 16,
              }}
            >
              참석 회의 ({meetings.length}개)
            </h2>

            {meetings.length === 0 ? (
              <p style={{ fontSize: 14, color: "var(--su-text-muted)", textAlign: "center", padding: 32 }}>
                참석 예정인 회의가 없습니다.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {meetings.map((meeting) => (
                  <Link
                    key={meeting.id}
                    href={`/meetings/${meeting.id}`}
                    style={{
                      padding: 16,
                      background: "var(--su-bg)",
                      border: "1px solid var(--su-border)",
                      borderRadius: 8,
                      textDecoration: "none",
                      display: "block",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <h3
                          style={{
                            fontSize: 16,
                            fontWeight: 500,
                            color: "var(--su-text)",
                            margin: 0,
                            marginBottom: 4,
                          }}
                        >
                          {meeting.title}
                        </h3>
                        <p
                          style={{
                            fontSize: 13,
                            color: "var(--su-text-muted)",
                            margin: 0,
                          }}
                        >
                          {meeting.committee?.name}
                        </p>
                      </div>
                      <div
                        style={{
                          padding: "4px 12px",
                          background: "#4CAF5020",
                          color: "#4CAF50",
                          borderRadius: 12,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {MEETING_STATUS_LABELS[meeting.status] || meeting.status || "알 수 없음"}
                      </div>
                    </div>
                    <p
                      style={{
                        fontSize: 13,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginTop: 8,
                      }}
                    >
                      {new Date(meeting.scheduledAt).toLocaleString("ko-KR")}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

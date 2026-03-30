"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  FileText,
  Clock,
  TrendingUp,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Bell,
  Edit3,
  ArrowRight,
  Users,
  Building2,
  ClipboardList,
} from "lucide-react";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import {
  agendaUpdatedMs,
  dedupeDraftAgendasForDashboard,
} from "@/lib/dedupe-draft-agendas";
import { DashboardMonthCalendar } from "@/components/dashboard/dashboard-month-calendar";
import {
  UserAgendaDetailTable,
  AGENDA_STATUS_LABELS,
  type DashboardAgendaItem,
} from "@/components/dashboard/user-agenda-detail-table";
import { AdminMeetingsAgendaAccordion } from "@/components/dashboard/admin-meetings-agenda-accordion";

/** 대시보드 우측 안건 타일에 표시할 최대 행 수 */
const DASHBOARD_AGENDA_TILE_MAX = 2;

interface Meeting {
  id: number;
  title: string;
  scheduledAt: string | null;
  status: string;
  committeeName?: string;
  agendaDeadline: string | null;
}

interface AgendaStats {
  draft: number;
  submitted: number;
  approved: number;
  rejected: number;
  changes_requested: number;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "작성중",
  open: "안건제출 가능",
  closed: "안건마감",
  in_progress: "진행중",
  completed: "완료",
  cancelled: "취소",
};

function DashboardPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const startOrContinueAmendment = useCallback(
    async (originalId: number) => {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }
      try {
        const res = await fetch(`/api/agenda-items/${originalId}/amendment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          alert(j.message || "수정결의를 시작할 수 없습니다.");
          return;
        }
        const data = await res.json();
        router.push(`/agenda/amend/${data.id}`);
      } catch {
        alert("수정결의를 시작할 수 없습니다.");
      }
    },
    [router]
  );
  const [user, setUser] = useState<any>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  /** 내 안건 전체 (통계·바로가기·목록용 — API 목록 전부) */
  const [allMyAgendas, setAllMyAgendas] = useState<DashboardAgendaItem[]>([]);
  const [agendaStats, setAgendaStats] = useState<AgendaStats>({
    draft: 0,
    submitted: 0,
    approved: 0,
    rejected: 0,
    changes_requested: 0,
  });
  /** 원안건 ID → 수정결의 초안 ID */
  const [amendmentDraftByOriginal, setAmendmentDraftByOriginal] = useState<
    Record<number, number | null>
  >({});
  const [loading, setLoading] = useState(true);
  // 관리자 전용 통계
  const [adminStats, setAdminStats] = useState({
    totalUsers: 0,
    totalCommittees: 0,
    pendingAgendas: 0,
  });

   
  // 캘린더 상태
  const [currentDate, setCurrentDate] = useState(new Date());
  /** 달력에서 클릭한 일(현재 월 기준), 월 이동 시 초기화 */
  const [pickedDay, setPickedDay] = useState<number | null>(null);

  const focusMeetingRaw = searchParams.get("focusMeeting");
  const focusMeetingId =
    focusMeetingRaw && /^\d+$/.test(focusMeetingRaw)
      ? Number(focusMeetingRaw)
      : null;

  useEffect(() => {
    setPickedDay(null);
  }, [currentDate.getFullYear(), currentDate.getMonth()]);

  useEffect(() => {
    if (loading || focusMeetingId == null || !Number.isFinite(focusMeetingId)) return;
    const t = window.setTimeout(() => {
      document
        .getElementById("agenda-section-in-progress")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [loading, focusMeetingId]);

  useEffect(() => {
    const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
    const userDataStr = localStorage.getItem("user");

    if (!token || !userDataStr) {
      router.push("/auth/login");
      return;
    }

    const userData = JSON.parse(userDataStr);
    setUser(userData);
    fetchDashboardData(token, userData.role);
  }, [router]);

  const fetchDashboardData = async (token: string, role?: string) => {
    try {
      const fetchPromises: Promise<Response>[] = [
        fetch("/api/meetings", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/agenda-items?limit=500&page=1", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ];

      // 관리자인 경우 추가 통계 API 호출
      if (role === "ADMIN") {
        fetchPromises.push(
          fetch("/api/users", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/committees", {
            headers: { Authorization: `Bearer ${token}` },
          })
        );
      }

      const responses = await Promise.all(fetchPromises);
      const [meetingsRes, agendasRes] = responses;

      // 관리자 통계 처리
      if (role === "ADMIN" && responses.length >= 4) {
        const [, , usersRes, committeesRes] = responses;
        const usersData = usersRes.ok ? await usersRes.json() : [];
        const committeesData = committeesRes.ok ? await committeesRes.json() : [];
        setAdminStats({
          totalUsers: Array.isArray(usersData) ? usersData.length : 0,
          totalCommittees: Array.isArray(committeesData) ? committeesData.length : 0,
          pendingAgendas: 0, // 아래에서 업데이트
        });
      }

      if (meetingsRes.ok) {
        const data = await meetingsRes.json();
        const meetingsArray = Array.isArray(data) ? data : [];
        setMeetings(meetingsArray);

      }

      if (agendasRes.ok) {
        const agendasData = await agendasRes.json();
        const rawItems =
          agendasData.items ??
          agendasData.data ??
          (Array.isArray(agendasData) ? agendasData : []);
        const items = Array.isArray(rawItems) ? rawItems : [];
        const itemsForUi = dedupeDraftAgendasForDashboard(items);
        setAllMyAgendas(itemsForUi);

        const stats: AgendaStats = {
          draft: itemsForUi.filter((a: any) => a.status === "draft").length,
          submitted: itemsForUi.filter((a: any) => a.status === "submitted").length,
          approved: itemsForUi.filter((a: any) => a.status === "approved").length,
          rejected: itemsForUi.filter((a: any) => a.status === "rejected").length,
          changes_requested: itemsForUi.filter((a: any) => a.status === "changes_requested").length,
        };
        setAgendaStats(stats);

        // 관리자용 대기 안건 수 업데이트
        if (role === "ADMIN") {
          setAdminStats((prev) => ({
            ...prev,
            pendingAgendas: stats.submitted,
          }));
        }

        if (role !== "ADMIN") {
          const approvedOriginals = itemsForUi.filter(
            (a: DashboardAgendaItem) =>
              a.status === "approved" &&
              !a.amendmentOfId &&
              a.type !== "file",
          );
          const draftEntries = await Promise.all(
            approvedOriginals.map(async (a: DashboardAgendaItem) => {
              try {
                const dr = await fetch(
                  `/api/agenda-items/${a.id}/amendment-draft`,
                  { headers: { Authorization: `Bearer ${token}` } },
                );
                const j = dr.ok ? await dr.json() : { id: null };
                return [a.id, j.id ?? null] as const;
              } catch {
                return [a.id, null] as const;
              }
            }),
          );
          setAmendmentDraftByOriginal(Object.fromEntries(draftEntries));
        } else {
          setAmendmentDraftByOriginal({});
        }
      }
    } catch (err) {
      console.error("데이터 조회 실패:", err);
    } finally {
      setLoading(false);
    }
  };

  const deleteAgenda = async (id: number): Promise<boolean> => {
    if (!confirm("이 안건을 삭제할까요? 삭제 후에는 복구할 수 없습니다."))
      return false;
    const token =
      localStorage.getItem("accessToken") || localStorage.getItem("token");
    if (!token) return false;
    try {
      const res = await fetch(`/api/agenda-items/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        alert((j as { message?: string }).message || "삭제에 실패했습니다.");
        return false;
      }
      const userDataStr = localStorage.getItem("user");
      const role = userDataStr ? JSON.parse(userDataStr).role : undefined;
      setLoading(true);
      await fetchDashboardData(token, role);
      return true;
    } catch {
      alert("삭제 중 오류가 발생했습니다.");
      return false;
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return "일정 미정";
    const date = new Date(dateStr);
    return date.toLocaleDateString("ko-KR", {
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // 수정요청/반려된 안건
  const pendingRevisionAgendas = allMyAgendas.filter(
    (a) => a.status === "changes_requested" || a.status === "rejected"
  );

  const agendaSortKey = (a: DashboardAgendaItem) => agendaUpdatedMs(a);

  const draftAgendasSorted = [...allMyAgendas]
    .filter((a) => a.status === "draft")
    .sort((a, b) => agendaSortKey(b) - agendaSortKey(a));

  const draftQuickHref =
    draftAgendasSorted.length > 0
      ? `/agenda/${draftAgendasSorted[0].id}/edit`
      : "/agenda/new";

  const IN_PROGRESS = new Set([
    "draft",
    "submitted",
    "changes_requested",
    "rejected",
  ]);

  const inProgressAgendas = [...allMyAgendas]
    .filter((a) => IN_PROGRESS.has(a.status))
    .sort((a, b) => agendaSortKey(b) - agendaSortKey(a));

  const inProgressAgendasForView =
    focusMeetingId != null && Number.isFinite(focusMeetingId)
      ? inProgressAgendas.filter((a) => Number(a.meeting?.id) === focusMeetingId)
      : inProgressAgendas;

  const inProgressAgendasTilePreview = inProgressAgendasForView.slice(
    0,
    DASHBOARD_AGENDA_TILE_MAX,
  );

  const approvedAgendasOnly = [...allMyAgendas]
    .filter((a) => a.status === "approved")
    .sort((a, b) => agendaSortKey(b) - agendaSortKey(a));

  const approvedAgendasTilePreview = approvedAgendasOnly.slice(
    0,
    DASHBOARD_AGENDA_TILE_MAX,
  );

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  const roleLabel =
    user?.role === "ADMIN"
      ? "관리자"
      : user?.role === "COMMITTEE_MEMBER"
        ? "위원"
        : "작성자";

  return (
    <div
      style={{
        background: "var(--su-bg-light)",
        minHeight: "100vh",
      }}
    >
      <header
        style={{
          background: "var(--su-bg-white)",
          borderBottom: "1px solid var(--su-border-light)",
          padding: "12px 16px",
        }}
      >
        <div
          style={{
            maxWidth: "var(--su-max-width)",
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 2,
              }}
            >
              <h1
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  margin: 0,
                  color: "var(--su-text-primary)",
                  letterSpacing: "-0.02em",
                }}
              >
                대시보드
              </h1>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--su-text-muted)",
                  background: "var(--su-bg-soft)",
                  padding: "2px 8px",
                  borderRadius: 6,
                  border: "1px solid var(--su-border-light)",
                }}
              >
                {roleLabel}
              </span>
            </div>
            <p
              style={{
                fontSize: 13,
                color: "var(--su-text-muted)",
                margin: 0,
                lineHeight: 1.45,
              }}
            >
              {user?.name}님, 환영합니다
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {user?.role === "USER" && (
              <Link
                href="/agenda/new"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                  background: "var(--su-primary)",
                  color: "#fff",
                  borderRadius: "var(--su-radius-sm)",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: 13,
                  boxShadow: "var(--su-shadow-sm)",
                }}
              >
                <Plus size={16} strokeWidth={2.25} />
                새 안건
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin/meetings"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                  background: "var(--su-bg-white)",
                  color: "var(--su-primary)",
                  borderRadius: "var(--su-radius-sm)",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: 13,
                  border: "1px solid var(--su-border-default)",
                }}
              >
                <Calendar size={16} strokeWidth={2.25} />
                회의 관리
              </Link>
            )}
            {user?.role === "COMMITTEE_MEMBER" && (
              <Link
                href="/minutes"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 14px",
                  background: "var(--su-bg-white)",
                  color: "var(--su-primary)",
                  borderRadius: "var(--su-radius-sm)",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: 13,
                  border: "1px solid var(--su-border-default)",
                }}
              >
                <FileText size={16} strokeWidth={2.25} />
                회의록
              </Link>
            )}
          </div>
        </div>
      </header>

      <div
        style={{
          maxWidth: "var(--su-max-width)",
          margin: "0 auto",
          padding: "10px 14px 14px",
        }}
      >
        {/* 수정요청/반려 알림 */}
        {pendingRevisionAgendas.length > 0 && (
          <div
            style={{
              background: "var(--su-bg-white)",
              border: "1px solid var(--su-border-default)",
              borderRadius: "var(--su-radius-md)",
              padding: "16px 18px",
              marginBottom: 14,
              boxShadow: "var(--su-shadow-sm)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <Bell size={18} style={{ color: "var(--su-danger)" }} />
              <h3
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--su-text-primary)",
                  margin: 0,
                }}
              >
                수정이 필요한 안건{" "}
                <span style={{ color: "var(--su-text-muted)", fontWeight: 500 }}>
                  ({pendingRevisionAgendas.length}건)
                </span>
              </h3>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {pendingRevisionAgendas.map((agenda) => (
                <Link
                  key={agenda.id}
                  href={`/agenda/${agenda.id}/edit`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 12px",
                    background: "var(--su-bg-light)",
                    borderRadius: "var(--su-radius-sm)",
                    textDecoration: "none",
                    border: "1px solid var(--su-border-light)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <Edit3 size={15} style={{ color: "var(--su-text-muted)", flexShrink: 0 }} />
                    <span
                      style={{
                        fontSize: 13,
                        color: "var(--su-text-secondary)",
                        fontWeight: 500,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                    </span>
                    <span
                      style={{
                        padding: "2px 6px",
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 600,
                        background: AGENDA_STATUS_LABELS[agenda.status]?.bg,
                        color: AGENDA_STATUS_LABELS[agenda.status]?.color,
                        flexShrink: 0,
                      }}
                    >
                      {AGENDA_STATUS_LABELS[agenda.status]?.label}
                    </span>
                  </div>
                  <ArrowRight size={15} style={{ color: "var(--su-text-light)", flexShrink: 0 }} />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 관리자 전용 통계 */}
        {user?.role === "ADMIN" && (
          <div className="dashboard-admin-stats">
            {[
              { label: "등록 사용자", value: adminStats.totalUsers, Icon: Users },
              { label: "위원회", value: adminStats.totalCommittees, Icon: Building2 },
              { label: "검토 대기", value: adminStats.pendingAgendas, Icon: ClipboardList },
            ].map(({ label, value, Icon }) => (
              <div
                key={label}
                style={{
                  background: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-md)",
                  padding: "12px 14px",
                  border: "1px solid var(--su-border-light)",
                  boxShadow: "var(--su-shadow-sm)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginBottom: 4,
                        fontWeight: 500,
                      }}
                    >
                      {label}
                    </p>
                    <p
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "var(--su-text-primary)",
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {value}
                    </p>
                  </div>
                  <Icon size={18} strokeWidth={2} style={{ color: "var(--su-text-light)", flexShrink: 0 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {user?.role !== "ADMIN" && (
        <div className="dashboard-stat-tiles--top">
          <div style={{ marginBottom: 6 }}>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                letterSpacing: "-0.02em",
              }}
            >
              내 안건 현황
            </p>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: 11,
                color: "var(--su-text-muted)",
                lineHeight: 1.45,
              }}
            >
              임시저장·제출·수정·승인 등 상태별 건수
            </p>
          </div>
          <div className="dashboard-stat-tiles">
            <Link
              href={draftQuickHref}
              title={
                agendaStats.draft > 0
                  ? "가장 최근 임시저장 안건 편집으로 이동"
                  : "새 안건 작성"
              }
              style={{ textDecoration: "none", color: "inherit", display: "block" }}
            >
              <div
                style={{
                  background: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-md)",
                  padding: "12px 14px",
                  border: "1px solid var(--su-border-light)",
                  boxShadow: "var(--su-shadow-sm)",
                  height: "100%",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s, border-color 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-md)";
                  e.currentTarget.style.border = "1px solid var(--su-border-default)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-sm)";
                  e.currentTarget.style.border = "1px solid var(--su-border-light)";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginBottom: 3,
                        fontWeight: 500,
                      }}
                    >
                      임시저장 · 작성중
                    </p>
                    <p
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "var(--su-text-primary)",
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {agendaStats.draft}
                    </p>
                  </div>
                  <FileText size={18} style={{ color: "var(--su-text-light)" }} />
                </div>
              </div>
            </Link>

            <Link
              href="#agenda-section-in-progress"
              style={{ textDecoration: "none", color: "inherit", display: "block" }}
            >
              <div
                style={{
                  background: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-md)",
                  padding: "12px 14px",
                  border: "1px solid var(--su-border-light)",
                  boxShadow: "var(--su-shadow-sm)",
                  height: "100%",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s, border-color 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-md)";
                  e.currentTarget.style.border = "1px solid var(--su-border-default)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-sm)";
                  e.currentTarget.style.border = "1px solid var(--su-border-light)";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginBottom: 3,
                        fontWeight: 500,
                      }}
                    >
                      제출됨
                    </p>
                    <p
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "var(--su-text-primary)",
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {agendaStats.submitted}
                    </p>
                  </div>
                  <Clock size={18} style={{ color: "var(--su-text-light)" }} />
                </div>
              </div>
            </Link>

            <Link
              href="#agenda-section-in-progress"
              style={{ textDecoration: "none", color: "inherit", display: "block" }}
            >
              <div
                style={{
                  background: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-md)",
                  padding: "12px 14px",
                  border: "1px solid var(--su-border-light)",
                  boxShadow: "var(--su-shadow-sm)",
                  height: "100%",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s, border-color 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-md)";
                  e.currentTarget.style.border = "1px solid var(--su-border-default)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-sm)";
                  e.currentTarget.style.border = "1px solid var(--su-border-light)";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginBottom: 3,
                        fontWeight: 500,
                      }}
                    >
                      수정요청 / 반려
                    </p>
                    <p
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "var(--su-text-primary)",
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {agendaStats.changes_requested + agendaStats.rejected}
                    </p>
                  </div>
                  <AlertCircle size={18} style={{ color: "var(--su-text-light)" }} />
                </div>
              </div>
            </Link>

            <Link
              href="#agenda-section-approved"
              style={{ textDecoration: "none", color: "inherit", display: "block" }}
            >
              <div
                style={{
                  background: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-md)",
                  padding: "12px 14px",
                  border: "1px solid var(--su-border-light)",
                  boxShadow: "var(--su-shadow-sm)",
                  height: "100%",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s, border-color 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-md)";
                  e.currentTarget.style.border = "1px solid var(--su-border-default)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = "var(--su-shadow-sm)";
                  e.currentTarget.style.border = "1px solid var(--su-border-light)";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                        margin: 0,
                        marginBottom: 3,
                        fontWeight: 500,
                      }}
                    >
                      승인됨
                    </p>
                    <p
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: "var(--su-text-primary)",
                        margin: 0,
                        lineHeight: 1.2,
                      }}
                    >
                      {agendaStats.approved}
                    </p>
                  </div>
                  <TrendingUp size={18} style={{ color: "var(--su-text-light)" }} />
                </div>
              </div>
            </Link>
          </div>
        </div>
        )}

        {user?.role === "COMMITTEE_MEMBER" && (
        <div
            style={{
              background: "var(--su-bg-white)",
              borderRadius: "var(--su-radius-md)",
              padding: "18px 20px",
              border: "1px solid var(--su-border-light)",
              boxShadow: "var(--su-shadow-sm)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <h2
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: "var(--su-text-primary)",
                  margin: 0,
                  letterSpacing: "-0.02em",
                }}
              >
                다가오는 회의
              </h2>
              <Link
                href="/meetings"
                style={{
                  fontSize: 12,
                  color: "var(--su-primary)",
                  textDecoration: "none",
                  fontWeight: 600,
                }}
              >
                전체 →
              </Link>
            </div>

            {meetings.length === 0 ? (
              <p
                style={{
                  fontSize: 13,
                  color: "var(--su-text-muted)",
                  textAlign: "center",
                  padding: "28px 16px",
                  margin: 0,
                }}
              >
                등록된 회의가 없습니다.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {meetings.slice(0, 5).map((meeting) => {
                  const now = new Date();
                  const daysUntilDeadline =
                    meeting.agendaDeadline != null
                      ? Math.ceil(
                          (new Date(meeting.agendaDeadline).getTime() -
                            now.getTime()) /
                            (1000 * 60 * 60 * 24),
                        )
                      : null;

                  const meetingHref =
                    user?.role === "USER"
                      ? `/dashboard?focusMeeting=${meeting.id}`
                      : `/meetings/${meeting.id}`;

                  return (
                    <Link
                      key={meeting.id}
                      href={meetingHref}
                      title={
                        user?.role === "USER"
                          ? "이 회의에 연결된 작성·진행 중 안건 목록으로 이동"
                          : undefined
                      }
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 12px",
                        background: "var(--su-bg-light)",
                        border: "1px solid var(--su-border-light)",
                        borderRadius: "var(--su-radius-sm)",
                        textDecoration: "none",
                        transition: "border-color 0.15s",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: "var(--su-text-primary)",
                            margin: 0,
                            marginBottom: 3,
                            lineHeight: 1.35,
                          }}
                        >
                          {meeting.title}
                        </h4>
                        <p
                          style={{
                            fontSize: 11,
                            color: "var(--su-text-muted)",
                            margin: 0,
                          }}
                        >
                          {formatDate(meeting.scheduledAt)}
                        </p>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 10 }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "3px 8px",
                            background: "var(--su-bg-soft)",
                            color: "var(--su-text-secondary)",
                            borderRadius: 6,
                            fontSize: 10,
                            fontWeight: 600,
                            marginBottom: 4,
                            border: "1px solid var(--su-border-light)",
                          }}
                        >
                          {STATUS_LABELS[meeting.status]}
                        </span>
                        {daysUntilDeadline != null &&
                          daysUntilDeadline > 0 &&
                          daysUntilDeadline <= 7 && (
                          <p
                            style={{
                              fontSize: 11,
                              color:
                    daysUntilDeadline <= 3
                      ? "var(--su-danger)"
                      : "var(--su-text-secondary)",
                              margin: 0,
                              fontWeight: 600,
                            }}
                          >
                            마감 D-{daysUntilDeadline}
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div
          className={
            user?.role === "ADMIN"
              ? "dashboard-calendar-detail-row dashboard-calendar-detail-row--admin"
              : "dashboard-calendar-detail-row"
          }
          style={{ marginTop: user?.role === "ADMIN" ? 8 : 12 }}
        >
          <div className="dashboard-calendar-detail-row__cell">
            <DashboardMonthCalendar
              currentDate={currentDate}
              onCurrentDateChange={setCurrentDate}
              pickedDay={pickedDay}
              onPickedDayChange={setPickedDay}
              meetings={meetings}
              userRole={user?.role}
            />
          </div>
          <div className="dashboard-calendar-detail-row__cell">
            {user?.role === "ADMIN" ? (
              <AdminMeetingsAgendaAccordion
                meetings={meetings}
                agendas={allMyAgendas}
              />
            ) : (
            <div
              style={{
                background: "var(--su-bg-white)",
                borderRadius: "var(--su-radius-md)",
                padding: "14px 16px",
                border: "1px solid var(--su-border-light)",
                boxShadow: "var(--su-shadow-sm)",
                minWidth: 0,
                height: "100%",
                display: "flex",
                flexDirection: "column",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexShrink: 0,
                  marginBottom: 10,
                }}
              >
                <h2
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: "var(--su-text-primary)",
                    margin: 0,
                  }}
                >
                  안건 상세
                </h2>
                {allMyAgendas.length > 0 && (
                  <Link
                    href="/dashboard/my-agendas"
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--su-primary)",
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    전체보기
                  </Link>
                )}
              </div>
              <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          {allMyAgendas.length === 0 ? (
            <div style={{ textAlign: "center", padding: "20px 16px" }}>
              <FileText
                size={32}
                color="var(--su-border-default)"
                strokeWidth={1.5}
                style={{ marginBottom: 10 }}
              />
              <p
                style={{
                  color: "var(--su-text-muted)",
                  margin: 0,
                  marginBottom: 14,
                  fontSize: 13,
                }}
              >
                아직 작성한 안건이 없습니다.
              </p>
              <Link
                href="/agenda/new"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 16px",
                  background: "var(--su-primary)",
                  color: "var(--su-bg-white)",
                  borderRadius: "var(--su-radius-sm)",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: 13,
                  boxShadow: "var(--su-shadow-sm)",
                }}
              >
                <Plus size={15} strokeWidth={2.25} />
                첫 안건 작성하기
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                id="agenda-section-in-progress"
                style={{ scrollMarginTop: 100 }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 10,
                    paddingBottom: 8,
                    borderBottom: "1px solid var(--su-border-light)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 14,
                        fontWeight: 600,
                        color: "var(--su-text-primary)",
                      }}
                    >
                      작성 · 진행 중인 안건
                    </h3>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--su-text-muted)",
                        background: "var(--su-bg-soft)",
                        padding: "2px 8px",
                        borderRadius: 999,
                        border: "1px solid var(--su-border-light)",
                      }}
                    >
                      {focusMeetingId != null
                        ? `${inProgressAgendasForView.length}건`
                        : `${inProgressAgendas.length}건`}
                    </span>
                  </div>
                  {inProgressAgendasForView.length > 0 && (
                    <Link
                      href="/dashboard/my-agendas#agenda-section-in-progress"
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--su-primary)",
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      전체보기
                      {inProgressAgendasForView.length > DASHBOARD_AGENDA_TILE_MAX
                        ? ` (+${inProgressAgendasForView.length - DASHBOARD_AGENDA_TILE_MAX}건)`
                        : ""}
                    </Link>
                  )}
                </div>
                {focusMeetingId != null && (
                  <div
                    style={{
                      marginBottom: 12,
                      padding: "10px 12px",
                      borderRadius: "var(--su-radius-sm)",
                      background: "var(--su-bg-soft)",
                      border: "1px solid var(--su-border-light)",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: 12,
                        color: "var(--su-text-secondary)",
                        lineHeight: 1.45,
                      }}
                    >
                      <strong style={{ color: "var(--su-text-primary)" }}>
                        {meetings.find((m) => m.id === focusMeetingId)?.title ??
                          `회의 #${focusMeetingId}`}
                      </strong>
                      에 연결된 작성·진행 중 안건만 보는 중입니다.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.replace("/dashboard")}
                      style={{
                        padding: "6px 12px",
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: "var(--su-radius-sm)",
                        border: "1px solid var(--su-border-default)",
                        background: "var(--su-bg-white)",
                        color: "var(--su-primary)",
                        cursor: "pointer",
                      }}
                    >
                      달력 전체 보기
                    </button>
                  </div>
                )}
                {inProgressAgendas.length === 0 ? (
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--su-text-muted)",
                      margin: 0,
                      padding: "6px 0",
                    }}
                  >
                    해당 단계의 안건이 없습니다.
                  </p>
                ) : inProgressAgendasForView.length === 0 ? (
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--su-text-muted)",
                      margin: 0,
                      padding: "6px 0",
                    }}
                  >
                    이 회의에 해당하는 작성·진행 중 안건이 없습니다.
                  </p>
                ) : (
                  <>
                    <UserAgendaDetailTable
                      agendas={inProgressAgendasTilePreview}
                      user={user}
                      amendmentDraftByOriginal={amendmentDraftByOriginal}
                      onStartAmendment={startOrContinueAmendment}
                      onDeleteAgenda={deleteAgenda}
                    />
                    {inProgressAgendasForView.length > DASHBOARD_AGENDA_TILE_MAX && (
                      <p
                        style={{
                          margin: "10px 0 0",
                          fontSize: 12,
                          color: "var(--su-text-muted)",
                          textAlign: "center",
                        }}
                      >
                        <Link
                          href="/dashboard/my-agendas#agenda-section-in-progress"
                          style={{
                            fontWeight: 600,
                            color: "var(--su-primary)",
                            textDecoration: "none",
                          }}
                        >
                          나머지 {inProgressAgendasForView.length - DASHBOARD_AGENDA_TILE_MAX}
                          건은 전체보기에서 확인
                        </Link>
                      </p>
                    )}
                  </>
                )}
              </div>

              <div
                id="agenda-section-approved"
                style={{ scrollMarginTop: 100 }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 10,
                    paddingBottom: 8,
                    borderBottom: "1px solid var(--su-border-light)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 14,
                        fontWeight: 600,
                        color: "var(--su-text-primary)",
                      }}
                    >
                      승인된 안건
                    </h3>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--su-text-muted)",
                        background: "var(--su-bg-soft)",
                        padding: "2px 8px",
                        borderRadius: 999,
                        border: "1px solid var(--su-border-light)",
                      }}
                    >
                      {approvedAgendasOnly.length}건
                    </span>
                  </div>
                  {approvedAgendasOnly.length > 0 && (
                    <Link
                      href="/dashboard/my-agendas#agenda-section-approved"
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--su-primary)",
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      전체보기
                      {approvedAgendasOnly.length > DASHBOARD_AGENDA_TILE_MAX
                        ? ` (+${approvedAgendasOnly.length - DASHBOARD_AGENDA_TILE_MAX}건)`
                        : ""}
                    </Link>
                  )}
                </div>
                {approvedAgendasOnly.length === 0 ? (
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--su-text-muted)",
                      margin: 0,
                      padding: "6px 0",
                    }}
                  >
                    승인된 안건이 없습니다.
                  </p>
                ) : (
                  <>
                    <UserAgendaDetailTable
                      agendas={approvedAgendasTilePreview}
                      user={user}
                      amendmentDraftByOriginal={amendmentDraftByOriginal}
                      onStartAmendment={startOrContinueAmendment}
                      onDeleteAgenda={deleteAgenda}
                    />
                    {approvedAgendasOnly.length > DASHBOARD_AGENDA_TILE_MAX && (
                      <p
                        style={{
                          margin: "10px 0 0",
                          fontSize: 12,
                          color: "var(--su-text-muted)",
                          textAlign: "center",
                        }}
                      >
                        <Link
                          href="/dashboard/my-agendas#agenda-section-approved"
                          style={{
                            fontWeight: 600,
                            color: "var(--su-primary)",
                            textDecoration: "none",
                          }}
                        >
                          나머지 {approvedAgendasOnly.length - DASHBOARD_AGENDA_TILE_MAX}
                          건은 전체보기에서 확인
                        </Link>
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 48, textAlign: "center" }}>
          <p style={{ color: "var(--su-text-muted)", margin: 0 }}>로딩 중...</p>
        </div>
      }
    >
      <DashboardPageContent />
    </Suspense>
  );
}

"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, Plus } from "lucide-react";
import {
  UserAgendaDetailTable,
  type DashboardAgendaItem,
} from "@/components/dashboard/user-agenda-detail-table";
import {
  agendaUpdatedMs,
  dedupeDraftAgendasForDashboard,
} from "@/lib/dedupe-draft-agendas";

const IN_PROGRESS = new Set([
  "draft",
  "submitted",
  "changes_requested",
  "rejected",
]);

function MyAgendasContent() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [allMyAgendas, setAllMyAgendas] = useState<DashboardAgendaItem[]>([]);
  const [amendmentDraftByOriginal, setAmendmentDraftByOriginal] = useState<
    Record<number, number | null>
  >({});
  const [loading, setLoading] = useState(true);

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
    [router],
  );

  const loadAgendas = useCallback(async () => {
    const token =
      localStorage.getItem("accessToken") || localStorage.getItem("token");
    const userDataStr = localStorage.getItem("user");

    if (!token || !userDataStr) {
      router.push("/auth/login");
      return;
    }

    const userData = JSON.parse(userDataStr);
    setUser(userData);

    try {
      const agendasRes = await fetch("/api/agenda-items?limit=500&page=1", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (agendasRes.ok) {
        const agendasData = await agendasRes.json();
        const rawItems =
          agendasData.items ??
          agendasData.data ??
          (Array.isArray(agendasData) ? agendasData : []);
        const items = Array.isArray(rawItems) ? rawItems : [];
        const itemsForUi = dedupeDraftAgendasForDashboard(items);
        setAllMyAgendas(itemsForUi);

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
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadAgendas();
  }, [loadAgendas]);

  const deleteAgenda = useCallback(
    async (id: number): Promise<boolean> => {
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
        setLoading(true);
        await loadAgendas();
        return true;
      } catch {
        alert("삭제 중 오류가 발생했습니다.");
        return false;
      }
    },
    [loadAgendas],
  );

  useEffect(() => {
    if (loading) return;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (!hash) return;
    const t = window.setTimeout(() => {
      document
        .querySelector(hash)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(t);
  }, [loading]);

  const agendaSortKey = (a: DashboardAgendaItem) => agendaUpdatedMs(a);

  const inProgressAgendas = [...allMyAgendas]
    .filter((a) => IN_PROGRESS.has(a.status))
    .sort((a, b) => agendaSortKey(b) - agendaSortKey(a));

  const approvedAgendasOnly = [...allMyAgendas]
    .filter((a) => a.status === "approved")
    .sort((a, b) => agendaSortKey(b) - agendaSortKey(a));

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  return (
    <div
      style={{
        background: "var(--su-bg-light)",
        minHeight: "100vh",
        padding: "16px 16px 32px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: "var(--su-max-width)", margin: "0 auto" }}>
        <div
          style={{
            marginBottom: 20,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 12,
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Link
              href="/dashboard"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                textDecoration: "none",
              }}
            >
              <ArrowLeft size={18} />
              대시보드
            </Link>
            <h1
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 600,
                color: "var(--su-text-primary)",
              }}
            >
              내 안건 전체
            </h1>
          </div>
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
              }}
            >
              <Plus size={16} />
              새 안건
            </Link>
          )}
        </div>

        {allMyAgendas.length === 0 ? (
          <div
            style={{
              background: "var(--su-bg-white)",
              borderRadius: "var(--su-radius-md)",
              padding: 32,
              textAlign: "center",
              border: "1px solid var(--su-border-light)",
            }}
          >
            <FileText
              size={36}
              color="var(--su-border-default)"
              style={{ marginBottom: 12 }}
            />
            <p style={{ color: "var(--su-text-muted)", margin: "0 0 16px" }}>
              아직 작성한 안건이 없습니다.
            </p>
            <Link
              href="/agenda/new"
              style={{
                display: "inline-flex",
                padding: "10px 18px",
                background: "var(--su-primary)",
                color: "#fff",
                borderRadius: "var(--su-radius-sm)",
                textDecoration: "none",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              첫 안건 작성하기
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <section
              id="agenda-section-in-progress"
              style={{ scrollMarginTop: 24 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 12,
                  paddingBottom: 8,
                  borderBottom: "1px solid var(--su-border-light)",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--su-text-primary)",
                  }}
                >
                  작성 · 진행 중인 안건
                </h2>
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
                  {inProgressAgendas.length}건
                </span>
              </div>
              {inProgressAgendas.length === 0 ? (
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--su-text-muted)",
                    margin: 0,
                  }}
                >
                  해당 단계의 안건이 없습니다.
                </p>
              ) : (
                <UserAgendaDetailTable
                  agendas={inProgressAgendas}
                  user={user}
                  amendmentDraftByOriginal={amendmentDraftByOriginal}
                  onStartAmendment={startOrContinueAmendment}
                  onDeleteAgenda={deleteAgenda}
                />
              )}
            </section>

            <section
              id="agenda-section-approved"
              style={{ scrollMarginTop: 24 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 12,
                  paddingBottom: 8,
                  borderBottom: "1px solid var(--su-border-light)",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--su-text-primary)",
                  }}
                >
                  승인된 안건
                </h2>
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
              {approvedAgendasOnly.length === 0 ? (
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--su-text-muted)",
                    margin: 0,
                  }}
                >
                  승인된 안건이 없습니다.
                </p>
              ) : (
                <UserAgendaDetailTable
                  agendas={approvedAgendasOnly}
                  user={user}
                  amendmentDraftByOriginal={amendmentDraftByOriginal}
                  onStartAmendment={startOrContinueAmendment}
                  onDeleteAgenda={deleteAgenda}
                />
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export default function MyAgendasPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 48, textAlign: "center" }}>
          <p style={{ color: "var(--su-text-muted)", margin: 0 }}>로딩 중...</p>
        </div>
      }
    >
      <MyAgendasContent />
    </Suspense>
  );
}

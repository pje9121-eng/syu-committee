"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import {
  AGENDA_STATUS_LABELS,
  type DashboardAgendaItem,
} from "@/components/dashboard/user-agenda-detail-table";

export interface AdminAccordionMeeting {
  id: number;
  title: string;
  scheduledAt: string | null;
  status: string;
  agendaDeadline?: string | null;
}

function formatMeetingWhen(dateStr: string | null) {
  if (!dateStr) return "일정 미정";
  return new Date(dateStr).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CompactAgendaList({
  items,
  emptyLabel,
}: {
  items: DashboardAgendaItem[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return (
      <p
        style={{
          margin: 0,
          fontSize: 12,
          color: "var(--su-text-muted)",
          padding: "8px 0",
        }}
      >
        {emptyLabel}
      </p>
    );
  }
  return (
    <ul
      style={{
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      {items.map((a) => {
        const st = AGENDA_STATUS_LABELS[a.status];
        return (
          <li
            key={a.id}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "8px 10px",
              background: "var(--su-bg-light)",
              borderRadius: "var(--su-radius-sm)",
              border: "1px solid var(--su-border-light)",
            }}
          >
            <Link
              href={`/agenda/${a.id}`}
              title="안건 미리보기·검토"
              style={{
                fontSize: 12,
                color: "var(--su-primary)",
                fontWeight: 600,
                lineHeight: 1.35,
                minWidth: 0,
                flex: 1,
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                textDecoration: "none",
              }}
            >
              {formatAgendaTitleLine(a.title, a.handlingDepartments)}
            </Link>
            <span
              style={{
                flexShrink: 0,
                fontSize: 10,
                fontWeight: 600,
                padding: "2px 6px",
                borderRadius: 6,
                background: st?.bg ?? "var(--su-bg-soft)",
                color: st?.color ?? "var(--su-text-muted)",
                border: "1px solid var(--su-border-light)",
              }}
            >
              {st?.label ?? a.status}
            </span>
            <Link
              href={`/admin/agendas#agenda-${a.id}`}
              style={{
                flexShrink: 0,
                fontSize: 11,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                whiteSpace: "nowrap",
              }}
            >
              목록
              <ExternalLink size={12} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** 제출 완료·검토 단계(임시저장 제외) */
const SUBMITTED_LIKE = new Set([
  "submitted",
  "changes_requested",
  "rejected",
]);

export function AdminMeetingsAgendaAccordion({
  meetings,
  agendas,
}: {
  meetings: AdminAccordionMeeting[];
  agendas: DashboardAgendaItem[];
}) {
  const sortedMeetings = useMemo(() => {
    return [...meetings].sort((a, b) => {
      const ta = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Infinity;
      const tb = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Infinity;
      return ta - tb;
    });
  }, [meetings]);

  const [open, setOpen] = useState<Set<number>>(() => {
    const s = new Set<number>();
    if (sortedMeetings[0]) s.add(sortedMeetings[0].id);
    return s;
  });

  const toggle = (id: number) => {
    setOpen((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  return (
    <div
      style={{
        background: "var(--su-bg-white)",
        borderRadius: "var(--su-radius-md)",
        padding: "10px 12px",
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
          gap: 8,
          marginBottom: 8,
          flexShrink: 0,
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
          다가오는 회의 · 안건 현황
        </h2>
        <Link
          href="/meetings"
          style={{
            fontSize: 12,
            color: "var(--su-primary)",
            textDecoration: "none",
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          회의 전체 →
        </Link>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {sortedMeetings.length === 0 ? (
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: "var(--su-text-muted)",
              textAlign: "center",
              padding: "24px 12px",
            }}
          >
            등록된 회의가 없습니다.
          </p>
        ) : (
          sortedMeetings.map((m) => {
            const byMeeting = agendas.filter(
              (a) => Number(a.meeting?.id) === m.id,
            );
            const submitted = byMeeting.filter((a) =>
              SUBMITTED_LIKE.has(a.status),
            );
            const approved = byMeeting.filter((a) => a.status === "approved");
            const isOpen = open.has(m.id);

            return (
              <div
                key={m.id}
                style={{
                  border: "1px solid var(--su-border-light)",
                  borderRadius: "var(--su-radius-sm)",
                  overflow: "hidden",
                  background: "var(--su-bg-white)",
                }}
              >
                <button
                  type="button"
                  onClick={() => toggle(m.id)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    border: "none",
                    background: isOpen
                      ? "var(--su-bg-soft)"
                      : "var(--su-bg-light)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      {isOpen ? (
                        <ChevronDown
                          size={16}
                          style={{
                            color: "var(--su-text-muted)",
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <ChevronRight
                          size={16}
                          style={{
                            color: "var(--su-text-muted)",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "var(--su-text-primary)",
                        }}
                      >
                        {m.title}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: "4px 0 0 24px",
                        fontSize: 11,
                        color: "var(--su-text-muted)",
                      }}
                    >
                      {formatMeetingWhen(m.scheduledAt)}
                    </p>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: 4,
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        padding: "2px 7px",
                        borderRadius: 999,
                        background: "var(--su-bg-white)",
                        border: "1px solid var(--su-border-light)",
                        color: "var(--su-text-secondary)",
                      }}
                    >
                      제출·검토 {submitted.length} · 승인 {approved.length}
                    </span>
                    <Link
                      href={`/meetings/${m.id}`}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--su-primary)",
                        textDecoration: "none",
                      }}
                    >
                      회의 상세
                    </Link>
                  </div>
                </button>
                {isOpen && (
                  <div
                    style={{
                      padding: "10px 10px 12px",
                      borderTop: "1px solid var(--su-border-light)",
                      background: "var(--su-bg-white)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div>
                      <h4
                        style={{
                          margin: "0 0 8px",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "var(--su-text-secondary)",
                        }}
                      >
                        제출·검토 단계 안건
                      </h4>
                      <CompactAgendaList
                        items={submitted}
                        emptyLabel="해당 회의에 제출·검토 중인 안건이 없습니다."
                      />
                    </div>
                    <div>
                      <h4
                        style={{
                          margin: "0 0 8px",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "var(--su-text-secondary)",
                        }}
                      >
                        승인된 안건
                      </h4>
                      <CompactAgendaList
                        items={approved}
                        emptyLabel="승인된 안건이 없습니다."
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

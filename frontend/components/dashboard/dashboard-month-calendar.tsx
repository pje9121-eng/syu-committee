"use client";

import Link from "next/link";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

interface Meeting {
  id: number;
  title: string;
  scheduledAt: string | null;
  agendaDeadline: string | null;
}

interface DashboardMonthCalendarProps {
  currentDate: Date;
  onCurrentDateChange: (d: Date) => void;
  pickedDay: number | null;
  onPickedDayChange: (day: number | null) => void;
  meetings: Meeting[];
  userRole: "USER" | "COMMITTEE_MEMBER" | "ADMIN" | undefined;
}

function getDaysInMonth(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDay = firstDay.getDay();

  const days: (number | null)[] = [];
  for (let i = 0; i < startingDay; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }
  return days;
}

export function DashboardMonthCalendar({
  currentDate,
  onCurrentDateChange,
  pickedDay,
  onPickedDayChange,
  meetings,
  userRole,
}: DashboardMonthCalendarProps) {
  const days = getDaysInMonth(currentDate);
  const today = new Date();

  const getMeetingsForDay = (day: number) => {
    if (!day) return [];
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return meetings.filter((m) => {
      if (!m.scheduledAt) return false;
      const meetingDate = new Date(m.scheduledAt);
      return (
        meetingDate.getFullYear() === year &&
        meetingDate.getMonth() === month &&
        meetingDate.getDate() === day
      );
    });
  };

  const getDeadlinesForDay = (day: number) => {
    if (!day) return [];
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return meetings.filter((m) => {
      if (!m.agendaDeadline) return false;
      const deadlineDate = new Date(m.agendaDeadline);
      return (
        deadlineDate.getFullYear() === year &&
        deadlineDate.getMonth() === month &&
        deadlineDate.getDate() === day
      );
    });
  };

  const userMeetingHref = (id: number) =>
    userRole === "USER" ? `/dashboard?focusMeeting=${id}` : `/meetings/${id}`;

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
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
          flexShrink: 0,
        }}
      >
        <h2
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: "var(--su-text-primary)",
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Calendar size={16} strokeWidth={2} style={{ color: "var(--su-text-muted)" }} />
          {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              onCurrentDateChange(now);
              onPickedDayChange(now.getDate());
            }}
            style={{
              background: "var(--su-bg-white)",
              border: "1px solid var(--su-border-default)",
              borderRadius: 6,
              padding: "5px 10px",
              cursor: "pointer",
              color: "var(--su-text-secondary)",
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            오늘
          </button>
          <button
            type="button"
            onClick={() =>
              onCurrentDateChange(
                new Date(currentDate.getFullYear(), currentDate.getMonth() - 1),
              )
            }
            style={{
              background: "var(--su-bg-soft)",
              border: "1px solid var(--su-border-light)",
              borderRadius: 6,
              padding: 5,
              cursor: "pointer",
              color: "var(--su-text-secondary)",
            }}
            aria-label="이전 달"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() =>
              onCurrentDateChange(
                new Date(currentDate.getFullYear(), currentDate.getMonth() + 1),
              )
            }
            style={{
              background: "var(--su-bg-soft)",
              border: "1px solid var(--su-border-light)",
              borderRadius: 6,
              padding: 5,
              cursor: "pointer",
              color: "var(--su-text-secondary)",
            }}
            aria-label="다음 달"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          marginBottom: 6,
          flexShrink: 0,
        }}
      >
        {["일", "월", "화", "수", "목", "금", "토"].map((day, i) => (
          <div
            key={day}
            style={{
              textAlign: "center",
              fontSize: 10,
              fontWeight: 600,
              color:
                i === 0 || i === 6 ? "var(--su-text-muted)" : "var(--su-text-secondary)",
              padding: "6px 0",
            }}
          >
            {day}
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: 2,
          flexShrink: 0,
        }}
      >
        {days.map((day, index) => {
          const dayMeetings = day ? getMeetingsForDay(day) : [];
          const dayDeadlines = day ? getDeadlinesForDay(day) : [];
          const isToday =
            day === today.getDate() &&
            currentDate.getMonth() === today.getMonth() &&
            currentDate.getFullYear() === today.getFullYear();

          const isPicked = pickedDay != null && pickedDay === day;
          const hasEvents =
            day != null && (dayMeetings.length > 0 || dayDeadlines.length > 0);

          return (
            <div
              key={index}
              style={{
                aspectRatio: "1",
                padding: 2,
                background: isToday ? "var(--su-blue-50)" : "transparent",
                borderRadius: 6,
                position: "relative",
                outline: isPicked ? "2px solid var(--su-primary)" : "none",
                outlineOffset: 0,
              }}
            >
              {day ? (
                <button
                  type="button"
                  onClick={() => onPickedDayChange(pickedDay === day ? null : day)}
                  style={{
                    width: "100%",
                    height: "100%",
                    margin: 0,
                    padding: 2,
                    border: "none",
                    borderRadius: 4,
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                  }}
                  aria-label={`${currentDate.getMonth() + 1}월 ${day}일${hasEvents ? ", 일정 있음" : ""}`}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: isToday ? 700 : 500,
                      color: isToday ? "var(--su-primary)" : "var(--su-text-secondary)",
                      display: "block",
                      textAlign: "center",
                      marginBottom: 2,
                    }}
                  >
                    {day}
                  </span>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      flex: 1,
                      minHeight: 0,
                    }}
                  >
                    {dayMeetings.slice(0, 1).map((m) => (
                      <div
                        key={m.id}
                        style={{
                          background: "var(--su-bg-soft)",
                          borderRadius: 2,
                          padding: "1px 3px",
                          fontSize: 8,
                          color: "var(--su-primary)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          border: "1px solid var(--su-border-light)",
                        }}
                        title={m.title}
                      >
                        회의
                      </div>
                    ))}
                    {dayDeadlines.slice(0, 1).map((m) => (
                      <div
                        key={`deadline-${m.id}`}
                        style={{
                          background: "var(--su-bg-light)",
                          borderRadius: 2,
                          padding: "1px 3px",
                          fontSize: 8,
                          color: "var(--su-danger)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          border: "1px solid var(--su-border-light)",
                        }}
                        title={`마감: ${m.title}`}
                      >
                        마감
                      </div>
                    ))}
                  </div>
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        aria-hidden
        style={{
          flex: 1,
          minHeight: 2,
        }}
      />

      <div
        style={{
          display: "flex",
          gap: 10,
          marginTop: 0,
          paddingTop: 6,
          borderTop: "1px solid var(--su-border-light)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div
            style={{
              width: 10,
              height: 10,
              background: "var(--su-bg-soft)",
              borderRadius: 2,
              border: "1px solid var(--su-border-light)",
            }}
          />
          <span style={{ fontSize: 10, color: "var(--su-text-muted)" }}>회의</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div
            style={{
              width: 10,
              height: 10,
              background: "var(--su-bg-light)",
              borderRadius: 2,
              border: "1px solid var(--su-border-light)",
            }}
          />
          <span style={{ fontSize: 10, color: "var(--su-text-muted)" }}>제출 마감</span>
        </div>
      </div>

      {pickedDay != null ? (
        <div
          style={{
            marginTop: 8,
            padding: "8px 10px",
            borderRadius: "var(--su-radius-sm)",
            background: "var(--su-bg-light)",
            border: "1px solid var(--su-border-light)",
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 12,
              fontWeight: 600,
              color: "var(--su-text-primary)",
            }}
          >
            {currentDate.getMonth() + 1}월 {pickedDay}일
            <span
              style={{
                fontWeight: 500,
                color: "var(--su-text-muted)",
                marginLeft: 8,
              }}
            >
              일정 요약
            </span>
          </p>
          {(() => {
            const dm = getMeetingsForDay(pickedDay);
            const dd = getDeadlinesForDay(pickedDay);
            if (dm.length === 0 && dd.length === 0) {
              return (
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: "var(--su-text-muted)",
                    lineHeight: 1.5,
                  }}
                >
                  이 날짜에는 등록된 회의 일정·안건 마감이 없습니다. 날짜를 다시 누르면 선택을
                  취소할 수 있습니다.
                </p>
              );
            }
            return (
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  fontSize: 12,
                  color: "var(--su-text-secondary)",
                  lineHeight: 1.55,
                }}
              >
                {dm.map((m) => (
                  <li key={`cal-m-${m.id}`} style={{ marginBottom: 8 }}>
                    <span style={{ fontWeight: 600, color: "var(--su-text-primary)" }}>
                      회의
                    </span>{" "}
                    <Link
                      href={userMeetingHref(m.id)}
                      style={{
                        color: "var(--su-primary)",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      {m.title}
                    </Link>
                    {userRole === "USER" ? (
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--su-text-muted)",
                          display: "block",
                          marginTop: 2,
                        }}
                      >
                        내 작성·진행 안건으로 바로가기
                      </span>
                    ) : null}
                  </li>
                ))}
                {dd.map((m) => (
                  <li key={`cal-d-${m.id}`} style={{ marginBottom: 8 }}>
                    <span style={{ fontWeight: 600, color: "var(--su-danger)" }}>
                      안건 마감
                    </span>{" "}
                    <Link
                      href={`/meetings/${m.id}`}
                      style={{
                        color: "var(--su-primary)",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      {m.title}
                    </Link>
                  </li>
                ))}
              </ul>
            );
          })()}
        </div>
      ) : (
        <p
          style={{
            margin: "6px 0 0",
            fontSize: 11,
            color: "var(--su-text-muted)",
            lineHeight: 1.45,
            flexShrink: 0,
          }}
        >
          달력에서 날짜를 누르면 해당 일의 회의·마감을 확인할 수 있습니다.
        </p>
      )}
    </div>
  );
}

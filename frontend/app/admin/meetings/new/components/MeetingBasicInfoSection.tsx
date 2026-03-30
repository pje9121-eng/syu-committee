"use client";

import type { CSSProperties } from "react";
import {
  MeetingFieldGroup,
  MeetingSectionShell,
} from "./meeting-section-shell";

export interface CommitteeOption {
  id: number;
  name: string;
  isActive: boolean;
}

const labelStyle: CSSProperties = {
  display: "block",
  fontSize: 14,
  fontWeight: 600,
  color: "var(--su-text)",
  marginBottom: 8,
};

const inputStyle: CSSProperties = {
  width: "100%",
  padding: 12,
  border: "1px solid var(--su-border)",
  borderRadius: 8,
  fontSize: 14,
  background: "var(--su-card-bg)",
  color: "var(--su-text)",
  boxShadow: "inset 0 1px 2px rgba(15, 23, 42, 0.05)",
  outline: "none",
};

const fieldHoverOutline = {
  onMouseEnter: (
    e: React.MouseEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    e.currentTarget.style.borderColor = "var(--su-primary)";
    e.currentTarget.style.boxShadow =
      "inset 0 1px 2px rgba(15, 23, 42, 0.05), 0 0 0 2px rgba(37, 99, 235, 0.18)";
  },
  onMouseLeave: (e: React.MouseEvent<HTMLInputElement | HTMLSelectElement>) => {
    e.currentTarget.style.borderColor = "";
    e.currentTarget.style.boxShadow = "inset 0 1px 2px rgba(15, 23, 42, 0.05)";
  },
};

type Props = {
  committees: CommitteeOption[];
  committeeId: number | null;
  onCommitteeChange: (id: number | null) => void;
  title: string;
  onTitleChange: (v: string) => void;
  meetingDate: string;
  onMeetingDateChange: (v: string) => void;
  meetingTime: string;
  onMeetingTimeChange: (v: string) => void;
};

export function MeetingBasicInfoSection({
  committees,
  committeeId,
  onCommitteeChange,
  title,
  onTitleChange,
  meetingDate,
  onMeetingDateChange,
  meetingTime,
  onMeetingTimeChange,
}: Props) {
  return (
    <MeetingSectionShell accent="primary" showTopStripe>
      <section aria-labelledby="section-basic">
        <h2
          id="section-basic"
          style={{
            fontSize: 17,
            fontWeight: 700,
            color: "var(--su-text)",
            margin: "0 0 6px",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 28,
              height: 28,
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 800,
              color: "#fff",
              background: "var(--su-primary, #2563eb)",
            }}
          >
            1
          </span>
          기본 정보
        </h2>
        <p
          style={{
            fontSize: 13,
            color: "var(--su-text-muted, #666)",
            margin: "0 0 18px",
            lineHeight: 1.55,
            paddingLeft: 38,
            paddingBottom: 16,
            borderBottom: "2px solid var(--su-border)",
          }}
        >
          위원회와 제목을 먼저 입력합니다. 일정은 비워 두어도 임시저장됩니다.
        </p>

        <MeetingFieldGroup label="필수 입력">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 18,
              alignItems: "start",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="committee" style={labelStyle}>
                위원회 <span style={{ color: "#c33" }}>*</span>
              </label>
              <select
                id="committee"
                value={committeeId ?? ""}
                onChange={(e) =>
                  onCommitteeChange(
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
                style={inputStyle}
                {...fieldHoverOutline}
              >
                <option value="">위원회를 선택하세요</option>
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {!c.isActive ? " (비활성)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="title" style={labelStyle}>
                회의 제목 <span style={{ color: "#c33" }}>*</span>
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="제123차 행정위원회 정기회의"
                style={inputStyle}
                {...fieldHoverOutline}
              />
            </div>
          </div>
        </MeetingFieldGroup>

        <hr
          style={{
            border: "none",
            borderTop: "1px dashed var(--su-border)",
            margin: "20px 0",
          }}
        />

        <MeetingFieldGroup label="회의 일정 (선택)">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 18,
              alignItems: "start",
            }}
          >
            <div>
              <label htmlFor="meeting-date" style={labelStyle}>
                회의 일자
              </label>
              <input
                id="meeting-date"
                type="date"
                value={meetingDate}
                onChange={(e) => onMeetingDateChange(e.target.value)}
                style={inputStyle}
                {...fieldHoverOutline}
              />
            </div>

            <div>
              <label htmlFor="meeting-time" style={labelStyle}>
                회의 시간
              </label>
              <input
                id="meeting-time"
                type="time"
                value={meetingTime}
                onChange={(e) => onMeetingTimeChange(e.target.value)}
                style={inputStyle}
                {...fieldHoverOutline}
              />
            </div>
          </div>
        </MeetingFieldGroup>
      </section>
    </MeetingSectionShell>
  );
}

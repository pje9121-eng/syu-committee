"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { MeetingSectionShell } from "./meeting-section-shell";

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
    e: React.MouseEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    e.currentTarget.style.borderColor = "var(--su-primary)";
    e.currentTarget.style.boxShadow =
      "inset 0 1px 2px rgba(15, 23, 42, 0.05), 0 0 0 2px rgba(37, 99, 235, 0.18)";
  },
  onMouseLeave: (
    e: React.MouseEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    e.currentTarget.style.borderColor = "";
    e.currentTarget.style.boxShadow = "inset 0 1px 2px rgba(15, 23, 42, 0.05)";
  },
};

export type MeetingMode = "" | "offline" | "online" | "hybrid";

type Props = {
  meetingMode: MeetingMode;
  onMeetingModeChange: (v: MeetingMode) => void;
  location: string;
  onLocationChange: (v: string) => void;
  zoomLink: string;
  onZoomLinkChange: (v: string) => void;
  agendaDeadline: string;
  onAgendaDeadlineChange: (v: string) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
};

export function MeetingOptionsSection({
  meetingMode,
  onMeetingModeChange,
  location,
  onLocationChange,
  zoomLink,
  onZoomLinkChange,
  agendaDeadline,
  onAgendaDeadlineChange,
  description,
  onDescriptionChange,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <MeetingSectionShell accent="secondary">
      <section aria-labelledby="section-options">
        <h2
          id="section-options"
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
              background: "rgba(100, 116, 139, 0.95)",
            }}
          >
            2
          </span>
          회의 설정
        </h2>
        <p
          style={{
            fontSize: 13,
            color: "var(--su-text-muted, #666)",
            margin: "0 0 16px",
            lineHeight: 1.55,
            paddingLeft: 38,
            paddingBottom: 14,
            borderBottom: "2px solid var(--su-border)",
          }}
        >
          장소, 진행 방식, 안건 마감, 비고는 선택 사항입니다.
        </p>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            marginLeft: 38,
            marginBottom: open ? 18 : 0,
            background: "var(--su-bg)",
            border: "1px dashed var(--su-border)",
            borderRadius: 8,
            color: "var(--su-primary)",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
          }}
        >
          {open ? "▼ 추가 설정 접기" : "▶ 추가 설정 펼치기"}
        </button>

        {open && (
          <div
            style={{
              marginLeft: 38,
              marginTop: 4,
              padding: "18px 18px",
              borderRadius: 10,
              background: "var(--su-bg)",
              border: "1px solid var(--su-border)",
              borderTop: "2px solid var(--su-primary)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 6px rgba(15,23,42,0.05)",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 20,
                alignItems: "start",
              }}
            >
              <div>
                <label htmlFor="meeting-mode" style={labelStyle}>
                  회의 방식
                </label>
                <select
                  id="meeting-mode"
                  value={meetingMode}
                  onChange={(e) =>
                    onMeetingModeChange(e.target.value as MeetingMode)
                  }
                  style={inputStyle}
                  {...fieldHoverOutline}
                >
                  <option value="">선택 안 함</option>
                  <option value="offline">대면</option>
                  <option value="online">화상 (Zoom 등)</option>
                  <option value="hybrid">병행</option>
                </select>
              </div>

              <div>
                <label htmlFor="agenda-deadline" style={labelStyle}>
                  안건 제출 마감
                </label>
                <input
                  id="agenda-deadline"
                  type="datetime-local"
                  value={agendaDeadline}
                  onChange={(e) => onAgendaDeadlineChange(e.target.value)}
                  style={inputStyle}
                  {...fieldHoverOutline}
                />
              </div>

              <div>
                <label htmlFor="location" style={labelStyle}>
                  장소
                </label>
                <input
                  id="location"
                  type="text"
                  value={location}
                  onChange={(e) => onLocationChange(e.target.value)}
                  placeholder="본관 3층 회의실"
                  style={inputStyle}
                  {...fieldHoverOutline}
                />
              </div>

              <div>
                <label htmlFor="zoom" style={labelStyle}>
                  Zoom 링크
                </label>
                <input
                  id="zoom"
                  type="url"
                  value={zoomLink}
                  onChange={(e) => onZoomLinkChange(e.target.value)}
                  placeholder="https://zoom.us/j/..."
                  style={inputStyle}
                  {...fieldHoverOutline}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label htmlFor="description" style={labelStyle}>
                  설명 / 비고
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => onDescriptionChange(e.target.value)}
                  placeholder="회의 목적, 참고 사항 등"
                  rows={4}
                  style={{
                    ...inputStyle,
                    resize: "vertical",
                    minHeight: 100,
                  }}
                  {...fieldHoverOutline}
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </MeetingSectionShell>
  );
}

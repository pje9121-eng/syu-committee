"use client";

import type { CSSProperties, ReactNode } from "react";

type Accent = "primary" | "secondary" | "status" | "action";

const ACCENT: Record<
  Accent,
  { left: string; tint: string; shadow: string }
> = {
  primary: {
    left: "var(--su-primary, #2563eb)",
    tint: "rgba(37, 99, 235, 0.06)",
    shadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
  },
  secondary: {
    left: "rgba(100, 116, 139, 0.9)",
    tint: "rgba(100, 116, 139, 0.07)",
    shadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
  },
  status: {
    left: "rgba(13, 148, 136, 0.85)",
    tint: "rgba(13, 148, 136, 0.06)",
    shadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
  },
  action: {
    left: "rgba(71, 85, 105, 0.85)",
    tint: "rgba(71, 85, 105, 0.05)",
    shadow: "0 1px 3px rgba(15, 23, 42, 0.07)",
  },
};

type Props = {
  accent: Accent;
  children: ReactNode;
  /** 보조: 섹션 상단 띠 */
  showTopStripe?: boolean;
};

export function MeetingSectionShell({
  accent,
  children,
  showTopStripe = false,
}: Props) {
  const a = ACCENT[accent];
  const shell: CSSProperties = {
    position: "relative",
    borderRadius: 12,
    border: "1px solid var(--su-border)",
    borderTop: "1px solid var(--su-border)",
    borderLeftWidth: 4,
    borderLeftColor: a.left,
    background: `linear-gradient(135deg, ${a.tint} 0%, var(--su-card-bg) 52%)`,
    boxShadow: `${a.shadow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
    padding: "22px 24px",
    overflow: "hidden",
  };

  return (
    <div style={shell}>
      {showTopStripe ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: 3,
            background: `linear-gradient(90deg, ${a.left}, transparent)`,
            opacity: 0.35,
          }}
        />
      ) : null}
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
}

/** 필수/선택 입력 블록 안쪽 패널 */
export function MeetingFieldGroup({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div
      style={{
        marginTop: 8,
        padding: "18px 18px",
        borderRadius: 10,
        background: "var(--su-bg)",
        border: "1px solid var(--su-border)",
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.38), 0 1px 2px rgba(15,23,42,0.04)",
      }}
    >
      {label ? (
        <p
          style={{
            margin: "0 0 12px",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.06em",
            color: "var(--su-text-muted, #64748b)",
            textTransform: "uppercase",
            paddingBottom: 10,
            borderBottom: "1px solid var(--su-border)",
          }}
        >
          {label}
        </p>
      ) : null}
      {children}
    </div>
  );
}

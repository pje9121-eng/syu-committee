"use client";

import type { CSSProperties, ReactNode } from "react";

/** 목록·상세 공통: 최대 폭 + 여백 */
export const MEETINGS_CONTENT_MAX = 920;

export const shellPage: CSSProperties = {
  minHeight: "100vh",
  background: "var(--su-bg)",
};

/** 상단 페이지 헤더(흰 배경) */
export const shellHeader: CSSProperties = {
  background: "var(--su-card-bg)",
  borderBottom: "1px solid var(--su-border)",
  boxShadow: "0 1px 0 rgba(255,255,255,0.6) inset",
};

/** 본문 작업 영역: 옅은 프레임 (AION식 그룹 느낌) */
export const workspaceFrame: CSSProperties = {
  maxWidth: MEETINGS_CONTENT_MAX,
  margin: "0 auto",
  padding: "28px 24px 48px",
};

export const workspacePanel: CSSProperties = {
  background: "var(--su-card-bg)",
  border: "1px solid var(--su-border)",
  borderRadius: 14,
  padding: "24px 22px 28px",
  boxShadow: "0 2px 12px rgba(15, 23, 42, 0.06)",
};

type SectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
  accent?: string;
  /** 헤더 아래 패딩 없이 children만 (테이블 등) */
  flush?: boolean;
};

/** 섹션 카드: 제목 띠 + 본문 분리 */
export function MeetingSectionCard({
  title,
  description,
  children,
  accent = "var(--su-primary)",
  flush = false,
}: SectionProps) {
  return (
    <section
      style={{
        background: "var(--su-card-bg)",
        border: "1px solid var(--su-border)",
        borderRadius: 12,
        marginBottom: 24,
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          padding: "16px 20px 14px",
          borderBottom: "1px solid var(--su-border)",
          background:
            "linear-gradient(180deg, rgba(15,23,42,0.025) 0%, transparent 100%)",
          borderLeft: `4px solid ${accent}`,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 16,
            fontWeight: 700,
            color: "var(--su-text)",
            letterSpacing: "-0.02em",
          }}
        >
          {title}
        </h2>
        {description ? (
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 13,
              color: "var(--su-text-muted)",
              lineHeight: 1.55,
            }}
          >
            {description}
          </p>
        ) : null}
      </header>
      <div style={flush ? undefined : { padding: "20px" }}>{children}</div>
    </section>
  );
}

type MetaItem = { label: string; value: ReactNode; warn?: boolean };

export function MetaGrid({ items }: { items: MetaItem[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: 12,
      }}
    >
      {items.map((it, i) => (
        <div
          key={i}
          style={{
            padding: "14px 16px",
            background: "var(--su-bg)",
            border: "1px solid var(--su-border)",
            borderRadius: 10,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
          }}
        >
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--su-text-muted)",
              margin: "0 0 6px",
            }}
          >
            {it.label}
          </p>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: it.warn ? "#c62828" : "var(--su-text)",
              lineHeight: 1.45,
            }}
          >
            {it.value}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 액션 버튼 묶음: 본문과 시각적으로 분리 */
export function ActionStrip({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 10,
        alignItems: "center",
        justifyContent: "flex-end",
        padding: "14px 18px",
        borderTop: "1px solid var(--su-border)",
        background: "var(--su-bg)",
      }}
    >
      {children}
    </div>
  );
}

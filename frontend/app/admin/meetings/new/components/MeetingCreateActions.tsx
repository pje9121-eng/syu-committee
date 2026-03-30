"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { MeetingSectionShell } from "./meeting-section-shell";

type Props = {
  loading: boolean;
  canSave: boolean;
  canOpenMeeting: boolean;
  onSaveDraft: () => void;
  onOpenMeeting: () => void;
};

export function MeetingCreateActions({
  loading,
  canSave,
  canOpenMeeting,
  onSaveDraft,
  onOpenMeeting,
}: Props) {
  const btnSecondary: CSSProperties = {
    padding: "12px 22px",
    background: "var(--su-card-bg)",
    border: "1px solid var(--su-border)",
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
    color: "var(--su-text)",
    cursor: loading || !canSave ? "not-allowed" : "pointer",
    opacity: loading || !canSave ? 0.55 : 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4)",
    outline: "none",
  };

  const btnPrimary: CSSProperties = {
    padding: "12px 22px",
    background: "var(--su-primary)",
    border: "1px solid rgba(15, 23, 42, 0.14)",
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 700,
    color: "#fff",
    cursor: loading || !canOpenMeeting ? "not-allowed" : "pointer",
    opacity: loading || !canOpenMeeting ? 0.55 : 1,
    boxShadow:
      canOpenMeeting && !loading
        ? "0 1px 3px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.2)"
        : "none",
    outline: "none",
  };

  return (
    <MeetingSectionShell accent="action">
      <section aria-label="회의 생성 작업">
        <h2
          style={{
            fontSize: 17,
            fontWeight: 700,
            color: "var(--su-text)",
            margin: "0 0 16px",
            paddingBottom: 14,
            borderBottom: "2px solid var(--su-border)",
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
              background: "rgba(71, 85, 105, 0.92)",
            }}
          >
            4
          </span>
          저장 및 개설
        </h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            justifyContent: "flex-end",
            alignItems: "center",
            padding: "16px 18px",
            borderRadius: 10,
            background: "var(--su-bg)",
            border: "1px solid var(--su-border)",
            borderTop: "2px solid var(--su-border)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
          }}
        >
          <Link
            href="/admin/meetings"
            style={{
              padding: "12px 22px",
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--su-text)",
              textDecoration: "none",
              border: "1px solid var(--su-border)",
              background: "var(--su-card-bg)",
              marginRight: "auto",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4)",
            }}
          >
            목록으로 돌아가기
          </Link>

          <span
            aria-hidden
            style={{
              width: 1,
              height: 28,
              background: "var(--su-border)",
              flexShrink: 0,
            }}
          />

          <button
            type="button"
            onClick={onSaveDraft}
            disabled={loading || !canSave}
            style={btnSecondary}
            title={
              !canSave
                ? "위원회와 회의 제목을 입력해 주세요"
                : "입력한 내용을 임시저장합니다"
            }
            onMouseEnter={(e) => {
              if (loading || !canSave) return;
              e.currentTarget.style.boxShadow =
                "inset 0 1px 0 rgba(255,255,255,0.4), 0 0 0 2px rgba(37, 99, 235, 0.2)";
              e.currentTarget.style.borderColor = "var(--su-primary)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = "inset 0 1px 0 rgba(255,255,255,0.4)";
              e.currentTarget.style.borderColor = "";
            }}
          >
            {loading ? "처리 중…" : "임시저장"}
          </button>

          <button
            type="button"
            onClick={onOpenMeeting}
            disabled={loading || !canOpenMeeting}
            style={btnPrimary}
            title={
              !canSave
                ? "위원회와 회의 제목을 입력해 주세요"
                : !canOpenMeeting
                  ? "활성 위원회에서만 회의를 개설할 수 있습니다"
                  : "안건 제출이 가능한 상태로 회의를 엽니다"
            }
            onMouseEnter={(e) => {
              if (loading || !canOpenMeeting) return;
              e.currentTarget.style.boxShadow =
                "0 2px 8px rgba(37, 99, 235, 0.35), inset 0 1px 0 rgba(255,255,255,0.22)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow =
                canOpenMeeting && !loading
                  ? "0 1px 3px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.2)"
                  : "none";
            }}
          >
            {loading ? "처리 중…" : "회의 개설"}
          </button>
        </div>
      </section>
    </MeetingSectionShell>
  );
}

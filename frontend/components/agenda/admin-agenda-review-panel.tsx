"use client";

import { useState } from "react";

function readToken(): string | null {
  return typeof window !== "undefined"
    ? localStorage.getItem("accessToken") || localStorage.getItem("token")
    : null;
}

export function AdminAgendaReviewPanel({
  agendaId,
  variant = "card",
  onCompleted,
  onCancel,
}: {
  agendaId: number;
  variant?: "card" | "inline";
  onCompleted?: () => void;
  onCancel?: () => void;
}) {
  const [reviewStatus, setReviewStatus] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reviewStatus) {
      alert("검토 결과를 선택하세요.");
      return;
    }
    if (
      (reviewStatus === "rejected" || reviewStatus === "changes_requested") &&
      !rejectionReason.trim()
    ) {
      alert("반려/수정요청 사유를 입력하세요.");
      return;
    }
    const token = readToken();
    if (!token) {
      alert("로그인이 필요합니다.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/agenda-items/${agendaId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: reviewStatus,
          rejectionReason:
            reviewStatus !== "approved" ? rejectionReason : undefined,
        }),
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          (errBody as { message?: string }).message || "검토 처리 실패",
        );
      }
      alert("검토 완료");
      setReviewStatus("");
      setRejectionReason("");
      onCompleted?.();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "오류");
    } finally {
      setBusy(false);
    }
  };

  const wrapStyle =
    variant === "card"
      ? {
          marginTop: 20,
          padding: 16,
          background: "var(--su-bg)",
          border: "1px solid var(--su-border)",
          borderRadius: 8,
        }
      : { marginTop: 16 };

  return (
    <div style={wrapStyle}>
      <h3
        style={{
          margin: "0 0 12px",
          fontSize: 15,
          fontWeight: 700,
          color: "var(--su-text)",
        }}
      >
        관리자 검토
      </h3>
      <div style={{ marginBottom: 12 }}>
        <span
          style={{
            display: "block",
            fontSize: 13,
            fontWeight: 600,
            color: "var(--su-text)",
            marginBottom: 8,
          }}
        >
          검토 결과 *
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {[
            { value: "approved", label: "승인" },
            { value: "rejected", label: "반려" },
            { value: "changes_requested", label: "수정요청" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setReviewStatus(option.value)}
              style={{
                padding: "8px 16px",
                background:
                  reviewStatus === option.value
                    ? "var(--su-primary)"
                    : "var(--su-card-bg)",
                border: "1px solid var(--su-border)",
                borderRadius: 6,
                fontSize: 13,
                color:
                  reviewStatus === option.value
                    ? "white"
                    : "var(--su-text)",
                cursor: "pointer",
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {(reviewStatus === "rejected" ||
        reviewStatus === "changes_requested") && (
        <div style={{ marginBottom: 12 }}>
          <label
            style={{
              display: "block",
              fontSize: 13,
              fontWeight: 600,
              color: "var(--su-text)",
              marginBottom: 8,
            }}
          >
            사유 *
          </label>
          <textarea
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="반려/수정요청 사유를 입력하세요"
            rows={3}
            style={{
              width: "100%",
              padding: 12,
              border: "1px solid var(--su-border)",
              borderRadius: 6,
              fontSize: 13,
              background: "var(--su-card-bg)",
              color: "var(--su-text)",
              resize: "vertical",
              boxSizing: "border-box",
            }}
          />
        </div>
      )}

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            style={{
              padding: "8px 16px",
              background: "var(--su-card-bg)",
              border: "1px solid var(--su-border)",
              borderRadius: 6,
              fontSize: 13,
              color: "var(--su-text)",
              cursor: busy ? "not-allowed" : "pointer",
            }}
          >
            취소
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          style={{
            padding: "8px 16px",
            background: "var(--su-primary)",
            border: "none",
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 600,
            color: "white",
            cursor: busy ? "not-allowed" : "pointer",
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? "처리 중…" : "검토 완료"}
        </button>
      </div>
    </div>
  );
}

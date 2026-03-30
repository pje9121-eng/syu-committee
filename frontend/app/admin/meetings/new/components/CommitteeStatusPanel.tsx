"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { CommitteeOption } from "./MeetingBasicInfoSection";
import { MeetingSectionShell } from "./meeting-section-shell";

type Props = {
  committee: CommitteeOption | null;
};

const innerPanel = (extra?: CSSProperties): CSSProperties => ({
  borderRadius: 10,
  padding: "16px 18px",
  border: "1px solid var(--su-border)",
  background: "var(--su-bg)",
  ...extra,
});

export function CommitteeStatusPanel({ committee }: Props) {
  if (!committee) {
    return (
      <MeetingSectionShell accent="status">
        <section aria-labelledby="section-committee-status">
          <h2
            id="section-committee-status"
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
                background: "rgba(13, 148, 136, 0.9)",
              }}
            >
              3
            </span>
            위원회 상태 / 개설 안내
          </h2>
          <div style={innerPanel({ opacity: 0.98 })}>
            <p style={{ margin: 0, fontSize: 14, color: "var(--su-text)", lineHeight: 1.55 }}>
              <strong style={{ color: "var(--su-text-muted, #64748b)" }}>단계 ①</strong>
              에서 위원회를 고르면, 이 영역에{" "}
              <strong>활성 여부</strong>와 <strong>개설 가능 여부</strong>가 표시됩니다.
            </p>
          </div>
        </section>
      </MeetingSectionShell>
    );
  }

  const active = committee.isActive;

  return (
    <MeetingSectionShell accent="status">
      <section aria-labelledby="section-committee-status">
        <h2
          id="section-committee-status"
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
              background: "rgba(13, 148, 136, 0.9)",
            }}
          >
            3
          </span>
          위원회 상태 / 개설 안내
        </h2>

        <div
          style={innerPanel({
            borderColor: active
              ? "rgba(34, 139, 34, 0.35)"
              : "rgba(200, 120, 0, 0.35)",
            background:
              active
                ? "linear-gradient(160deg, rgba(34,139,34,0.06) 0%, var(--su-bg) 45%)"
                : "linear-gradient(160deg, rgba(200,120,0,0.07) 0%, var(--su-bg) 45%)",
          })}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <span
              style={{
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: active
                  ? "rgba(34, 139, 34, 0.15)"
                  : "rgba(200, 120, 0, 0.15)",
                color: active ? "#1b6b1b" : "#8a5a00",
              }}
            >
              {active ? "위원회 사용 가능 (활성)" : "개설 전 · 승인(활성화) 필요"}
            </span>
            <span
              style={{
                display: "inline-block",
                padding: "4px 10px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                background: "var(--su-card-bg)",
                border: "1px solid var(--su-border)",
                color: "var(--su-text)",
              }}
            >
              {active
                ? "회의 개설 가능 · 임시저장 가능"
                : "임시저장만 가능"}
            </span>
          </div>

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--su-border)",
              margin: "12px 0 14px",
            }}
          />

          <p
            style={{
              margin: "0 0 10px",
              fontSize: 14,
              lineHeight: 1.55,
              color: "var(--su-text)",
            }}
          >
            <strong>{committee.name}</strong>
            {active ? (
              <>
                은(는) 활성 위원회입니다. 필요한 항목을 채운 뒤{" "}
                <strong>회의 개설</strong>로 안건 제출 가능 상태로 열 수
                있습니다.
              </>
            ) : (
              <>
                은(는) 아직 활성화되지 않았습니다. 위원회 개설 승인(관리자의
                활성화)이 완료되기 전까지는 <strong>임시저장</strong>을 이용해
                주세요. 최종 개설 전 관리 화면에서 상태를 확인할 수 있습니다.
              </>
            )}
          </p>

          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: "var(--su-text-muted, #666)",
            }}
          >
            <Link
              href="/admin/committees"
              style={{ color: "var(--su-primary)", fontWeight: 600 }}
            >
              위원회 관리
            </Link>
            에서 활성 여부를 확인·변경할 수 있습니다.
          </p>
        </div>
      </section>
    </MeetingSectionShell>
  );
}

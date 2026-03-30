"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MeetingBasicInfoSection,
  type CommitteeOption,
} from "./components/MeetingBasicInfoSection";
import {
  MeetingOptionsSection,
  type MeetingMode,
} from "./components/MeetingOptionsSection";
import { CommitteeStatusPanel } from "./components/CommitteeStatusPanel";
import { MeetingCreateActions } from "./components/MeetingCreateActions";

function buildDescriptionWithMode(
  description: string,
  meetingMode: MeetingMode,
): string | undefined {
  const modeLabels: Record<string, string> = {
    offline: "대면",
    online: "화상",
    hybrid: "병행",
  };
  const label = meetingMode ? modeLabels[meetingMode] : "";
  const body = description.trim();
  if (!label && !body) return undefined;
  if (label && body) return `[회의 방식: ${label}]\n${body}`;
  if (label) return `[회의 방식: ${label}]`;
  return body;
}

export default function NewMeetingPage() {
  const router = useRouter();
  const [committees, setCommittees] = useState<CommitteeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [committeeId, setCommitteeId] = useState<number | null>(null);
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("");
  const [meetingMode, setMeetingMode] = useState<MeetingMode>("");
  const [location, setLocation] = useState("");
  const [zoomLink, setZoomLink] = useState("");
  const [agendaDeadline, setAgendaDeadline] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    async function loadCommittees() {
      try {
        const token =
          localStorage.getItem("accessToken") || localStorage.getItem("token");
        if (!token) {
          router.push("/auth/login");
          return;
        }

        const res = await fetch("/api/committees?limit=100", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const json = await res.json();
          const raw = Array.isArray(json) ? json : json.data || [];
          const list: CommitteeOption[] = raw.map(
            (c: {
              id: number;
              name: string;
              isActive?: boolean | number;
              is_active?: boolean | number;
            }) => ({
              id: c.id,
              name: c.name,
              isActive:
                c.isActive === true ||
                c.isActive === 1 ||
                c.is_active === true ||
                c.is_active === 1,
            }),
          );
          setCommittees(list);
        }
      } catch (e) {
        console.error("위원회 로드 실패:", e);
      }
    }
    loadCommittees();
  }, [router]);

  const selectedCommittee = useMemo(
    () => committees.find((c) => c.id === committeeId) ?? null,
    [committees, committeeId],
  );

  const canSave = Boolean(title.trim() && committeeId);
  const canOpenMeeting = Boolean(
    canSave && selectedCommittee?.isActive === true,
  );

  const headerHint = useMemo(() => {
    if (!committeeId) return "위원회를 선택하면 현재 상태가 표시됩니다.";
    if (selectedCommittee?.isActive) {
      return "임시저장 가능 · 위원회 활성 — 회의 개설 가능";
    }
    return "임시저장 가능 · 위원회 활성화(개설 승인) 후 회의 개설";
  }, [committeeId, selectedCommittee?.isActive]);

  async function submitMeeting(initialStatus: "draft" | "open") {
    if (!title.trim()) {
      setError("회의 제목을 입력해 주세요.");
      return;
    }
    if (!committeeId) {
      setError("위원회를 선택해 주세요.");
      return;
    }

    if (initialStatus === "open" && !selectedCommittee?.isActive) {
      setError("비활성 위원회에서는 회의를 개설할 수 없습니다. 임시저장을 이용해 주세요.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      const payload: Record<string, unknown> = {
        title: title.trim(),
        committeeId,
        initialStatus,
      };

      if (meetingDate.trim()) {
        const timePart = meetingTime.trim() || "00:00";
        payload.scheduledAt = new Date(
          `${meetingDate}T${timePart}:00`,
        ).toISOString();
      }

      if (agendaDeadline.trim()) {
        payload.agendaDeadline = new Date(agendaDeadline).toISOString();
      }

      if (location.trim()) payload.location = location.trim();
      if (zoomLink.trim()) payload.zoomLink = zoomLink.trim();

      const descCombined = buildDescriptionWithMode(description, meetingMode);
      if (descCombined) payload.description = descCombined;

      const response = await fetch("/api/meetings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          (errJson as { message?: string }).message || "회의 생성에 실패했습니다.",
        );
      }

      const data = await response.json();
      alert(
        initialStatus === "open"
          ? "회의가 개설되었습니다."
          : "임시저장되었습니다.",
      );
      router.push(`/meetings/${data.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--su-bg)" }}>
      <div
        style={{
          background: "var(--su-card-bg)",
          borderBottom: "1px solid var(--su-border)",
          padding: "24px 32px",
        }}
      >
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <Link
            href="/admin/meetings"
            style={{
              fontSize: 14,
              color: "var(--su-primary)",
              textDecoration: "none",
              marginBottom: 12,
              display: "inline-block",
            }}
          >
            ← 회의 관리
          </Link>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 700,
              color: "var(--su-text)",
              margin: "0 0 8px",
            }}
          >
            새 회의 생성
          </h1>
          <div
            aria-hidden
            style={{
              height: 3,
              maxWidth: 56,
              borderRadius: 2,
              marginBottom: 14,
              background: "var(--su-primary)",
              opacity: 0.9,
            }}
          />
          <p
            style={{
              margin: "0 0 12px",
              fontSize: 15,
              lineHeight: 1.55,
              color: "var(--su-text-muted, #555)",
              paddingBottom: 16,
              borderBottom: "1px solid var(--su-border)",
            }}
          >
            기본 정보만 입력해도 회의를 개설하거나 임시저장할 수 있습니다.
          </p>
          <span
            style={{
              display: "inline-block",
              fontSize: 13,
              padding: "8px 14px",
              borderRadius: 8,
              background: "var(--su-bg)",
              border: "1px solid var(--su-border)",
              borderLeft: "3px solid var(--su-primary)",
              color: "var(--su-text)",
              lineHeight: 1.45,
              maxWidth: "100%",
            }}
          >
            <strong style={{ color: "var(--su-text-muted, #64748b)" }}>
              현재 상태 —{" "}
            </strong>
            {headerHint}
          </span>
        </div>
      </div>

      <div style={{ maxWidth: 920, margin: "24px auto", padding: "0 32px 48px" }}>
        {error && (
          <div
            style={{
              padding: 16,
              background: "#FEE",
              border: "1px solid #FCC",
              borderRadius: 8,
              marginBottom: 24,
            }}
          >
            <p style={{ color: "#C33", margin: 0 }}>{error}</p>
          </div>
        )}

        <div
          style={{
            border: "1px solid var(--su-border)",
            borderRadius: 14,
            padding: "20px 20px 26px",
            background: "var(--su-card-bg)",
            boxShadow: "0 2px 14px rgba(15, 23, 42, 0.07)",
          }}
        >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 0,
          }}
        >
          <MeetingBasicInfoSection
            committees={committees}
            committeeId={committeeId}
            onCommitteeChange={setCommitteeId}
            title={title}
            onTitleChange={setTitle}
            meetingDate={meetingDate}
            onMeetingDateChange={setMeetingDate}
            meetingTime={meetingTime}
            onMeetingTimeChange={setMeetingTime}
          />

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--su-border)",
              margin: "18px 0",
            }}
          />

          <MeetingOptionsSection
            meetingMode={meetingMode}
            onMeetingModeChange={setMeetingMode}
            location={location}
            onLocationChange={setLocation}
            zoomLink={zoomLink}
            onZoomLinkChange={setZoomLink}
            agendaDeadline={agendaDeadline}
            onAgendaDeadlineChange={setAgendaDeadline}
            description={description}
            onDescriptionChange={setDescription}
          />

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--su-border)",
              margin: "18px 0",
            }}
          />

          <CommitteeStatusPanel committee={selectedCommittee} />

          <hr
            style={{
              border: "none",
              borderTop: "1px solid var(--su-border)",
              margin: "18px 0",
            }}
          />

          <MeetingCreateActions
            loading={loading}
            canSave={canSave}
            canOpenMeeting={canOpenMeeting}
            onSaveDraft={() => submitMeeting("draft")}
            onOpenMeeting={() => submitMeeting("open")}
          />
        </div>
        </div>

      </div>
    </div>
  );
}

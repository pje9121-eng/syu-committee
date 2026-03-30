"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";

interface Meeting {
  id: number;
  title: string;
  committeeId: number;
  committeeName?: string;
  scheduledAt: string | null;
  location?: string;
  zoomLink?: string;
  agendaDeadline: string | null;
  description?: string;
}

function readAuthToken(): string | null {
  return localStorage.getItem("accessToken") || localStorage.getItem("token");
}

export default function EditMeetingPage() {
  const router = useRouter();
  const params = useParams();
  const meetingId = params?.id;

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [location, setLocation] = useState("");
  const [zoomLink, setZoomLink] = useState("");
  const [agendaDeadline, setAgendaDeadline] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (meetingId) loadData();
  }, [meetingId]);

  const loadData = async () => {
    try {
      const token = readAuthToken();
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const meetingRes = await fetch(`/api/meetings/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!meetingRes.ok) throw new Error("회의 정보를 불러올 수 없습니다.");

      const meetingData = await meetingRes.json();
      setMeeting(meetingData);
      setTitle(meetingData.title);
      setScheduledAt(
        meetingData.scheduledAt
          ? meetingData.scheduledAt.slice(0, 16)
          : "",
      );
      setLocation(meetingData.location || "");
      setZoomLink(meetingData.zoomLink || "");
      setAgendaDeadline(
        meetingData.agendaDeadline
          ? meetingData.agendaDeadline.slice(0, 16)
          : "",
      );
      setDescription(meetingData.description || "");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError("회의 제목을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const token = readAuthToken();
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const response = await fetch(`/api/meetings/${meetingId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          scheduledAt: scheduledAt
            ? new Date(scheduledAt).toISOString()
            : null,
          location: location.trim() || undefined,
          zoomLink: zoomLink.trim() || undefined,
          agendaDeadline: agendaDeadline
            ? new Date(agendaDeadline).toISOString()
            : null,
          description: description.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          (errorData as { message?: string }).message || "회의 수정 실패",
        );
      }

      alert("회의가 수정되었습니다.");
      router.push(`/meetings/${meetingId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  if (error && !meeting) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#C33" }}>{error}</p>
        <Link
          href="/meetings"
          style={{
            marginTop: 16,
            display: "inline-block",
            color: "var(--su-primary)",
            textDecoration: "none",
          }}
        >
          ← 회의 목록으로
        </Link>
      </div>
    );
  }

  const label: CSSProperties = {
    display: "block",
    fontSize: 14,
    fontWeight: 600,
    color: "var(--su-text)",
    marginBottom: 8,
  };

  const input: CSSProperties = {
    width: "100%",
    padding: 12,
    border: "1px solid var(--su-border)",
    borderRadius: 8,
    fontSize: 14,
    background: "var(--su-bg)",
    color: "var(--su-text)",
  };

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
            href={`/meetings/${meetingId}`}
            style={{
              fontSize: 14,
              color: "var(--su-primary)",
              textDecoration: "none",
              marginBottom: 12,
              display: "inline-block",
            }}
          >
            ← 회의 상세
          </Link>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 700,
              color: "var(--su-text)",
              margin: "0 0 6px",
            }}
          >
            회의 수정
          </h1>
          {meeting?.committeeName ? (
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: "var(--su-text-muted, #64748b)",
              }}
            >
              {meeting.committeeName}
            </p>
          ) : null}
        </div>
      </div>

      <div style={{ maxWidth: 880, margin: "28px auto", padding: "0 32px 48px" }}>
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
            background: "var(--su-card-bg)",
            border: "1px solid var(--su-border)",
            borderLeft: "4px solid var(--su-primary)",
            borderRadius: 12,
            padding: "28px 32px",
            boxShadow: "0 1px 2px rgba(15, 23, 42, 0.06)",
          }}
        >
          <p
            style={{
              fontSize: 13,
              color: "var(--su-text-muted, #64748b)",
              margin: "0 0 20px",
              lineHeight: 1.55,
            }}
          >
            일시·마감은 비워 두면 미정으로 저장됩니다. 참석자 명단은 이 화면에서
            변경하지 않으며, 별도 메뉴에서 관리합니다.
          </p>

          <div style={{ marginBottom: 22 }}>
            <label htmlFor="edit-title" style={label}>
              회의 제목 <span style={{ color: "#c33" }}>*</span>
            </label>
            <input
              id="edit-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={input}
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 18,
              marginBottom: 22,
            }}
          >
            <div>
              <label htmlFor="edit-scheduled" style={label}>
                회의 일시
              </label>
              <input
                id="edit-scheduled"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                style={input}
              />
            </div>
            <div>
              <label htmlFor="edit-deadline" style={label}>
                안건 제출 마감
              </label>
              <input
                id="edit-deadline"
                type="datetime-local"
                value={agendaDeadline}
                onChange={(e) => setAgendaDeadline(e.target.value)}
                style={input}
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 18,
              marginBottom: 22,
            }}
          >
            <div>
              <label htmlFor="edit-location" style={label}>
                회의 장소
              </label>
              <input
                id="edit-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                style={input}
              />
            </div>
            <div>
              <label htmlFor="edit-zoom" style={label}>
                Zoom 링크
              </label>
              <input
                id="edit-zoom"
                type="url"
                value={zoomLink}
                onChange={(e) => setZoomLink(e.target.value)}
                style={input}
              />
            </div>
          </div>

          <div style={{ marginBottom: 28 }}>
            <label htmlFor="edit-desc" style={label}>
              회의 설명
            </label>
            <textarea
              id="edit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              style={{ ...input, resize: "vertical" }}
            />
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <Link
              href={`/meetings/${meetingId}`}
              style={{
                padding: "12px 22px",
                background: "var(--su-bg)",
                border: "1px solid var(--su-border)",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 600,
                color: "var(--su-text)",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              취소
            </Link>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              style={{
                padding: "12px 22px",
                background: "var(--su-primary)",
                border: "none",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 600,
                color: "white",
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.6 : 1,
              }}
            >
              {submitting ? "저장 중..." : "수정 완료"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

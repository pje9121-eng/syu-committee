"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Save, Send, AlertTriangle, Trash2 } from "lucide-react";
import SectionList from "@/components/agenda/section-list";
import type { AgendaSection } from "@/components/agenda/section-card";
import ExcelUploadModal from "@/components/agenda/excel-upload-modal";
import AgendaPreview from "@/components/agenda/agenda-preview";
import { getDisplayBlocksFromContentJson } from "@/lib/agenda-content-display";
import { blocksToSections } from "@/lib/agenda-sections-io";
import type { AgendaContent } from "@/lib/agenda-types";

interface Agenda {
  id: number;
  title: string;
  contentJson: AgendaContent;
  meeting: {
    id: number;
    title: string;
  };
  status: string;
}

interface Template {
  id: number;
  name: string;
  description?: string;
  contentJson: { blocks: unknown[] };
  isActive: boolean;
}

const FALLBACK_SECTIONS: AgendaSection[] = [
  {
    id: "section-1",
    title: "사업명",
    content: "",
    order: 0,
    isRequired: true,
  },
  {
    id: "section-2",
    title: "사업내용",
    content: "",
    order: 1,
    isRequired: true,
  },
];

export default function EditAgendaPage() {
  const router = useRouter();
  const params = useParams();
  const agendaId = params?.id as string | undefined;

  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<AgendaSection[]>(FALLBACK_SECTIONS);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const previewDisplayBlocks = useMemo(
    () => getDisplayBlocksFromContentJson({ blocks: [], sections }),
    [sections],
  );

  const sectionsToContentBlocks = () =>
    sections.map((section) => ({
      type: "paragraph" as const,
      title: section.title,
      text: section.content,
      isRequired: section.isRequired,
    }));

  useEffect(() => {
    if (agendaId) {
      void fetchAgenda();
      void fetchTemplates();
    }
  }, [agendaId]);

  const fetchTemplates = async () => {
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) return;
      const response = await fetch("/api/agenda-templates?activeOnly=true", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) setTemplates(await response.json());
    } catch {
      /* ignore */
    }
  };

  const fetchAgenda = async () => {
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }

      const response = await fetch(`/api/agenda-items/${agendaId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("안건 조회 실패");

      const data = (await response.json()) as Agenda;

      if (data.status !== "draft") {
        alert("임시저장 상태의 안건만 수정할 수 있습니다.");
        router.replace("/dashboard");
        return;
      }

      setAgenda(data);
      setTitle(data.title);
      const loaded = blocksToSections(data.contentJson || { blocks: [] });
      setSections(loaded.length > 0 ? loaded : FALLBACK_SECTIONS);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류");
    } finally {
      setLoading(false);
    }
  };

  const handleExcelImport = (importedSections: AgendaSection[]) => {
    if (sections.some((s) => s.content.trim())) {
      if (!confirm("기존 내용이 대체됩니다. 계속하시겠습니까?")) return;
    }
    setSections(importedSections);
  };

  const handleSave = async (isDraft: boolean) => {
    if (!title.trim()) {
      setError("안건 제목을 입력해주세요.");
      return;
    }
    if (!sections.some((s) => s.content.trim())) {
      setError("안건 내용을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) throw new Error("로그인이 필요합니다.");

      const response = await fetch(`/api/agenda-items/${agendaId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          contentJson: {
            blocks: sectionsToContentBlocks(),
            sections,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          (errorData as { message?: string }).message || "안건 수정 실패",
        );
      }

      if (!isDraft) {
        const submitResponse = await fetch(
          `/api/agenda-items/${agendaId}/submit`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (!submitResponse.ok) {
          let submitMsg = "안건 제출 실패";
          try {
            const errBody = (await submitResponse.json()) as {
              message?: string | string[];
            };
            const m = errBody?.message;
            if (typeof m === "string" && m.trim()) submitMsg = m;
            else if (Array.isArray(m))
              submitMsg = m.map((x: unknown) => String(x)).join(", ");
          } catch {
            /* ignore */
          }
          throw new Error(submitMsg);
        }
      }

      alert(isDraft ? "저장되었습니다." : "제출되었습니다.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류");
    } finally {
      setSubmitting(false);
      setShowPreview(false);
    }
  };

  const handleDelete = async () => {
    if (!agendaId) return;
    if (
      !confirm(
        "이 안건을 삭제할까요? 삭제 후에는 복구할 수 없습니다.",
      )
    ) {
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) throw new Error("로그인이 필요합니다.");
      const res = await fetch(`/api/agenda-items/${agendaId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          (errBody as { message?: string }).message || "삭제에 실패했습니다.",
        );
      }
      alert("삭제되었습니다.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "오류");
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

  if (error && !agenda) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p style={{ color: "#C33" }}>{error}</p>
        <Link
          href="/dashboard"
          style={{
            marginTop: 16,
            display: "inline-block",
            color: "var(--su-primary)",
            textDecoration: "none",
          }}
        >
          ← 대시보드로
        </Link>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--su-bg-light)" }}>
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          background: "var(--su-bg-white)",
          padding: "8px 24px",
          borderBottom: "1px solid var(--su-border-light)",
          boxShadow: "var(--su-shadow-sm)",
        }}
      >
        <div
          style={{
            maxWidth: "var(--su-max-width)",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button
              type="button"
              onClick={() => router.replace("/dashboard")}
              style={{
                color: "var(--su-primary)",
                fontSize: 13,
                fontWeight: 600,
                textDecoration: "none",
                background: "none",
                border: "none",
                padding: 0,
                cursor: "pointer",
                font: "inherit",
              }}
            >
              ← 대시보드
            </button>
            <h1
              style={{
                fontSize: 16,
                fontWeight: 600,
                margin: 0,
                color: "var(--su-text-primary)",
                letterSpacing: "-0.02em",
              }}
            >
              안건 수정
            </h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              style={{
                padding: "6px 12px",
                background: "var(--su-bg-white)",
                border: "1px solid var(--su-border-default)",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                cursor: "pointer",
              }}
            >
              미리보기
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={submitting}
              style={{
                padding: "6px 12px",
                background: "var(--su-bg-white)",
                border: "1px solid var(--su-border-default)",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.65 : 1,
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Save size={14} />
              저장
            </button>
            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={submitting}
              style={{
                padding: "6px 14px",
                background: "var(--su-primary)",
                border: "none",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-bg-white)",
                cursor: submitting ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
                boxShadow: "var(--su-shadow-sm)",
                opacity: submitting ? 0.75 : 1,
              }}
            >
              <Send size={14} />
              {submitting ? "처리 중..." : "저장 후 제출"}
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={submitting}
              style={{
                padding: "6px 12px",
                background: "var(--su-bg-white)",
                border: "1px solid var(--su-danger)",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-danger)",
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.65 : 1,
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Trash2 size={14} />
              삭제
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "var(--su-max-width)", margin: "0 auto", padding: "20px 24px 40px" }}>
        {error && agenda && (
          <div
            style={{
              padding: 16,
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: 12,
              marginBottom: 20,
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
            }}
          >
            <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
            <p style={{ color: "#b91c1c", margin: 0, fontSize: 14 }}>{error}</p>
          </div>
        )}

        <div
          style={{
            background: "white",
            borderRadius: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
            overflow: "hidden",
          }}
        >
          <div style={{ padding: "22px 28px 32px" }}>
            {/* 회의 (고정) + 제목 */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 2.5fr",
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#374151",
                    marginBottom: 4,
                  }}
                >
                  회의
                </label>
                <div
                  style={{
                    padding: "8px 10px",
                    border: "1px solid #e5e7eb",
                    borderRadius: 6,
                    fontSize: 13,
                    background: "#f9fafb",
                    color: "#374151",
                  }}
                >
                  {agenda?.meeting.title || "—"}
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 11, color: "#9ca3af" }}>
                  회의는 변경할 수 없습니다.
                </p>
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#374151",
                    marginBottom: 4,
                  }}
                >
                  안건 제목 <span style={{ color: "#ef4444" }}>*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="안건 제목을 입력하세요"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #d1d5db",
                    borderRadius: 6,
                    fontSize: 13,
                    color: "#111827",
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 8 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#374151",
                  marginBottom: 10,
                }}
              >
                안건 내용 <span style={{ color: "#ef4444" }}>*</span>
                <span style={{ fontWeight: 400, fontSize: 12, color: "#9ca3af" }}>
                  새 안건 작성과 동일한 서식 · 드래그로 순서 변경
                </span>
              </label>
              <SectionList
                sections={sections}
                onChange={setSections}
                onExcelUpload={() => setShowExcelModal(true)}
                templates={templates}
              />
            </div>
          </div>
        </div>
      </div>

      <ExcelUploadModal
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        onImport={handleExcelImport}
        templates={templates}
      />

      {showPreview && (
        <AgendaPreview
          title={title}
          displayBlocks={previewDisplayBlocks}
          meeting={
            agenda
              ? {
                  id: agenda.meeting.id,
                  title: agenda.meeting.title,
                  scheduledAt: new Date().toISOString(),
                }
              : null
          }
          onClose={() => setShowPreview(false)}
          onEdit={() => setShowPreview(false)}
          onSubmit={() => void handleSave(false)}
          isSubmitting={submitting}
        />
      )}
    </div>
  );
}

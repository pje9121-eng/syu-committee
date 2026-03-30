"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Eye,
  Save,
  Send,
  Upload,
  X,
  AlertTriangle,
  CheckCircle,
  FileText,
  SpellCheck,
  Users,
  Loader2,
  UserPlus,
  ChevronDown,
} from "lucide-react";
import SectionList from "@/components/agenda/section-list";
import { AgendaSection } from "@/components/agenda/section-card";
import ExcelUploadModal from "@/components/agenda/excel-upload-modal";
import AgendaPreview from "@/components/agenda/agenda-preview";
import AIAssistantPanel from "@/components/agenda/ai-assistant-panel";
import { getDisplayBlocksFromContentJson } from "@/lib/agenda-content-display";
import { findLocalTypoCorrections } from "@/lib/korean-local-typo";

function agendaSectionHasBody(s: AgendaSection): boolean {
  if (s.sectionType === "table") {
    return (s.tableData?.rows || []).some((row) =>
      row.some((c) => c && !c.merged && !!c.text?.trim()),
    );
  }
  return s.content.trim().length > 0;
}

interface Meeting {
  id: number;
  title: string;
  scheduledAt: string;
  agendaDeadline: string;
  status: string;
  location?: string;
  committeeName?: string;
}

interface Template {
  id: number;
  name: string;
  description?: string;
  contentJson: {
    blocks: any[];
  };
  isActive: boolean;
}

interface AttachedFile {
  file: File;
  name: string;
  size: number;
  type: string;
}

interface ValidationError {
  field: string;
  message: string;
}

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/gif",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_FILES = 5;

// 초기 섹션 데이터
const INITIAL_SECTIONS: AgendaSection[] = [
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

export default function NewAgendaPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 사용자 정보
  const [user, setUser] = useState<any>(null);

  // 데이터
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  // 폼 상태
  const [selectedMeetingId, setSelectedMeetingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<AgendaSection[]>(INITIAL_SECTIONS);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  // 회의 참여자 (선택형)
  const [selectedParticipantRoles, setSelectedParticipantRoles] = useState<string[]>([]);
  const [customParticipants, setCustomParticipants] = useState("");

  // UI 상태
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [showValidation, setShowValidation] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // 오탈자 검증
  interface SpellItem {
    id: string;
    word: string;
    suggestion: string;
    context: string;
    type: "typo" | "warning" | "info";
    /** 발견 위치: title, section-{index} */
    location: string;
    locationLabel: string;
    /** 상세 설명 */
    info?: string;
    /** 수정 적용됨 여부 */
    applied?: boolean;
  }
  const [spellChecking, setSpellChecking] = useState(false);
  const [spellResults, setSpellResults] = useState<{
    found: number;
    items: SpellItem[];
    emptySections: string[];
    emptyFields: string[];
  } | null>(null);

  /** 자동·수동 임시저장이 동일 초안을 갱신하도록 ID 유지 */
  const [draftAgendaId, setDraftAgendaId] = useState<number | null>(null);
  const [autoSavedAt, setAutoSavedAt] = useState<number | null>(null);
  const autoSaveBusy = useRef(false);
  const draftAgendaIdRef = useRef<number | null>(null);
  const loadingRef = useRef(false);
  const manualSaveBusyRef = useRef(false);

  useEffect(() => {
    draftAgendaIdRef.current = draftAgendaId;
  }, [draftAgendaId]);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
    const userStr = localStorage.getItem("user");

    if (!token || !userStr) {
      router.push("/auth/login");
      return;
    }

    try {
      setUser(JSON.parse(userStr));
    } catch {
      router.push("/auth/login");
      return;
    }

    fetchMeetings();
    fetchTemplates();
  }, [router]);

  useEffect(() => {
    setDraftAgendaId(null);
    setAutoSavedAt(null);
  }, [selectedMeetingId]);

  const fetchMeetings = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) return;

      const response = await fetch("/api/meetings", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("회의 목록 조회 실패");

      const data = await response.json();
      const availableMeetings = data.filter(
        (m: Meeting) =>
          new Date(m.agendaDeadline) > new Date() &&
          (m.status === "open" || m.status === "draft")
      );
      setMeetings(availableMeetings);
    } catch (err: any) {
      console.error("회의 목록 조회 실패:", err);
    }
  };

  const fetchTemplates = async () => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!token) return;

      const response = await fetch(
        "/api/agenda-templates?activeOnly=true",
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.ok) {
        setTemplates(await response.json());
      }
    } catch (err: any) {
      console.error("템플릿 조회 실패:", err);
    }
  };

  // 섹션을 contentBlocks 형식으로 변환 (저장용)
  const sectionsToContentBlocks = () => {
    return sections.map((section) => ({
      type: "paragraph",
      title: section.title,
      text: section.content,
      isRequired: section.isRequired,
    }));
  };

  // 엑셀 업로드 처리
  const handleExcelImport = (importedSections: AgendaSection[]) => {
    if (sections.some((s) => s.content.trim())) {
      if (!confirm("기존 내용이 대체됩니다. 계속하시겠습니까?")) {
        return;
      }
    }
    setSections(importedSections);
  };

  const handleSpellCheck = async () => {
    setSpellChecking(true);
    setSpellResults(null);

    // 검사할 텍스트 목록 생성
    const texts: { key: string; label: string; text: string }[] = [];

    if (title.trim()) {
      texts.push({ key: "title", label: "안건 제목", text: title });
    }
    sections.forEach((s, i) => {
      const label = s.title || `섹션 ${i + 1}`;
      if (s.title.trim()) {
        texts.push({ key: `section-title-${i}`, label: `${label} (제목)`, text: s.title });
      }
      if (s.sectionType === "table" && s.tableData?.rows) {
        s.tableData.rows.forEach((row, ri) => {
          row.forEach((cell, ci) => {
            if (!cell || cell.merged) return;
            const cellText = cell.text?.trim();
            if (cellText) {
              texts.push({
                key: `section-${i}-cell-${ri}-${ci}`,
                label: `${label} · 표 ${ri + 1}행×${ci + 1}열`,
                text: cellText,
              });
            }
          });
        });
      } else if (s.content.trim()) {
        texts.push({ key: `section-${i}`, label: label, text: s.content });
      }
    });

    const items: SpellItem[] = [];

    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");

      const response = await fetch("/api/spell-check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ texts }),
      });

      if (response.ok) {
        const data = await response.json();
        // API 결과를 SpellItem으로 변환
        let idx = 0;
        for (const result of data.results || []) {
          for (const correction of result.corrections || []) {
            items.push({
              id: `api-${result.key}-${idx}`,
              word: correction.wrong,
              suggestion: correction.correct,
              context: correction.context,
              type: "typo",
              location: result.key,
              locationLabel: result.label,
              info: correction.info,
            });
            idx++;
          }
        }
      } else {
        console.warn("맞춤법 검사 API 오류:", response.status);
      }
    } catch (err) {
      console.warn("맞춤법 검사 API 호출 실패:", err);
    }

    const spellMergeKey = (loc: string, w: string, c: string) => `${loc}\0${w}\0${c}`;
    const spellKeys = new Set<string>();
    for (const it of items) {
      spellKeys.add(spellMergeKey(it.location, it.word, it.suggestion));
    }
    let localIdx = 0;
    for (const t of texts) {
      for (const hit of findLocalTypoCorrections(t.text)) {
        const k = spellMergeKey(t.key, hit.wrong, hit.correct);
        if (spellKeys.has(k)) continue;
        if (!t.text.includes(hit.wrong)) continue;
        spellKeys.add(k);
        items.push({
          id: `local-${t.key}-${localIdx++}`,
          word: hit.wrong,
          suggestion: hit.correct,
          context: hit.context,
          type: "typo",
          location: t.key,
          locationLabel: t.label,
          info: hit.info,
        });
      }
    }

    // 제목이 너무 짧은 경우
    if (title.trim().length > 0 && title.trim().length < 5) {
      items.push({
        id: "title-short",
        word: "제목이 너무 짧음",
        suggestion: "안건 제목을 5자 이상으로 작성하세요",
        context: title,
        type: "warning",
        location: "title",
        locationLabel: "안건 제목",
        info: "안건 제목은 5자 이상 작성을 권장합니다.",
      });
    }

    // 미입력 섹션 파악
    const emptySectionNames: string[] = [];
    sections.forEach((s, i) => {
      if (!agendaSectionHasBody(s)) {
        emptySectionNames.push(s.title || `섹션 ${i + 1} (제목 없음)`);
      }
    });

    const emptyFields: string[] = [];
    if (!title.trim()) emptyFields.push("안건 제목");

    setSpellResults({
      found: items.length,
      items,
      emptySections: emptySectionNames,
      emptyFields,
    });
    setSpellChecking(false);
  };

  // 오탈자 수정 적용
  const applySpellFix = (item: SpellItem) => {
    const loc = item.location;
    const cellRe = /^section-(\d+)-cell-(\d+)-(\d+)$/;
    const cellM = loc.match(cellRe);
    if (cellM) {
      const idx = parseInt(cellM[1], 10);
      const ri = parseInt(cellM[2], 10);
      const ci = parseInt(cellM[3], 10);
      setSections((prev) =>
        prev.map((s, i) => {
          if (i !== idx || !s.tableData?.rows?.[ri]) return s;
          const newRows = s.tableData.rows.map((row, r) =>
            row.map((cell, c) => {
              if (r !== ri || c !== ci || !cell || cell.merged) return cell;
              const t = cell.text ?? "";
              return {
                ...cell,
                text: t.split(item.word).join(item.suggestion),
              };
            }),
          );
          return { ...s, tableData: { ...s.tableData, rows: newRows } };
        }),
      );
    } else if (loc === "title") {
      setTitle((prev) => prev.split(item.word).join(item.suggestion));
    } else if (loc.startsWith("section-title-")) {
      const idx = parseInt(loc.replace("section-title-", ""), 10);
      setSections((prev) => prev.map((s, i) =>
        i === idx ? { ...s, title: s.title.split(item.word).join(item.suggestion) } : s
      ));
    } else if (loc.startsWith("section-")) {
      const idx = parseInt(loc.replace("section-", ""), 10);
      setSections((prev) => prev.map((s, i) =>
        i === idx ? { ...s, content: s.content.split(item.word).join(item.suggestion) } : s
      ));
    }
    // 결과에서 적용됨 표시
    setSpellResults((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        found: prev.found - 1,
        items: prev.items.map((it) => it.id === item.id ? { ...it, applied: true } : it),
      };
    });
  };

  // 모든 오탈자 일괄 수정
  const applyAllSpellFixes = () => {
    if (!spellResults) return;
    const typoItems = spellResults.items.filter((it) => it.type === "typo" && !it.applied);
    for (const item of typoItems) {
      applySpellFix(item);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: AttachedFile[] = [];
    const errors: string[] = [];

    Array.from(files).forEach((file) => {
      if (attachedFiles.length + newFiles.length >= MAX_FILES) {
        errors.push(`최대 ${MAX_FILES}개의 파일만 첨부할 수 있습니다.`);
        return;
      }

      if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        errors.push(`${file.name}: 허용되지 않는 파일 형식입니다.`);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: 파일 크기가 10MB를 초과합니다.`);
        return;
      }

      newFiles.push({
        file,
        name: file.name,
        size: file.size,
        type: file.type,
      });
    });

    if (errors.length > 0) {
      alert(errors.join("\n"));
    }

    if (newFiles.length > 0) {
      setAttachedFiles([...attachedFiles, ...newFiles]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles(attachedFiles.filter((_, i) => i !== index));
  };

  // 검증
  const validateForm = (): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!selectedMeetingId) {
      errors.push({ field: "meeting", message: "회의를 선택해주세요." });
    }

    if (!title.trim()) {
      errors.push({ field: "title", message: "안건 제목을 입력해주세요." });
    } else if (title.trim().length < 5) {
      errors.push({ field: "title", message: "안건 제목은 5자 이상 입력해주세요." });
    }

    const hasContent = sections.some(agendaSectionHasBody);
    if (!hasContent) {
      errors.push({ field: "content", message: "안건 내용을 입력해주세요." });
    }

    sections.forEach((section) => {
      if (section.isRequired && !agendaSectionHasBody(section)) {
        errors.push({
          field: `section-${section.id}`,
          message: `'${section.title}' 섹션은 필수 입력입니다.`,
        });
      }
    });

    return errors;
  };

  const handlePreview = () => {
    setShowPreview(true);
  };

  const buildContentJson = useCallback(
    () => ({ blocks: sectionsToContentBlocks(), sections }),
    [sections],
  );

  const handleSave = async (isDraft: boolean) => {
    if (!isDraft) {
      const errors = validateForm();
      const criticalErrors = errors.filter(
        (e) => e.field === "meeting" || e.field === "title" || e.field === "content"
      );
      if (criticalErrors.length > 0) {
        setValidationErrors(errors);
        setShowValidation(true);
        setError(criticalErrors.map((e) => e.message).join("\n"));
        return;
      }
    } else {
      if (!selectedMeetingId) {
        setError("회의를 선택해주세요.");
        return;
      }
    }

    manualSaveBusyRef.current = true;
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const contentJson = buildContentJson();
      const saveTitle = title.trim() || "(제목 없음)";

      let agendaId = draftAgendaId;

      if (agendaId) {
        const patchRes = await fetch(`/api/agenda-items/${agendaId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: saveTitle,
            contentJson,
          }),
        });
        if (!patchRes.ok) {
          const errorData = await patchRes.json().catch(() => ({}));
          throw new Error(errorData.message || "안건 수정(임시저장) 실패");
        }
      } else {
        const response = await fetch("/api/agenda-items", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            meetingId: selectedMeetingId,
            title: saveTitle,
            type: "direct",
            status: "draft",
            contentJson,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "안건 생성 실패");
        }

        const data = await response.json();
        agendaId = data.id;
        setDraftAgendaId(data.id);
      }

      if (attachedFiles.length > 0) {
        const formData = new FormData();
        attachedFiles.forEach((af) => {
          formData.append("files", af.file);
        });

        try {
          await fetch(`/api/agenda-items/${agendaId}/attachments`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
        } catch (uploadErr) {
          console.error("파일 업로드 실패:", uploadErr);
        }
      }

      if (!isDraft) {
        const submitResponse = await fetch(`/api/agenda-items/${agendaId}/submit`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!submitResponse.ok) {
          let submitMsg = "안건 제출 실패";
          try {
            const errBody = await submitResponse.json();
            const m = errBody?.message;
            if (typeof m === "string" && m.trim()) submitMsg = m;
            else if (Array.isArray(m) && m.length)
              submitMsg = m.map((x: unknown) => String(x)).join(", ");
          } catch {
            /* 본문 없음 */
          }
          throw new Error(submitMsg);
        }
      }

      setAutoSavedAt(Date.now());

      if (isDraft) {
        setToast({ message: "임시저장이 완료되었습니다", type: "success" });
        setTimeout(() => setToast(null), 3000);
      } else {
        setToast({ message: "안건이 제출되었습니다", type: "success" });
        setTimeout(() => {
          setToast(null);
          router.push("/dashboard");
        }, 1500);
        return;
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      manualSaveBusyRef.current = false;
      setLoading(false);
      setShowPreview(false);
    }
  };

  useEffect(() => {
    if (!selectedMeetingId) return;

    const hasMeaningfulInput =
      title.trim().length > 0 ||
      sections.some((s) => {
        if (s.sectionType === "table") {
          return (s.tableData?.rows || []).some((row) =>
            row.some((c) => c && !c.merged && !!c.text?.trim()),
          );
        }
        return s.content.trim().length > 0 || s.title.trim().length > 0;
      });

    if (!hasMeaningfulInput) return;

    const timer = setTimeout(async () => {
      if (autoSaveBusy.current || loadingRef.current || manualSaveBusyRef.current) return;
      autoSaveBusy.current = true;
      try {
        const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
        if (!token) return;

        const contentJson = { blocks: sectionsToContentBlocks(), sections };
        const saveTitle = title.trim() || "(제목 없음)";
        let id = draftAgendaIdRef.current;

        if (id) {
          const patchRes = await fetch(`/api/agenda-items/${id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ title: saveTitle, contentJson }),
          });
          if (!patchRes.ok) return;
        } else {
          const res = await fetch("/api/agenda-items", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              meetingId: selectedMeetingId,
              title: saveTitle,
              type: "direct",
              status: "draft",
              contentJson,
            }),
          });
          if (!res.ok) return;
          const data = await res.json();
          id = data.id;
          setDraftAgendaId(data.id);
        }
        setAutoSavedAt(Date.now());
      } catch (e) {
        console.warn("자동 임시저장 실패:", e);
      } finally {
        autoSaveBusy.current = false;
      }
    }, 2800);

    return () => clearTimeout(timer);
  }, [title, sections, selectedMeetingId]);

  const selectedMeeting = meetings.find((m) => m.id === selectedMeetingId) || null;

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const previewDisplayBlocks = useMemo(
    () => getDisplayBlocksFromContentJson({ blocks: [], sections }),
    [sections],
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--su-bg-light)" }}>
      {/* 상단 고정 바 — 대시보드·포털 톤 */}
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
            gap: 10,
          }}
        >
          <h1
            style={{
              fontSize: 16,
              fontWeight: 600,
              margin: 0,
              color: "var(--su-text-primary)",
              letterSpacing: "-0.02em",
            }}
          >
            새 안건 작성
          </h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {autoSavedAt != null && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  color: "var(--su-text-muted)",
                  whiteSpace: "nowrap",
                }}
                title="입력 후 자동으로 임시 저장된 시각입니다"
              >
                자동 저장{" "}
                {new Date(autoSavedAt).toLocaleTimeString("ko-KR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            )}
            <button
              type="button"
              onClick={handleSpellCheck}
              disabled={spellChecking}
              style={{
                padding: "6px 12px",
                background: !spellResults
                  ? "var(--su-bg-soft)"
                  : spellResults.items.filter((it) => it.type === "typo" && !it.applied).length >
                      0
                    ? "var(--su-bg-light)"
                    : "var(--su-bg-soft)",
                border: `1px solid ${
                  !spellResults
                    ? "var(--su-border-light)"
                    : spellResults.items.filter((it) => it.type === "typo" && !it.applied).length >
                        0
                      ? "var(--su-border-default)"
                      : "var(--su-border-light)"
                }`,
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: !spellResults
                  ? "var(--su-text-secondary)"
                  : spellResults.items.filter((it) => it.type === "typo" && !it.applied).length > 0
                    ? "var(--su-danger)"
                    : "var(--su-text-secondary)",
                cursor: spellChecking ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              {spellChecking ? <Loader2 size={14} className="animate-spin" /> : <SpellCheck size={14} />}
              {spellChecking
                ? "검사중"
                : spellResults
                  ? (() => {
                      const r = spellResults.items.filter(
                        (it) => it.type === "typo" && !it.applied,
                      ).length;
                      return r > 0 ? `오탈자 ${r}건` : "검사완료";
                    })()
                  : "오탈자"}
            </button>
            <div
              style={{
                width: 1,
                height: 18,
                background: "var(--su-border-light)",
              }}
            />
            <button
              type="button"
              onClick={handlePreview}
              style={{
                padding: "6px 12px",
                background: "var(--su-bg-white)",
                border: "1px solid var(--su-border-default)",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Eye size={14} />
              미리보기
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={loading}
              style={{
                padding: "6px 12px",
                background: "var(--su-bg-white)",
                border: "1px solid var(--su-border-default)",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.55 : 1,
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Save size={14} />
              임시저장
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={loading}
              style={{
                padding: "6px 14px",
                background: "var(--su-primary)",
                border: "none",
                borderRadius: "var(--su-radius-sm)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--su-bg-white)",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.7 : 1,
                display: "flex",
                alignItems: "center",
                gap: 5,
                boxShadow: "var(--su-shadow-sm)",
              }}
            >
              <Send size={14} />
              {loading ? "처리 중..." : "제출하기"}
            </button>
          </div>
        </div>
        {/* 오탈자 결과 요약 — 헤더 바로 아래 */}
        {spellResults && spellResults.items.length > 0 && (
          <div
            style={{
              maxWidth: "var(--su-max-width)",
              margin: "0 auto",
              paddingTop: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                flexWrap: "wrap",
                padding: "8px 10px",
                borderRadius: "var(--su-radius-sm)",
                background: "var(--su-bg-light)",
                border: "1px solid var(--su-border-light)",
              }}
            >
              {spellResults.items.filter((it) => it.type === "typo" && !it.applied).length >
                1 && (
                <button
                  type="button"
                  onClick={applyAllSpellFixes}
                  style={{
                    padding: "4px 10px",
                    background: "var(--su-bg-white)",
                    border: "1px solid var(--su-border-default)",
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    color: "var(--su-danger)",
                    cursor: "pointer",
                  }}
                >
                  모두 수정
                </button>
              )}
              {spellResults.items.map((item) => (
                <span
                  key={item.id}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "2px 8px",
                    borderRadius: 6,
                    fontSize: 11,
                    background: item.applied
                      ? "var(--su-bg-soft)"
                      : item.type === "typo"
                        ? "var(--su-bg-light)"
                        : "var(--su-bg-soft)",
                    border: `1px solid var(--su-border-light)`,
                    color: "var(--su-text-secondary)",
                  }}
                >
                  <s
                    style={{
                      color: "#dc2626",
                      textDecoration: "line-through",
                      textDecorationColor: "#dc2626",
                    }}
                  >
                    {item.word}
                  </s>
                  <span style={{ color: "#94a3b8" }}>→</span>
                  <strong style={{ color: "#2563eb", fontWeight: 600 }}>{item.suggestion}</strong>
                  {item.type === "typo" && !item.applied && (
                    <button
                      type="button"
                      onClick={() => applySpellFix(item)}
                      style={{
                        marginLeft: 2,
                        padding: "0 5px",
                        background: "var(--su-bg-white)",
                        border: "1px solid var(--su-border-default)",
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 600,
                        color: "var(--su-primary)",
                        cursor: "pointer",
                      }}
                    >
                      수정
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ maxWidth: "var(--su-max-width)", margin: "0 auto", padding: "16px 24px 32px" }}>
        {/* 에러 메시지 */}
        {error && (
          <div
            style={{
              padding: 16,
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: 12,
              marginBottom: 24,
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <p style={{ color: "#dc2626", margin: 0, fontWeight: 600, marginBottom: 4 }}>
                입력 오류
              </p>
              <p style={{ color: "#b91c1c", margin: 0, fontSize: 14, whiteSpace: "pre-line" }}>
                {error}
              </p>
            </div>
          </div>
        )}

        {/* 검증 결과 */}
        {showValidation && validationErrors.length > 0 && (
          <div
            style={{
              padding: 16,
              background: "#fffbeb",
              border: "1px solid #fde047",
              borderRadius: 12,
              marginBottom: 24,
            }}
          >
            <p style={{ color: "#ca8a04", margin: 0, fontWeight: 600, marginBottom: 8 }}>
              검증 결과
            </p>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {validationErrors.map((err, i) => (
                <li key={i} style={{ color: "#a16207", fontSize: 14, marginBottom: 4 }}>
                  {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          {/* 메인 폼 */}
          <div
            style={{
              background: "white",
              borderRadius: 16,
              boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
              overflow: "hidden",
              minWidth: 0,
            }}
          >
            <div style={{ padding: "20px 28px" }}>
              {/* 회의 선택 + 안건 제목 */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2.5fr", gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                    회의 <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <select
                    value={selectedMeetingId || ""}
                    onChange={(e) => setSelectedMeetingId(Number(e.target.value) || null)}
                    style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13, background: "white", color: "#111827" }}
                  >
                    <option value="">회의를 선택하세요</option>
                    {meetings.map((meeting) => (
                      <option key={meeting.id} value={meeting.id}>
                        {meeting.title} (마감: {new Date(meeting.agendaDeadline).toLocaleDateString("ko-KR")})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                    안건 제목 <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="안건 제목을 입력하세요"
                    style={{ width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13, color: "#111827" }}
                  />
                  {title.trim() && (
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280" }}>
                      다음과 같이 {title.trim()}{(() => {
                        const last = title.trim().charCodeAt(title.trim().length - 1);
                        return (last - 0xAC00) >= 0 && (last - 0xAC00) % 28 !== 0 ? "을" : "를";
                      })()} 제안함
                    </p>
                  )}
                </div>
              </div>

              

              {/* 회의 참여자 */}
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "flex", alignItems: "center", gap: 4 }}>
                    <Users size={13} color="#6b7280" />
                    참여자
                  </span>
                  {[
                    { value: "행정위원회 위원(부서장)", label: "행정위원회 위원(부서장)", color: "#3b82f6" },
                    { value: "기타", label: "기타 (직접 입력)", color: "#6b7280" },
                  ].map((role) => (
                    <label
                      key={role.value}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedParticipantRoles.includes(role.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedParticipantRoles((prev) => [...prev, role.value]);
                          } else {
                            setSelectedParticipantRoles((prev) =>
                              prev.filter((r) => r !== role.value)
                            );
                            if (role.value === "기타") {
                              setCustomParticipants("");
                            }
                          }
                        }}
                        style={{ width: 14, height: 14, accentColor: role.color, cursor: "pointer" }}
                      />
                      <span style={{ color: selectedParticipantRoles.includes(role.value) ? role.color : "#374151", fontWeight: selectedParticipantRoles.includes(role.value) ? 600 : 400 }}>
                        {role.label}
                      </span>
                    </label>
                  ))}
                </div>

                {/* 기타 선택 시 직접 입력 */}
                {selectedParticipantRoles.includes("기타") && (
                  <div
                    style={{
                      marginTop: 4,
                      padding: 12,
                      background: "#f9fafb",
                      border: "1px solid #e5e7eb",
                      borderRadius: 8,
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#6b7280",
                        marginBottom: 6,
                      }}
                    >
                      <UserPlus size={12} />
                      참석자 직접 입력
                    </label>
                    <textarea
                      value={customParticipants}
                      onChange={(e) => setCustomParticipants(e.target.value)}
                      placeholder={"이름(직책)을 입력하세요\n예: 홍길동(총무처장), 김철수(외부위원)"}
                      rows={2}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #d1d5db",
                        borderRadius: 6,
                        fontSize: 13,
                        color: "#111827",
                        resize: "vertical",
                        lineHeight: 1.5,
                      }}
                    />
                  </div>
                )}

                {/* 선택된 참여자 태그 표시 */}
                {(selectedParticipantRoles.length > 0) && (
                  <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {selectedParticipantRoles
                      .filter((r) => r !== "기타")
                      .map((role, i) => (
                        <span
                          key={`role-${i}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            padding: "4px 10px",
                            background: "#eff6ff",
                            color: "#1e40af",
                            borderRadius: 12,
                            fontSize: 12,
                            fontWeight: 500,
                          }}
                        >
                          <Users size={11} />
                          {role}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedParticipantRoles((prev) =>
                                prev.filter((r) => r !== role)
                              )
                            }
                            style={{
                              background: "none",
                              border: "none",
                              padding: 0,
                              cursor: "pointer",
                              color: "#93c5fd",
                              display: "flex",
                              marginLeft: 2,
                            }}
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    {selectedParticipantRoles.includes("기타") &&
                      customParticipants
                        .split(/[,\n]/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                        .map((name, i) => (
                          <span
                            key={`custom-${i}`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "4px 10px",
                              background: "#f3f4f6",
                              color: "#374151",
                              borderRadius: 12,
                              fontSize: 12,
                              fontWeight: 500,
                            }}
                          >
                            <UserPlus size={11} />
                            {name}
                          </span>
                        ))}
                  </div>
                )}
              </div>

              {/* 안건 내용 - 섹션 카드 리스트 */}
              <div style={{ marginBottom: 16 }}>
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
                  <span
                    style={{
                      fontWeight: 400,
                      fontSize: 12,
                      color: "#9ca3af",
                    }}
                  >
                    드래그로 순서 변경
                  </span>
                </label>

                <SectionList
                  sections={sections}
                  onChange={setSections}
                  onExcelUpload={() => setShowExcelModal(true)}
                  templates={templates}
                />
              </div>

              {/* 작성 상태 + 오탈자 검사 */}
              <div style={{ marginBottom: 16, padding: 16, background: "#f9fafb", borderRadius: 10, border: "1px solid #e5e7eb" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                  {/* 작성 상태 인디케이터 */}
                  <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13, color: "#6b7280" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {title.trim() ? <CheckCircle size={14} color="#10b981" /> : <div style={{ width: 14, height: 14, borderRadius: 7, border: "2px solid #d1d5db" }} />}
                      제목
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {sections.some(agendaSectionHasBody) ? <CheckCircle size={14} color="#10b981" /> : <div style={{ width: 14, height: 14, borderRadius: 7, border: "2px solid #d1d5db" }} />}
                      내용 ({sections.filter(agendaSectionHasBody).length}/{sections.length})
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {sections.filter(s => s.isRequired).every(agendaSectionHasBody) ? <CheckCircle size={14} color="#10b981" /> : <div style={{ width: 14, height: 14, borderRadius: 7, border: "2px solid #d1d5db" }} />}
                      필수
                    </span>
                  </div>

                  {/* 오탈자 검사 버튼 */}
                  <button
                    type="button"
                    onClick={handleSpellCheck}
                    disabled={spellChecking}
                    style={{
                      padding: "7px 14px",
                      background: !spellResults ? "#faf5ff" : spellResults.items.filter(it => it.type === "typo" && !it.applied).length > 0 ? "#fef2f2" : "#f0fdf4",
                      border: `1px solid ${!spellResults ? "#e9d5ff" : spellResults.items.filter(it => it.type === "typo" && !it.applied).length > 0 ? "#fecaca" : "#bbf7d0"}`,
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 500,
                      color: !spellResults ? "#7c3aed" : spellResults.items.filter(it => it.type === "typo" && !it.applied).length > 0 ? "#991b1b" : "#166534",
                      cursor: spellChecking ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {spellChecking ? <Loader2 size={14} className="animate-spin" /> : <SpellCheck size={14} />}
                    {spellChecking ? "검사 중..." : spellResults
                      ? (() => {
                          const remaining = spellResults.items.filter(it => it.type === "typo" && !it.applied).length;
                          if (remaining > 0) return `오탈자 ${remaining}건`;
                          return "검사 완료";
                        })()
                      : "오탈자 검사"}
                  </button>
                </div>

                {/* 오탈자 결과 */}
                {spellResults && spellResults.items.length > 0 && (
                  <div style={{ marginTop: 10, maxHeight: 200, overflowY: "auto", fontSize: 12 }}>
                    {spellResults.items.filter(it => it.type === "typo" && !it.applied).length > 1 && (
                      <button
                        type="button"
                        onClick={applyAllSpellFixes}
                        style={{
                          width: "100%", padding: "6px 10px", marginBottom: 6,
                          background: "#dc2626", border: "none", borderRadius: 6,
                          fontSize: 12, fontWeight: 600, color: "white", cursor: "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                        }}
                      >
                        <CheckCircle size={12} />
                        오탈자 {spellResults.items.filter(it => it.type === "typo" && !it.applied).length}건 모두 수정
                      </button>
                    )}
                    {spellResults.items.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          padding: "6px 10px",
                          background: item.applied ? "#f0fdf4" : item.type === "typo" ? "#fef2f2" : "#fffbeb",
                          border: `1px solid ${item.applied ? "#bbf7d0" : item.type === "typo" ? "#fecaca" : "#fde68a"}`,
                          borderRadius: 6, marginBottom: 3, opacity: item.applied ? 0.6 : 1,
                          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, fontWeight: 700,
                            background: item.applied ? "#dcfce7" : item.type === "typo" ? "#fee2e2" : "#fef3c7",
                            color: item.applied ? "#166534" : item.type === "typo" ? "#dc2626" : "#d97706",
                          }}>
                            {item.applied ? "수정됨" : item.type === "typo" ? "오탈자" : "주의"}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
                            <s
                              style={{
                                color: "#dc2626",
                                textDecoration: "line-through",
                                textDecorationColor: "#dc2626",
                              }}
                            >
                              {item.word}
                            </s>
                            <span style={{ color: "#94a3b8" }}>→</span>
                            <strong style={{ color: "#2563eb", fontWeight: 600 }}>{item.suggestion}</strong>
                          </span>
                          <span style={{ fontSize: 10, color: "#94a3b8" }}>{item.locationLabel}</span>
                        </div>
                        {item.type === "typo" && !item.applied && (
                          <button type="button" onClick={() => applySpellFix(item)}
                            style={{ padding: "2px 8px", background: "#dc2626", border: "none", borderRadius: 4, fontSize: 11, fontWeight: 600, color: "white", cursor: "pointer", whiteSpace: "nowrap" }}>
                            수정
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 파일 첨부 */}
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 14,
                    fontWeight: 600,
                    color: "#374151",
                    marginBottom: 8,
                  }}
                >
                  첨부파일 (선택사항)
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif"
                  style={{ display: "none" }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    padding: 24,
                    background: "#f9fafb",
                    border: "2px dashed #d1d5db",
                    borderRadius: 10,
                    textAlign: "center",
                    cursor: "pointer",
                    transition: "all 0.2s",
                  }}
                >
                  <Upload size={24} color="#9ca3af" style={{ marginBottom: 8 }} />
                  <p style={{ color: "#6b7280", margin: 0, fontSize: 14 }}>
                    클릭하여 파일 첨부 (최대 {MAX_FILES}개, 각 10MB 이하)
                  </p>
                  <p style={{ color: "#9ca3af", margin: "4px 0 0 0", fontSize: 12 }}>
                    PDF, Word, Excel, 이미지 파일 지원
                  </p>
                </div>

                {attachedFiles.length > 0 && (
                  <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                    {attachedFiles.map((file, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "10px 14px",
                          background: "#f3f4f6",
                          borderRadius: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <FileText size={16} color="#6b7280" />
                          <span style={{ fontSize: 13, color: "#374151" }}>{file.name}</span>
                          <span style={{ fontSize: 12, color: "#9ca3af" }}>
                            ({formatFileSize(file.size)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(index)}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: 4,
                          }}
                        >
                          <X size={16} color="#ef4444" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* 엑셀 업로드 모달 */}
      <ExcelUploadModal
        isOpen={showExcelModal}
        onClose={() => setShowExcelModal(false)}
        onImport={handleExcelImport}
        templates={templates}
      />

      {/* 미리보기 모달 */}
      {showPreview && (
        <AgendaPreview
          title={title}
          displayBlocks={previewDisplayBlocks}
          meeting={selectedMeeting}
          author={user ? { name: user.name, email: user.email, department: user.department } : undefined}
          attachedFiles={attachedFiles}
          onClose={() => setShowPreview(false)}
          onEdit={() => setShowPreview(false)}
          onSubmit={() => handleSave(false)}
          isSubmitting={loading}
        />
      )}

      {/* AI 도우미 패널 */}
      <AIAssistantPanel
        isOpen={showAIPanel}
        onClose={() => setShowAIPanel(false)}
        currentContent={sections.map(s => `[${s.title}]\n${s.content}`).join("\n\n")}
        onApplyText={(text) => {
          // AI 제안 내용을 첫 번째 섹션에 추가 (데모용)
          if (sections.length > 0) {
            const updatedSections = [...sections];
            updatedSections[0] = {
              ...updatedSections[0],
              content: updatedSections[0].content + "\n\n" + text,
            };
            setSections(updatedSections);
          }
        }}
      />

      {/* AI 도우미 플로팅 버튼 */}
      {!showAIPanel && (
        <button
          onClick={() => setShowAIPanel(true)}
          style={{
            position: "fixed",
            bottom: 32,
            right: 32,
            width: 60,
            height: 60,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #3663B5 0%, #5B8DEF 100%)",
            color: "white",
            border: "none",
            boxShadow: "0 4px 20px rgba(54, 99, 181, 0.4)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 999,
            transition: "transform 0.2s, box-shadow 0.2s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.1)";
            e.currentTarget.style.boxShadow = "0 6px 24px rgba(54, 99, 181, 0.5)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow = "0 4px 20px rgba(54, 99, 181, 0.4)";
          }}
          title="AI 도우미"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
          </svg>
        </button>
      )}

      {/* 토스트 메시지 */}
      {toast && (
        <div
          style={{
            position: "fixed",
            top: 60,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            padding: "12px 24px",
            borderRadius: 10,
            background: toast.type === "success" ? "#10b981" : "#ef4444",
            color: "white",
            fontSize: 14,
            fontWeight: 600,
            boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            animation: "toast-in 0.3s ease-out",
          }}
        >
          {toast.type === "success" ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}

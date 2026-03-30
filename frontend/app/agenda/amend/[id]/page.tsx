"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import SectionList from "@/components/agenda/section-list";
import type { AgendaSection } from "@/components/agenda/section-card";
import { blocksToSections, sectionsToContent } from "@/lib/agenda-sections-io";
import { AmendmentDiffView } from "@/components/agenda/amendment-diff-view";
import { Save, Send, FileText, Eye, ArrowLeft, Printer } from "lucide-react";

interface AgendaApi {
  id: number;
  title: string;
  status: string;
  amendmentOfId?: number | null;
  amendmentReason?: string | null;
  amendmentSequence?: number;
  amendmentOf?: { id: number; title: string; status: string } | null;
  contentJson?: { blocks: unknown[]; sections?: AgendaSection[] };
  meeting?: { id: number; title: string } | null;
}

function readAuthToken(): string | null {
  return localStorage.getItem("accessToken") || localStorage.getItem("token");
}

export default function AmendAgendaPage() {
  const params = useParams();
  const router = useRouter();
  const amendId = Number(params?.id);

  const [amendment, setAmendment] = useState<AgendaApi | null>(null);
  const [original, setOriginal] = useState<AgendaApi | null>(null);
  const [originalSections, setOriginalSections] = useState<AgendaSection[]>([]);
  const [sections, setSections] = useState<AgendaSection[]>([]);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);

  const load = useCallback(async () => {
    if (!amendId || Number.isNaN(amendId)) return;
    setLoading(true);
    setError("");
    try {
      const t = readAuthToken();
      if (!t) {
        router.push("/auth/login");
        return;
      }

      const amRes = await fetch(`/api/agenda-items/${amendId}`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!amRes.ok) throw new Error("수정결의안을 불러올 수 없습니다.");
      const am: AgendaApi = await amRes.json();

      if (!am.amendmentOfId || !am.amendmentOf?.id) {
        setError("이 안건은 수정결의 초안이 아닙니다. 대시보드에서 승인된 원안건의 「수정결의」로 진입하세요.");
        setLoading(false);
        return;
      }

      setAmendment(am);
      setReason(am.amendmentReason || "");

      const origRes = await fetch(`/api/agenda-items/${am.amendmentOf.id}`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!origRes.ok) throw new Error("원안건을 불러올 수 없습니다.");
      const orig: AgendaApi = await origRes.json();
      setOriginal(orig);

      const oSec = blocksToSections({
        blocks: (orig.contentJson?.blocks || []) as any,
        sections: orig.contentJson?.sections,
      });
      setOriginalSections(oSec);

      const rSec = blocksToSections({
        blocks: (am.contentJson?.blocks || []) as any,
        sections: am.contentJson?.sections,
      });
      setSections(rSec.length ? rSec : JSON.parse(JSON.stringify(oSec)));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류");
    } finally {
      setLoading(false);
    }
  }, [amendId, router]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSectionsChange = (next: AgendaSection[]) => {
    setSections(next);
  };

  const saveDraft = async () => {
    const token = readAuthToken();
    if (!amendment || !token) return;
    setSaving(true);
    setError("");
    try {
      const content = sectionsToContent(sections);
      const res = await fetch(`/api/agenda-items/${amendment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contentJson: content,
          amendmentReason: reason || undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message || "저장 실패");
      }
      const data = await res.json();
      setAmendment((prev) => (prev ? { ...prev, ...data } : data));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "저장 오류");
    } finally {
      setSaving(false);
    }
  };

  const submitAmendment = async () => {
    const token = readAuthToken();
    if (!amendment || !token) return;
    if (!confirm("수정결의안을 제출하면 관리자 검토 대기 상태가 됩니다. 계속할까요?")) return;
    await saveDraft();
    try {
      const res = await fetch(`/api/agenda-items/${amendment.id}/submit`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message || "제출 실패");
      }
      alert("제출되었습니다.");
      router.replace("/dashboard");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "제출 오류");
    }
  };

  const downloadPdf = async () => {
    const token = readAuthToken();
    if (!amendment || !token) return;
    try {
      const res = await fetch(`/api/agenda-items/${amendment.id}/amendment-pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("PDF 생성 실패");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `수정결의_${amendment.title}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "PDF 오류");
    }
  };

  const printPreview = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    const html = `
      <!DOCTYPE html><html><head><meta charset="utf-8"/><title>수정결의 미리보기</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 24px; color: #111; }
        h1 { font-size: 18px; text-align: center; }
        .meta { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; margin: 16px 0; font-size: 13px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #ccc; padding: 8px; vertical-align: top; }
        th { background: #e8f0fe; }
        .d { color: #dc2626; text-decoration: line-through; }
        .i { color: #2563eb; font-weight: 700; }
        @media print { body { padding: 12px; } }
      </style></head><body>
      <h1>${escapeHtml(amendment?.title || "")}</h1>
      <p style="text-align:center;color:#475569">${escapeHtml(`수정결의(${original?.title || ""})`)}</p>
      <div class="meta">
        <div><b>원안건:</b> #${original?.id} ${escapeHtml(original?.title || "")}</div>
        <div><b>수정 사유:</b> ${escapeHtml(reason || "(없음)")}</div>
      </div>
      <table><thead><tr><th>구분</th><th>원안</th><th>수정안</th></tr></thead><tbody>
      ${buildPrintRows(originalSections, sections)}
      </tbody></table>
      <script>window.onload=function(){ window.print(); }</script>
      </body></html>`;
    w.document.write(html);
    w.document.close();
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500">불러오는 중…</div>
    );
  }

  if (error && !amendment) {
    return (
      <div className="p-8 max-w-lg mx-auto">
        <p className="text-red-600 mb-4">{error}</p>
        <Link href="/dashboard" className="text-blue-600 underline">대시보드로</Link>
      </div>
    );
  }

  if (!amendment || !original) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <div className="border-b bg-white sticky top-0 z-20 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft size={16} /> 목록
            </Link>
            <span className="inline-flex items-center rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold px-2.5 py-0.5">
              수정결의 #{amendment.amendmentSequence ?? 1}
            </span>
            <span className="text-sm text-gray-500 truncate">
              원안: {original.title}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border bg-white text-sm"
            >
              <Eye size={15} /> 변경 미리보기
            </button>
            <button
              type="button"
              onClick={printPreview}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border bg-white text-sm"
            >
              <Printer size={15} /> 인쇄
            </button>
            <button
              type="button"
              onClick={downloadPdf}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border bg-white text-sm"
            >
              <FileText size={15} /> PDF
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={saveDraft}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-700 text-white text-sm disabled:opacity-50"
            >
              <Save size={15} /> 임시저장
            </button>
            <button
              type="button"
              onClick={submitAmendment}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm"
            >
              <Send size={15} /> 제출
            </button>
          </div>
        </div>
        <div className="max-w-[1600px] mx-auto px-4 pb-3">
          <h1 className="text-lg font-bold text-gray-900">{amendment.title}</h1>
          <p className="text-xs text-gray-500 mt-1">
            상태: {amendment.status === "draft" ? "임시저장" : amendment.status}
            {amendment.meeting?.title ? ` · ${amendment.meeting.title}` : ""}
          </p>
          <label className="block mt-3 text-sm font-medium text-gray-700">수정 사유</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className="mt-1 w-full max-w-3xl rounded-lg border border-gray-300 px-3 py-2 text-sm"
            placeholder="수정 사유를 입력하세요."
          />
        </div>
      </div>

      {error ? (
        <div className="max-w-[1600px] mx-auto px-4 pt-2 text-red-600 text-sm">{error}</div>
      ) : null}

      <div className="max-w-[1600px] mx-auto px-4 pt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
          <div className="px-3 py-2 bg-slate-100 border-b text-sm font-semibold text-slate-700">
            원안 (읽기 전용)
          </div>
          <div className="p-3 max-h-[calc(100vh-220px)] overflow-y-auto">
            <SectionList
              sections={originalSections}
              onChange={() => {}}
              onExcelUpload={() => {}}
              readOnly
            />
          </div>
        </div>
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
          <div className="px-3 py-2 bg-emerald-50 border-b text-sm font-semibold text-emerald-800">
            수정안 (편집)
          </div>
          <div className="p-3 max-h-[calc(100vh-220px)] overflow-y-auto">
            <SectionList
              sections={sections}
              onChange={handleSectionsChange}
              onExcelUpload={() => {}}
            />
          </div>
        </div>
      </div>

      {showPreview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b flex justify-between items-center">
              <span className="font-semibold">변경 미리보기</span>
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyChanged}
                  onChange={(e) => setOnlyChanged(e.target.checked)}
                />
                변경 항목만
              </label>
            </div>
            <div className="overflow-y-auto p-4">
              <AmendmentDiffView
                original={originalSections}
                revised={sections}
                onlyChanged={onlyChanged}
              />
            </div>
            <div className="px-4 py-3 border-t flex justify-end">
              <button
                type="button"
                className="px-4 py-2 rounded-lg bg-gray-100 text-sm"
                onClick={() => setShowPreview(false)}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function norm(s: AgendaSection): string {
  if (s.sectionType === "table") {
    return JSON.stringify(s.tableData?.rows ?? []);
  }
  return s.content || "";
}

function buildPrintRows(original: AgendaSection[], revised: AgendaSection[]): string {
  const n = Math.max(original.length, revised.length);
  const rows: string[] = [];
  for (let i = 0; i < n; i++) {
    const o = original[i];
    const r = revised[i];
    const label = escapeHtml((r?.title || o?.title || `항목 ${i + 1}`).trim());
    const ot = o ? `${o.title}\n${norm(o)}`.trim() : "";
    const rt = r ? `${r.title}\n${norm(r)}`.trim() : "";
    let left: string;
    let right: string;
    if (ot === rt) {
      left = escapeHtml(ot || "(없음)");
      right = escapeHtml(rt || "(없음)");
    } else {
      left = ot ? `<span class="d">${escapeHtml(ot)}</span>` : "—";
      right = rt ? `<span class="i">${escapeHtml(rt)}</span>` : "—";
    }
    rows.push(`<tr><td><b>${label}</b></td><td>${left}</td><td>${right}</td></tr>`);
  }
  return rows.join("");
}

"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Upload,
  FileText,
  Calendar,
  Building2,
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  RefreshCw,
  Bell,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authFetch, getAccessToken } from "@/lib/auth";

interface AgendaItem {
  id?: number;
  tempId?: string;
  title: string;
  pageFrom: number | undefined;
  pageTo: number | undefined;
  submittingDepartmentId: number | undefined;
  isDeleted?: boolean;
}

interface Committee {
  id: number;
  name: string;
}

interface Department {
  id: number;
  name: string;
}

interface Minute {
  id: number;
  title: string;
  meetingDate: string;
  pdfPath: string;
  status: string;
  committee?: { id: number; name: string };
  agendaItems: AgendaItem[];
}

interface EditMinutePageProps {
  params: Promise<{ id: string }>;
}

export default function EditMinutePage({ params }: EditMinutePageProps) {
  const { id } = use(params);
  const router = useRouter();
  const minuteId = Number(id);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 폼 상태
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [committeeId, setCommitteeId] = useState<number | undefined>();
  const [currentPdfPath, setCurrentPdfPath] = useState("");
  const [newPdfFile, setNewPdfFile] = useState<File | null>(null);
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);

  // 데이터
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
    loadData();
  }, [minuteId]);

  const loadData = async () => {
    try {
      const [minuteRes, committeesRes, departmentsRes] = await Promise.all([
        fetch(`/api/minutes/${minuteId}`),
        fetch("/api/committees?isActive=true&limit=100"),
        fetch("/api/departments?limit=100"),
      ]);

      if (minuteRes.ok) {
        const minute: Minute = await minuteRes.json();
        setTitle(minute.title);
        setMeetingDate(minute.meetingDate);
        setCommitteeId(minute.committee?.id);
        setCurrentPdfPath(minute.pdfPath);
        setAgendaItems(
          minute.agendaItems.map((a) => ({
            id: a.id,
            title: a.title,
            pageFrom: a.pageFrom ?? undefined,
            pageTo: a.pageTo ?? undefined,
            submittingDepartmentId: a.submittingDepartmentId,
          }))
        );
      }

      if (committeesRes.ok) {
        const data = await committeesRes.json();
        setCommittees(data.data || []);
      }

      if (departmentsRes.ok) {
        const data = await departmentsRes.json();
        setDepartments(data.data || []);
      }
    } catch (err) {
      setError("데이터를 불러오는데 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddAgenda = useCallback(() => {
    setAgendaItems((prev) => [
      ...prev,
      {
        tempId: crypto.randomUUID(),
        title: "",
        pageFrom: undefined,
        pageTo: undefined,
        submittingDepartmentId: undefined,
      },
    ]);
  }, []);

  const handleRemoveAgenda = useCallback((index: number) => {
    setAgendaItems((prev) => {
      const item = prev[index];
      if (item.id) {
        // 기존 안건은 삭제 표시
        return prev.map((a, i) => (i === index ? { ...a, isDeleted: true } : a));
      } else {
        // 새 안건은 바로 제거
        return prev.filter((_, i) => i !== index);
      }
    });
  }, []);

  const handleAgendaChange = useCallback(
    (index: number, field: keyof AgendaItem, value: string | number | undefined) => {
      setAgendaItems((prev) =>
        prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      setNewPdfFile(file);
      setError(null);
    } else if (file) {
      setError("PDF 파일만 업로드할 수 있습니다.");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("meetingDate", meetingDate);
      if (committeeId) {
        formData.append("committeeId", String(committeeId));
      }

      if (newPdfFile) {
        formData.append("pdf", newPdfFile);
      }

      // 안건 데이터
      const agendaData = agendaItems.map((item) => ({
        id: item.id,
        title: item.title.trim(),
        pageFrom: item.pageFrom,
        pageTo: item.pageTo,
        submittingDepartmentId: item.submittingDepartmentId,
        isDeleted: item.isDeleted,
      }));
      formData.append("agendaItems", JSON.stringify(agendaData));

      const token = getAccessToken();
      const response = await fetch(`/api/minutes/${minuteId}`, {
        method: "PATCH",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "수정에 실패했습니다.");
      }

      router.push(`/minutes/${minuteId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendNotifications = async () => {
    if (!confirm("모든 열람 부서에 재검토 알림을 발송하시겠습니까?\n(기존 승인 이력은 유지됩니다)")) {
      return;
    }

    try {
      // 먼저 모든 열람 부서의 상태를 pending으로 리셋하고 알림 발송
      const result = await authFetch<{ notifiedCount: number }>(
        `minutes/${minuteId}/reviewers/notify`,
        { method: "POST" }
      );
      alert(`${result.notifiedCount}개 부서에 재검토 알림을 발송했습니다.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "알림 발송에 실패했습니다.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-su-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-su-muted">데이터를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  const visibleAgendas = agendaItems.filter((a) => !a.isDeleted);

  return (
    <div className="space-y-8 pb-16">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-su-muted">
          <Link href={`/minutes/${minuteId}`} className="nav-link px-3 py-1">
            <ArrowLeft className="inline mr-1 h-4 w-4" />
            회의록으로 돌아가기
          </Link>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-su-neutral">회의록 수정</h1>
            <p className="text-su-muted">
              회의록 정보를 수정하고 안건을 관리합니다.
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={handleResendNotifications}>
              <Bell className="mr-2 h-4 w-4" />
              재검토 알림 발송
            </Button>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-su-danger/30 bg-red-50 px-4 py-3 text-sm text-su-danger">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-su-primary" />
              기본 정보
            </CardTitle>
            <CardDescription>회의록의 기본 정보를 수정합니다.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-su-neutral">
                  회의록 제목 *
                </label>
                <Input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-su-neutral">
                  <Calendar className="mr-1 inline h-4 w-4" />
                  회의 일자 *
                </label>
                <Input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-su-neutral">
                  <Building2 className="mr-1 inline h-4 w-4" />
                  위원회 *
                </label>
                <select
                  className="w-full rounded-lg border border-su-border bg-su-bg px-3 py-2 text-sm"
                  value={committeeId ?? ""}
                  onChange={(e) =>
                    setCommitteeId(e.target.value ? Number(e.target.value) : undefined)
                  }
                  required
                >
                  <option value="">위원회를 선택하세요</option>
                  {committees.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-su-neutral">
                  <Upload className="mr-1 inline h-4 w-4" />
                  PDF 파일 교체
                </label>
                <Input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                />
                {currentPdfPath && !newPdfFile && (
                  <p className="text-xs text-su-muted">
                    현재 파일: {currentPdfPath.split("/").pop()}
                  </p>
                )}
                {newPdfFile && (
                  <p className="text-xs text-green-600">
                    새 파일: {newPdfFile.name} ({(newPdfFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>안건 목록</CardTitle>
                <CardDescription>
                  회의록에 포함된 안건을 관리합니다. 각 안건에 제출 부서를 지정하면 
                  해당 부서가 자동으로 열람 부서로 추가됩니다.
                </CardDescription>
              </div>
              <Button type="button" variant="secondary" onClick={handleAddAgenda}>
                <Plus className="mr-2 h-4 w-4" />
                안건 추가
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {visibleAgendas.length === 0 ? (
              <div className="rounded-lg border border-dashed border-su-border bg-su-bgsoft px-6 py-8 text-center">
                <p className="text-sm text-su-muted">
                  등록된 안건이 없습니다. &quot;안건 추가&quot; 버튼을 클릭하여 안건을 추가하세요.
                </p>
              </div>
            ) : (
              visibleAgendas.map((agenda, displayIndex) => {
                const realIndex = agendaItems.findIndex(
                  (a) => (a.id && a.id === agenda.id) || (a.tempId && a.tempId === agenda.tempId)
                );
                return (
                  <div
                    key={agenda.id || agenda.tempId}
                    className="rounded-lg border border-su-border bg-white p-4 shadow-sm"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <Badge variant="muted">안건 {displayIndex + 1}</Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveAgenda(realIndex)}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        삭제
                      </Button>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-sm font-medium">안건 제목 *</label>
                        <Input
                          type="text"
                          placeholder="안건 제목을 입력하세요"
                          value={agenda.title}
                          onChange={(e) =>
                            handleAgendaChange(realIndex, "title", e.target.value)
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">제출 부서</label>
                        <select
                          className="w-full rounded-lg border border-su-border px-3 py-2 text-sm"
                          value={agenda.submittingDepartmentId ?? ""}
                          onChange={(e) =>
                            handleAgendaChange(
                              realIndex,
                              "submittingDepartmentId",
                              e.target.value ? Number(e.target.value) : undefined
                            )
                          }
                        >
                          <option value="">부서 선택</option>
                          {departments.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {dept.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-2">
                          <label className="text-sm font-medium">시작 페이지</label>
                          <Input
                            type="number"
                            min={1}
                            placeholder="시작"
                            value={agenda.pageFrom ?? ""}
                            onChange={(e) =>
                              handleAgendaChange(
                                realIndex,
                                "pageFrom",
                                e.target.value ? Number(e.target.value) : undefined
                              )
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">끝 페이지</label>
                          <Input
                            type="number"
                            min={1}
                            placeholder="끝"
                            value={agenda.pageTo ?? ""}
                            onChange={(e) =>
                              handleAgendaChange(
                                realIndex,
                                "pageTo",
                                e.target.value ? Number(e.target.value) : undefined
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" asChild>
            <Link href={`/minutes/${minuteId}`}>취소</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <Save className="mr-2 h-4 w-4" />
            {isSubmitting ? "저장 중..." : "변경사항 저장"}
          </Button>
        </div>
      </form>
    </div>
  );
}



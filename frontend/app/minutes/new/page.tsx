"use client";

import { useState, useCallback, FormEvent, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Upload,
  FileText,
  Calendar,
  Building2,
  Plus,
  Trash2,
  PenLine,
  File,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DirectAgendaForm } from "@/components/agenda-editor";
import { authFetch } from "@/lib/auth";
import type { AgendaContent } from "@/lib/agenda-types";

interface FileAgendaItem {
  id: string;
  title: string;
  pageFrom: number | undefined;
  pageTo: number | undefined;
  submittingDepartmentId: number | undefined;
}

interface DirectAgendaItem {
  id: string;
  title: string;
  submittingDepartmentId?: number;
  contentJson: AgendaContent;
}

interface Committee {
  id: number;
  name: string;
}

interface Department {
  id: number;
  name: string;
}

export default function NewMinutePage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // 관리자 권한 확인
  useEffect(() => {
    if (typeof window !== "undefined") {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const userData = JSON.parse(userStr);
          setUser(userData);
          if (userData.role !== "ADMIN") {
            alert("회의록 업로드는 관리자만 가능합니다.");
            router.push("/minutes");
            return;
          }
        } catch {
          router.push("/auth/login");
          return;
        }
      } else {
        router.push("/auth/login");
        return;
      }
      setAuthChecked(true);
    }
  }, [router]);

  // 폼 상태
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [committeeId, setCommitteeId] = useState<number | undefined>();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileAgendaItems, setFileAgendaItems] = useState<FileAgendaItem[]>([]);
  const [directAgendaItems, setDirectAgendaItems] = useState<DirectAgendaItem[]>([]);
  const [showDirectForm, setShowDirectForm] = useState(false);

  // 데이터 (API에서 가져옴)
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 위원회 및 부서 목록 로드
  useEffect(() => {
    const loadData = async () => {
      try {
        const [committeesRes, departmentsRes] = await Promise.all([
          fetch("/api/committees?isActive=true&limit=100"),
          fetch("/api/departments?limit=100"),
        ]);

        if (committeesRes.ok) {
          const data = await committeesRes.json();
          setCommittees(data.data || []);
        }

        if (departmentsRes.ok) {
          const data = await departmentsRes.json();
          setDepartments(data.data || []);
        }
      } catch (err) {
        console.error("데이터 로드 실패:", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  const handleAddFileAgenda = useCallback(() => {
    setFileAgendaItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: "",
        pageFrom: undefined,
        pageTo: undefined,
        submittingDepartmentId: undefined,
      },
    ]);
  }, []);

  const handleRemoveFileAgenda = useCallback((id: string) => {
    setFileAgendaItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleFileAgendaChange = useCallback(
    (id: string, field: keyof FileAgendaItem, value: string | number | undefined) => {
      setFileAgendaItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, [field]: value } : item
        )
      );
    },
    []
  );

  const handleAddDirectAgenda = (data: {
    title: string;
    submittingDepartmentId?: number;
    contentJson: AgendaContent;
  }) => {
    setDirectAgendaItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        ...data,
      },
    ]);
    setShowDirectForm(false);
  };

  const handleRemoveDirectAgenda = useCallback((id: string) => {
    setDirectAgendaItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && file.type === "application/pdf") {
        setPdfFile(file);
        setError(null);
      } else {
        setError("PDF 파일만 업로드할 수 있습니다.");
      }
    },
    []
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("제목을 입력해주세요.");
      return;
    }

    if (!meetingDate) {
      setError("회의 일자를 선택해주세요.");
      return;
    }

    if (!committeeId) {
      setError("위원회를 선택해주세요.");
      return;
    }

    if (!pdfFile) {
      setError("PDF 파일을 업로드해주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      // FormData로 파일과 데이터 전송
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("meetingDate", meetingDate);
      formData.append("committeeId", String(committeeId));
      formData.append("pdf", pdfFile);

      // 파일 기반 안건
      if (fileAgendaItems.length > 0) {
        const filteredItems = fileAgendaItems
          .filter((item) => item.title.trim())
          .map((item) => ({
            title: item.title.trim(),
            pageFrom: item.pageFrom,
            pageTo: item.pageTo,
            submittingDepartmentId: item.submittingDepartmentId,
            type: "file",
          }));
        formData.append("agendaItems", JSON.stringify(filteredItems));
      }

      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/minutes", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "회의록 등록에 실패했습니다.");
      }

      const result = await response.json();

      // 직접 작성 안건 추가
      for (const directAgenda of directAgendaItems) {
        await authFetch("agenda-items", {
          method: "POST",
          body: JSON.stringify({
            minuteId: result.id,
            title: directAgenda.title,
            submittingDepartmentId: directAgenda.submittingDepartmentId,
            contentJson: directAgenda.contentJson,
            type: "direct",
          }),
        });
      }

      router.push(`/minutes/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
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

  return (
    <div className="space-y-8 pb-16">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-su-muted">
          <Link href="/minutes" className="nav-link px-3 py-1">
            회의록 목록
          </Link>
          <span>&middot;</span>
          <span>새 회의록 등록</span>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-su-neutral">
              새 회의록 등록
            </h1>
            <p className="text-su-muted">
              위원회 회의록을 업로드하고 안건 정보를 입력하세요.
            </p>
          </div>
          <Badge variant="muted" className="w-fit">
            <Upload className="mr-2 h-4 w-4" />
            PDF 업로드
          </Badge>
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
            <CardDescription>
              회의록의 기본 정보를 입력해주세요.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="title"
                  className="text-sm font-medium text-su-neutral"
                >
                  회의록 제목 *
                </label>
                <Input
                  id="title"
                  type="text"
                  placeholder="예: 2025년 3월 규정심의위원회 회의록"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="meetingDate"
                  className="text-sm font-medium text-su-neutral"
                >
                  <Calendar className="mr-1 inline h-4 w-4" />
                  회의 일자 *
                </label>
                <Input
                  id="meetingDate"
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="committee"
                  className="text-sm font-medium text-su-neutral"
                >
                  <Building2 className="mr-1 inline h-4 w-4" />
                  위원회 *
                </label>
                <select
                  id="committee"
                  className="w-full rounded-lg border border-su-border bg-su-bg px-3 py-2 text-sm text-su-neutral focus:border-su-primary focus:outline-none focus:ring-2 focus:ring-su-primary/20"
                  value={committeeId ?? ""}
                  onChange={(e) =>
                    setCommitteeId(e.target.value ? Number(e.target.value) : undefined)
                  }
                  required
                >
                  <option value="">위원회를 선택하세요</option>
                  {committees.map((committee) => (
                    <option key={committee.id} value={committee.id}>
                      {committee.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="pdfFile"
                  className="text-sm font-medium text-su-neutral"
                >
                  <Upload className="mr-1 inline h-4 w-4" />
                  PDF 파일 *
                </label>
                <Input
                  id="pdfFile"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  required
                />
                {pdfFile && (
                  <p className="text-xs text-su-muted">
                    선택된 파일: {pdfFile.name} (
                    {(pdfFile.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 안건 관리 섹션 */}
        <Card>
          <CardHeader>
            <CardTitle>안건 관리</CardTitle>
            <CardDescription>
              PDF 페이지 기반 안건 또는 직접 작성 안건을 추가할 수 있습니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="file" className="space-y-4">
              <TabsList>
                <TabsTrigger value="file" className="gap-2">
                  <File className="h-4 w-4" />
                  파일 기반 안건 ({fileAgendaItems.length})
                </TabsTrigger>
                <TabsTrigger value="direct" className="gap-2">
                  <PenLine className="h-4 w-4" />
                  직접 작성 안건 ({directAgendaItems.length})
                </TabsTrigger>
              </TabsList>

              {/* 파일 기반 안건 탭 */}
              <TabsContent value="file" className="space-y-4">
                <div className="flex justify-end">
                  <Button type="button" variant="secondary" onClick={handleAddFileAgenda}>
                    <Plus className="mr-2 h-4 w-4" />
                    안건 추가
                  </Button>
                </div>

                {fileAgendaItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-su-border bg-su-bgsoft px-6 py-8 text-center">
                    <File className="h-10 w-10 mx-auto text-su-muted opacity-50 mb-2" />
                    <p className="text-sm text-su-muted">
                      PDF 페이지 기반 안건이 없습니다.
                    </p>
                    <p className="text-xs text-su-muted mt-1">
                      &quot;안건 추가&quot; 버튼을 클릭하여 추가하세요.
                    </p>
                  </div>
                ) : (
                  fileAgendaItems.map((agenda, index) => (
                    <div
                      key={agenda.id}
                      className="rounded-lg border border-su-border bg-white p-4 shadow-sm"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <Badge variant="muted">안건 {index + 1}</Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleRemoveFileAgenda(agenda.id)}
                        >
                          <Trash2 className="mr-1 h-4 w-4" />
                          삭제
                        </Button>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2 md:col-span-2">
                          <label className="text-sm font-medium text-su-neutral">
                            안건 제목 *
                          </label>
                          <Input
                            type="text"
                            placeholder="안건 제목을 입력하세요"
                            value={agenda.title}
                            onChange={(e) =>
                              handleFileAgendaChange(agenda.id, "title", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium text-su-neutral">
                            제출 부서
                          </label>
                          <select
                            className="w-full rounded-lg border border-su-border bg-su-bg px-3 py-2 text-sm text-su-neutral focus:border-su-primary focus:outline-none focus:ring-2 focus:ring-su-primary/20"
                            value={agenda.submittingDepartmentId ?? ""}
                            onChange={(e) =>
                              handleFileAgendaChange(
                                agenda.id,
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
                            <label className="text-sm font-medium text-su-neutral">
                              시작 페이지
                            </label>
                            <Input
                              type="number"
                              min={1}
                              placeholder="시작"
                              value={agenda.pageFrom ?? ""}
                              onChange={(e) =>
                                handleFileAgendaChange(
                                  agenda.id,
                                  "pageFrom",
                                  e.target.value ? Number(e.target.value) : undefined
                                )
                              }
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-medium text-su-neutral">
                              끝 페이지
                            </label>
                            <Input
                              type="number"
                              min={1}
                              placeholder="끝"
                              value={agenda.pageTo ?? ""}
                              onChange={(e) =>
                                handleFileAgendaChange(
                                  agenda.id,
                                  "pageTo",
                                  e.target.value ? Number(e.target.value) : undefined
                                )
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              {/* 직접 작성 안건 탭 */}
              <TabsContent value="direct" className="space-y-4">
                {!showDirectForm && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowDirectForm(true)}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      직접 작성 안건 추가
                    </Button>
                  </div>
                )}

                {showDirectForm && (
                  <DirectAgendaForm
                    departments={departments}
                    onSave={async (data) => handleAddDirectAgenda(data)}
                    onCancel={() => setShowDirectForm(false)}
                  />
                )}

                {directAgendaItems.length === 0 && !showDirectForm ? (
                  <div className="rounded-lg border border-dashed border-su-border bg-su-bgsoft px-6 py-8 text-center">
                    <PenLine className="h-10 w-10 mx-auto text-su-muted opacity-50 mb-2" />
                    <p className="text-sm text-su-muted">
                      직접 작성 안건이 없습니다.
                    </p>
                    <p className="text-xs text-su-muted mt-1">
                      템플릿을 사용하여 표 형태의 안건을 직접 작성할 수 있습니다.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {directAgendaItems.map((agenda, index) => (
                      <div
                        key={agenda.id}
                        className="rounded-lg border border-su-border bg-white p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <Badge variant="success" className="mb-2">
                              직접 작성
                            </Badge>
                            <h4 className="font-medium">{agenda.title}</h4>
                            <p className="text-sm text-su-muted">
                              블록 {agenda.contentJson.blocks.length}개
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:text-red-600 hover:bg-red-50"
                            onClick={() => handleRemoveDirectAgenda(agenda.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" asChild>
            <Link href="/minutes">취소</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "등록 중..." : "회의록 등록"}
          </Button>
        </div>
      </form>
    </div>
  );
}

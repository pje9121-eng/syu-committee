"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Bell, Check, Building2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { authFetch, getAccessToken } from "@/lib/auth";

interface Department {
  id: number;
  name: string;
}

interface Reviewer {
  id: number;
  department: Department;
  status: "pending" | "notified" | "reviewing" | "completed";
  pageFrom?: number | null;
  pageTo?: number | null;
  notifiedAt?: string | null;
  completedAt?: string | null;
  comment?: string | null;
}

interface ReviewerManagerProps {
  minuteId: number;
}

const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: "검토 대기", color: "bg-gray-100 text-gray-700" },
  notified: { label: "알림 발송됨", color: "bg-blue-100 text-blue-700" },
  reviewing: { label: "검토 중", color: "bg-yellow-100 text-yellow-700" },
  completed: { label: "검토 완료", color: "bg-green-100 text-green-700" },
};

export function ReviewerManager({ minuteId }: ReviewerManagerProps) {
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<number | "">("");
  const [pageFrom, setPageFrom] = useState<string>("");
  const [pageTo, setPageTo] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [minuteId]);

  const loadData = async () => {
    try {
      const [reviewersRes, deptsRes] = await Promise.all([
        fetch(`/api/minutes/${minuteId}/reviewers`),
        fetch("/api/departments?limit=100"),
      ]);

      if (reviewersRes.ok) {
        const data = await reviewersRes.json();
        setReviewers(data);
      }

      if (deptsRes.ok) {
        const data = await deptsRes.json();
        setDepartments(data.data || []);
      }
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddReviewer = async () => {
    if (!selectedDeptId) return;
    setIsSubmitting(true);

    try {
      await authFetch(`minutes/${minuteId}/reviewers`, {
        method: "POST",
        body: JSON.stringify({
          reviewers: [{
            departmentId: Number(selectedDeptId),
            pageFrom: pageFrom ? Number(pageFrom) : undefined,
            pageTo: pageTo ? Number(pageTo) : undefined,
          }],
        }),
      });

      setShowAddForm(false);
      setSelectedDeptId("");
      setPageFrom("");
      setPageTo("");
      loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "추가에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAutoAdd = async () => {
    setIsSubmitting(true);
    try {
      await authFetch(`minutes/${minuteId}/reviewers/auto`, {
        method: "POST",
      });
      loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "자동 추가에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveReviewer = async (reviewerId: number) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;

    try {
      await authFetch(`minutes/${minuteId}/reviewers/${reviewerId}`, {
        method: "DELETE",
      });
      loadData();
    } catch (error) {
      alert("삭제에 실패했습니다.");
    }
  };

  const handleNotifyAll = async () => {
    if (!confirm("검토 대기 중인 모든 부서에 알림을 발송하시겠습니까?")) return;
    setIsSubmitting(true);

    try {
      const result = await authFetch<{ notifiedCount: number }>(
        `minutes/${minuteId}/reviewers/notify`,
        { method: "POST" }
      );
      alert(`${result.notifiedCount}개 부서에 알림을 발송했습니다.`);
      loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "알림 발송에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async (reviewerId: number) => {
    try {
      await authFetch(`minutes/${minuteId}/reviewers/${reviewerId}/complete`, {
        method: "PATCH",
      });
      loadData();
    } catch (error) {
      alert("완료 처리에 실패했습니다.");
    }
  };

  // 이미 추가된 부서 ID 목록
  const addedDeptIds = new Set(reviewers.map((r) => r.department.id));
  const availableDepts = departments.filter((d) => !addedDeptIds.has(d.id));

  if (isLoading) {
    return <div className="py-8 text-center text-su-muted">로딩 중...</div>;
  }

  return (
    <div className="space-y-4">
      {/* 액션 버튼 */}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={() => setShowAddForm(!showAddForm)}
          disabled={availableDepts.length === 0}
        >
          <Plus className="mr-2 h-4 w-4" />
          부서 추가
        </Button>
        <Button
          variant="secondary"
          onClick={handleAutoAdd}
          disabled={isSubmitting}
        >
          <Building2 className="mr-2 h-4 w-4" />
          안건 부서 자동 추가
        </Button>
        {reviewers.some((r) => r.status === "pending") && (
          <Button
            onClick={handleNotifyAll}
            disabled={isSubmitting}
          >
            <Bell className="mr-2 h-4 w-4" />
            전체 알림 발송
          </Button>
        )}
      </div>

      {/* 부서 추가 폼 */}
      {showAddForm && (
        <Card className="border-su-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">열람 부서 추가</CardTitle>
            <CardDescription>
              회의록을 열람할 부서를 선택하고, 열람 가능 페이지 범위를 지정하세요.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="text-sm font-medium">부서 *</label>
                <select
                  className="mt-1 w-full rounded-lg border border-su-border px-3 py-2 text-sm"
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value ? Number(e.target.value) : "")}
                >
                  <option value="">부서 선택</option>
                  {availableDepts.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">시작 페이지</label>
                <input
                  type="number"
                  min="1"
                  className="mt-1 w-full rounded-lg border border-su-border px-3 py-2 text-sm"
                  value={pageFrom}
                  onChange={(e) => setPageFrom(e.target.value)}
                  placeholder="전체"
                />
              </div>
              <div>
                <label className="text-sm font-medium">끝 페이지</label>
                <input
                  type="number"
                  min="1"
                  className="mt-1 w-full rounded-lg border border-su-border px-3 py-2 text-sm"
                  value={pageTo}
                  onChange={(e) => setPageTo(e.target.value)}
                  placeholder="전체"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={handleAddReviewer}
                disabled={!selectedDeptId || isSubmitting}
              >
                추가
              </Button>
              <Button variant="secondary" onClick={() => setShowAddForm(false)}>
                취소
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 열람 부서 목록 */}
      {reviewers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <FileText className="mx-auto h-12 w-12 text-su-muted opacity-50" />
            <p className="mt-4 text-su-muted">등록된 열람 부서가 없습니다.</p>
            <p className="text-sm text-su-muted">
              "부서 추가" 또는 "안건 부서 자동 추가" 버튼을 사용하세요.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {reviewers.map((reviewer) => (
            <Card key={reviewer.id} className="border-su-border/80">
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-su-primary/10"
                  >
                    <Building2 className="h-5 w-5 text-su-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-su-neutral">
                      {reviewer.department.name}
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-su-muted">
                      {reviewer.pageFrom && reviewer.pageTo ? (
                        <span>페이지 {reviewer.pageFrom} - {reviewer.pageTo}</span>
                      ) : (
                        <span>전체 페이지</span>
                      )}
                      {reviewer.notifiedAt && (
                        <span>
                          • 알림: {new Date(reviewer.notifiedAt).toLocaleDateString("ko-KR")}
                        </span>
                      )}
                      {reviewer.completedAt && (
                        <span>
                          • 완료: {new Date(reviewer.completedAt).toLocaleDateString("ko-KR")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={statusLabels[reviewer.status]?.color || ""}>
                    {statusLabels[reviewer.status]?.label || reviewer.status}
                  </Badge>
                  {reviewer.status !== "completed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleComplete(reviewer.id)}
                    >
                      <Check className="mr-1 h-4 w-4" />
                      완료
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRemoveReviewer(reviewer.id)}
                  >
                    <Trash2 className="h-4 w-4 text-su-danger" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}



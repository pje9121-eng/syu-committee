"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import {
  Users,
  ClipboardList,
  Plus,
  Trash2,
  Save,
  FileDown,
  CheckCircle,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgendaContentEditor, AgendaContentPreview } from "@/components/agenda-editor";
import { authFetch } from "@/lib/auth";
import type { AgendaContent } from "@/lib/agenda-types";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";

interface Attendee {
  name: string;
  department?: string;
  position?: string;
  remark?: string;
}

interface FinalAgenda {
  agendaId?: number;
  order: number;
  codeTitle: string;
  pureTitle: string;
  contentJson: AgendaContent;
}

interface FinalMinutes {
  id: number;
  meetingCode?: string;
  attendeesJson?: Attendee[];
  agendasJson?: FinalAgenda[];
  status: "editing" | "finalized";
  pdfPath?: string;
  minute: {
    id: number;
    title: string;
    meetingDate: string;
    committee?: {
      id: number;
      name: string;
    };
  };
  createdAt: string;
  updatedAt: string;
}

interface AvailableAgenda {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  type: string;
  status: string;
  contentJson?: AgendaContent;
  submittingDepartment?: {
    id: number;
    name: string;
  };
}

interface FinalMinutesPageProps {
  params: Promise<{ id: string }>;
}

export default function FinalMinutesPage({ params }: FinalMinutesPageProps) {
  const { id: minuteId } = use(params);
  
  const [finalMinutes, setFinalMinutes] = useState<FinalMinutes | null>(null);
  const [availableAgendas, setAvailableAgendas] = useState<AvailableAgenda[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [meetingCode, setMeetingCode] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [selectedAgendas, setSelectedAgendas] = useState<FinalAgenda[]>([]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 최종회의록 조회
      const fmResponse = await fetch(`/api/final-minutes/by-minute/${minuteId}`);
      if (fmResponse.ok) {
        const fm = await fmResponse.json();
        if (fm) {
          setFinalMinutes(fm);
          setMeetingCode(fm.meetingCode || "");
          setAttendees(fm.attendeesJson || []);
          setSelectedAgendas(fm.agendasJson || []);
        }
      }

      // 추가 가능한 안건 목록
      const agendaResponse = await fetch(`/api/final-minutes/available-agendas/${minuteId}`);
      if (agendaResponse.ok) {
        const agendas = await agendaResponse.json();
        setAvailableAgendas(agendas);
      }
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  }, [minuteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async () => {
    try {
      const result = await authFetch<FinalMinutes>("final-minutes", {
        method: "POST",
        body: JSON.stringify({
          minuteId: parseInt(minuteId),
          meetingCode,
          attendeesJson: attendees,
        }),
      });
      if (result) {
        setFinalMinutes(result);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "생성 실패");
    }
  };

  const handleSave = async () => {
    if (!finalMinutes) return;
    
    setIsSaving(true);
    try {
      await authFetch(`final-minutes/${finalMinutes.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          meetingCode,
          attendeesJson: attendees,
          agendasJson: selectedAgendas,
        }),
      });
      alert("저장되었습니다.");
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장 실패");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!finalMinutes) return;
    if (!confirm("최종회의록을 확정하시겠습니까? 확정 후에는 수정이 어렵습니다.")) return;

    try {
      await authFetch(`final-minutes/${finalMinutes.id}/finalize`, {
        method: "POST",
      });
      loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "확정 실패");
    }
  };

  const addAttendee = () => {
    setAttendees([...attendees, { name: "", department: "", position: "", remark: "" }]);
  };

  const removeAttendee = (index: number) => {
    setAttendees(attendees.filter((_, i) => i !== index));
  };

  const updateAttendee = (index: number, field: keyof Attendee, value: string) => {
    const newAttendees = [...attendees];
    newAttendees[index] = { ...newAttendees[index], [field]: value };
    setAttendees(newAttendees);
  };

  const toggleAgenda = (agenda: AvailableAgenda) => {
    const exists = selectedAgendas.find((a) => a.agendaId === agenda.id);
    if (exists) {
      setSelectedAgendas(selectedAgendas.filter((a) => a.agendaId !== agenda.id));
    } else {
      const order = selectedAgendas.length + 1;
      const displayTitle = formatAgendaTitleLine(agenda.title, agenda.handlingDepartments);
      const codeTitle = meetingCode
        ? `${meetingCode}-${order.toString().padStart(2, "0")}. ${displayTitle}`
        : `${order.toString().padStart(2, "0")}. ${displayTitle}`;
      
      setSelectedAgendas([
        ...selectedAgendas,
        {
          agendaId: agenda.id,
          order,
          codeTitle,
          pureTitle: agenda.title,
          contentJson: agenda.contentJson || { blocks: [] },
        },
      ]);
    }
  };

  const updateAgendaTitle = (index: number, pureTitle: string) => {
    const newAgendas = [...selectedAgendas];
    const order = newAgendas[index].order;
    const codeTitle = meetingCode
      ? `${meetingCode}-${order.toString().padStart(2, "0")}. ${pureTitle}`
      : `${order.toString().padStart(2, "0")}. ${pureTitle}`;
    newAgendas[index] = { ...newAgendas[index], pureTitle, codeTitle };
    setSelectedAgendas(newAgendas);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-su-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-su-muted">
          <Link href={`/minutes/${minuteId}`} className="nav-link px-3 py-1 flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" />
            회의록으로 돌아가기
          </Link>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-su-neutral">
              최종회의록 작성
            </h1>
            <p className="text-su-muted">
              참석자와 안건을 정리하여 최종회의록을 작성합니다.
            </p>
          </div>
          <div className="flex gap-2">
            {finalMinutes && (
              <>
                <Button variant="secondary" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  저장
                </Button>
                {finalMinutes.status === "editing" && (
                  <Button onClick={handleFinalize}>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    확정
                  </Button>
                )}
              </>
            )}
            {!finalMinutes && (
              <Button onClick={handleCreate}>
                <Plus className="h-4 w-4 mr-2" />
                최종회의록 생성
              </Button>
            )}
          </div>
        </div>
        {finalMinutes && (
          <Badge variant={finalMinutes.status === "finalized" ? "success" : "muted"}>
            {finalMinutes.status === "finalized" ? "확정됨" : "편집 중"}
          </Badge>
        )}
      </header>

      {/* 회의 코드 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>회의 코드</CardTitle>
          <CardDescription>
            안건 번호 자동 생성에 사용됩니다. (예: 행정25-16)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            value={meetingCode}
            onChange={(e) => setMeetingCode(e.target.value)}
            placeholder="예: 행정25-16"
            className="max-w-xs"
            disabled={finalMinutes?.status === "finalized"}
          />
        </CardContent>
      </Card>

      <Tabs defaultValue="attendees">
        <TabsList>
          <TabsTrigger value="attendees" className="gap-2">
            <Users className="h-4 w-4" />
            참석자 ({attendees.length})
          </TabsTrigger>
          <TabsTrigger value="agendas" className="gap-2">
            <ClipboardList className="h-4 w-4" />
            안건 ({selectedAgendas.length})
          </TabsTrigger>
        </TabsList>

        {/* 참석자 탭 */}
        <TabsContent value="attendees" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>참석자 관리</CardTitle>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={addAttendee}
                  disabled={finalMinutes?.status === "finalized"}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  참석자 추가
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {attendees.length === 0 ? (
                <p className="text-center text-su-muted py-8">
                  등록된 참석자가 없습니다.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-su-border">
                        <th className="text-left py-2 px-3 font-medium">이름</th>
                        <th className="text-left py-2 px-3 font-medium">소속</th>
                        <th className="text-left py-2 px-3 font-medium">직함</th>
                        <th className="text-left py-2 px-3 font-medium">비고</th>
                        <th className="w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendees.map((att, index) => (
                        <tr key={index} className="border-b border-su-border/50">
                          <td className="py-2 px-3">
                            <Input
                              value={att.name}
                              onChange={(e) => updateAttendee(index, "name", e.target.value)}
                              placeholder="이름"
                              className="h-8"
                              disabled={finalMinutes?.status === "finalized"}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <Input
                              value={att.department || ""}
                              onChange={(e) => updateAttendee(index, "department", e.target.value)}
                              placeholder="소속"
                              className="h-8"
                              disabled={finalMinutes?.status === "finalized"}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <Input
                              value={att.position || ""}
                              onChange={(e) => updateAttendee(index, "position", e.target.value)}
                              placeholder="직함"
                              className="h-8"
                              disabled={finalMinutes?.status === "finalized"}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <Input
                              value={att.remark || ""}
                              onChange={(e) => updateAttendee(index, "remark", e.target.value)}
                              placeholder="비고"
                              className="h-8"
                              disabled={finalMinutes?.status === "finalized"}
                            />
                          </td>
                          <td className="py-2 px-3">
                            {finalMinutes?.status !== "finalized" && (
                              <button
                                onClick={() => removeAttendee(index)}
                                className="text-red-500 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 안건 탭 */}
        <TabsContent value="agendas" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 추가 가능한 안건 */}
            <Card>
              <CardHeader>
                <CardTitle>추가 가능한 안건</CardTitle>
                <CardDescription>
                  회의록에 등록된 안건을 선택하세요.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {availableAgendas.length === 0 ? (
                  <p className="text-center text-su-muted py-4">
                    등록된 안건이 없습니다.
                  </p>
                ) : (
                  availableAgendas.map((agenda) => {
                    const isSelected = selectedAgendas.some((a) => a.agendaId === agenda.id);
                    return (
                      <div
                        key={agenda.id}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? "border-su-primary bg-su-primary/5"
                            : "border-su-border hover:border-su-primary/50"
                        }`}
                        onClick={() => toggleAgenda(agenda)}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">
                              {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                            </p>
                            <p className="text-sm text-su-muted">
                              {agenda.submittingDepartment?.name || "부서 미지정"}
                              {" • "}
                              {agenda.type === "direct" ? "직접 작성" : "파일 기반"}
                            </p>
                          </div>
                          {isSelected && (
                            <CheckCircle className="h-5 w-5 text-su-primary" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* 선택된 안건 */}
            <Card>
              <CardHeader>
                <CardTitle>최종회의록 안건</CardTitle>
                <CardDescription>
                  안건 제목을 수정하고 순서를 조정하세요.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedAgendas.length === 0 ? (
                  <p className="text-center text-su-muted py-4">
                    선택된 안건이 없습니다.
                  </p>
                ) : (
                  selectedAgendas.map((agenda, index) => (
                    <div
                      key={agenda.agendaId || index}
                      className="p-3 rounded-lg border border-su-border bg-white"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="muted">{agenda.order}번</Badge>
                        <span className="text-sm font-mono text-su-muted">
                          {agenda.codeTitle.split(". ")[0]}.
                        </span>
                      </div>
                      <Input
                        value={agenda.pureTitle}
                        onChange={(e) => updateAgendaTitle(index, e.target.value)}
                        placeholder="안건 제목"
                        disabled={finalMinutes?.status === "finalized"}
                      />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}


"use client";

import { useState, useEffect } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AgendaContentEditor } from "./agenda-content-editor";
import type { AgendaContent, AgendaTemplate } from "@/lib/agenda-types";

interface Department {
  id: number;
  name: string;
}

interface DirectAgendaFormProps {
  minuteId?: number;
  departments: Department[];
  onSave: (data: {
    title: string;
    submittingDepartmentId?: number;
    contentJson: AgendaContent;
  }) => Promise<void>;
  onCancel: () => void;
}

const emptyContent: AgendaContent = { blocks: [] };

export function DirectAgendaForm({
  minuteId,
  departments,
  onSave,
  onCancel,
}: DirectAgendaFormProps) {
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState<number | undefined>();
  const [contentJson, setContentJson] = useState<AgendaContent>(emptyContent);
  const [templates, setTemplates] = useState<AgendaTemplate[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(true);

  // 템플릿 로드
  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const response = await fetch("/api/agenda-templates?activeOnly=true");
        if (response.ok) {
          const data = await response.json();
          setTemplates(data);
        }
      } catch (error) {
        console.error("템플릿 로드 실패:", error);
      } finally {
        setIsLoadingTemplates(false);
      }
    };

    loadTemplates();
  }, []);

  const handleSubmit = async () => {
    if (!title.trim()) {
      alert("안건 제목을 입력해주세요.");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        title: title.trim(),
        submittingDepartmentId: departmentId,
        contentJson,
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장 실패");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-su-primary" />
          안건 직접 작성
        </CardTitle>
        <CardDescription>
          표와 텍스트를 사용하여 안건을 직접 작성합니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="agendaTitle">안건 제목 *</Label>
            <Input
              id="agendaTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2025년 교원 해외출장 제안"
            />
          </div>
          <div className="space-y-2">
            <Label>제출 부서</Label>
            <Select
              value={departmentId?.toString() || ""}
              onValueChange={(v) => setDepartmentId(v ? parseInt(v) : undefined)}
            >
              <SelectTrigger>
                <SelectValue placeholder="부서 선택" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id.toString()}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>안건 내용</Label>
          {isLoadingTemplates ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-su-primary" />
            </div>
          ) : (
            <AgendaContentEditor
              value={contentJson}
              onChange={setContentJson}
              templates={templates}
            />
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button onClick={handleSubmit} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                저장 중...
              </>
            ) : (
              "안건 저장"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}


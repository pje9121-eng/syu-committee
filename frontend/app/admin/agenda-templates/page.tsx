"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Loader2,
  FileText,
  Sparkles,
  Download,
  GripVertical,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AgendaContentEditor, AgendaContentPreview } from "@/components/agenda-editor";
import { authFetch } from "@/lib/auth";
import type { AgendaTemplate, AgendaContent, AgendaBlock } from "@/lib/agenda-types";

const emptyContent: AgendaContent = { blocks: [] };

function SortableTemplateCard({
  template,
  index,
  onPreview,
  onDownloadXlsx,
  onEdit,
  onHardDelete,
}: {
  template: AgendaTemplate;
  index: number;
  onPreview: (t: AgendaTemplate) => void;
  onDownloadXlsx: (id: number, name: string) => void;
  onEdit: (t: AgendaTemplate) => void;
  onHardDelete: (id: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: template.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={`flex flex-col relative ${!template.isActive ? "opacity-60" : ""}`}
    >
      <div
        className="absolute top-2 left-2 z-10 flex items-center gap-0.5 rounded-full border border-su-border bg-white/90 px-1 py-0.5 shadow-sm cursor-grab active:cursor-grabbing text-su-muted"
        title="드래그하여 순서 변경"
        {...attributes}
        {...listeners}
      >
        <span className="text-[10px] font-bold tabular-nums w-5 text-center text-su-neutral">{index + 1}</span>
        <GripVertical className="h-3.5 w-3.5 shrink-0" />
      </div>
      <div className="absolute top-2 right-2 z-10 flex gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-red-400 hover:text-red-600 hover:bg-red-50"
          onClick={() => onHardDelete(template.id)}
          title="삭제 (DB에서 제거)"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
      <CardHeader className="pb-2 flex-1 pr-10 pl-12">
        <div className="flex items-center gap-2">
          <CardTitle className="text-base leading-tight">{template.name}</CardTitle>
          <Badge variant={template.isActive ? "success" : "muted"} className="shrink-0 text-[10px] px-1.5 py-0">
            {template.isActive ? "활성" : "비활성"}
          </Badge>
        </div>
        {template.description && (
          <CardDescription className="line-clamp-1 text-xs">{template.description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="pt-0 pb-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-su-muted">
            블록 {template.contentJson.blocks.length} • 표 {template.contentJson.blocks.filter((b: AgendaBlock) => b.type === "table").length}
          </span>
          <div className="flex gap-1">
            <Button variant="secondary" size="icon" className="h-7 w-7" onClick={() => onPreview(template)} title="미리보기">
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onDownloadXlsx(template.id, template.name)} title="예시 XLSX 다운로드">
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button variant="secondary" size="icon" className="h-7 w-7" onClick={() => onEdit(template)} title="수정">
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AgendaTemplatesPage() {
  const [templates, setTemplates] = useState<AgendaTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<AgendaTemplate | null>(null);
  const [previewContent, setPreviewContent] = useState<AgendaContent>(emptyContent);
  const [reorderSaving, setReorderSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    contentJson: emptyContent,
    isActive: true,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadTemplates = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/agenda-templates");
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      }
    } catch (error) {
      console.error("템플릿 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const persistOrder = async (ordered: AgendaTemplate[]) => {
    setReorderSaving(true);
    try {
      await authFetch("agenda-templates/reorder", {
        method: "PATCH",
        body: JSON.stringify({ orderedIds: ordered.map((t) => t.id) }),
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : "순서 저장 실패");
      loadTemplates();
    } finally {
      setReorderSaving(false);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = templates.findIndex((t) => t.id === active.id);
    const newIndex = templates.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(templates, oldIndex, newIndex);
    setTemplates(next);
    void persistOrder(next);
  };

  const openCreateDialog = () => {
    setEditingTemplate(null);
    setFormData({
      name: "",
      description: "",
      contentJson: emptyContent,
      isActive: true,
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (template: AgendaTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || "",
      contentJson: template.contentJson,
      isActive: template.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      if (editingTemplate) {
        await authFetch(`agenda-templates/${editingTemplate.id}`, {
          method: "PATCH",
          body: JSON.stringify(formData),
        });
      } else {
        await authFetch("agenda-templates", {
          method: "POST",
          body: JSON.stringify(formData),
        });
      }
      setIsDialogOpen(false);
      loadTemplates();
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장 실패");
    }
  };

  const handleHardDelete = async (id: number) => {
    if (!confirm("템플릿을 DB에서 완전히 삭제합니다. 이 작업은 되돌릴 수 없습니다. 계속할까요?")) return;
    try {
      await authFetch(`agenda-templates/${id}/hard`, { method: "DELETE" });
      loadTemplates();
    } catch (error) {
      alert(error instanceof Error ? error.message : "삭제 실패");
    }
  };

  const handleSeedDefaults = async () => {
    if (!confirm("기본 템플릿을 생성하시겠습니까?")) return;

    try {
      await authFetch("agenda-templates/seed", {
        method: "POST",
      });
      loadTemplates();
    } catch (error) {
      alert(error instanceof Error ? error.message : "시드 실패");
    }
  };

  const openPreview = (template: AgendaTemplate) => {
    setPreviewContent(template.contentJson);
    setIsPreviewOpen(true);
  };

  const handleDownloadXlsx = async (id: number, name: string) => {
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const res = await fetch(`/api/agenda-templates/${id}/example-xlsx`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("다운로드 실패");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `안건양식_${name}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("엑셀 다운로드에 실패했습니다.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-su-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-su-neutral">안건 템플릿 관리</h1>
          <p className="text-su-muted mt-1">
            자주 사용하는 안건 양식을 템플릿으로 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {reorderSaving && (
            <span className="text-xs text-su-muted flex items-center gap-1">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              순서 저장 중…
            </span>
          )}
          <Button variant="secondary" onClick={handleSeedDefaults}>
            <Sparkles className="h-4 w-4 mr-2" />
            기본 템플릿 생성
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            새 템플릿
          </Button>
        </div>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-su-muted opacity-50" />
            <p className="mt-4 text-su-muted">등록된 템플릿이 없습니다.</p>
            <Button className="mt-4" onClick={handleSeedDefaults}>
              <Sparkles className="h-4 w-4 mr-2" />
              기본 템플릿 생성하기
            </Button>
          </CardContent>
        </Card>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={templates.map((t) => t.id)} strategy={rectSortingStrategy}>
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {templates.map((template, index) => (
                <SortableTemplateCard
                  key={template.id}
                  template={template}
                  index={index}
                  onPreview={openPreview}
                  onDownloadXlsx={handleDownloadXlsx}
                  onEdit={openEditDialog}
                  onHardDelete={handleHardDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "템플릿 수정" : "새 템플릿 만들기"}
            </DialogTitle>
            <DialogDescription>
              안건 작성 시 사용할 템플릿을 정의합니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">템플릿 이름 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="예: 교원 해외출장"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">설명</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="템플릿 사용 용도 설명"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>템플릿 내용</Label>
              <AgendaContentEditor
                value={formData.contentJson}
                onChange={(contentJson) =>
                  setFormData({ ...formData, contentJson })
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsDialogOpen(false)}>
              취소
            </Button>
            <Button onClick={handleSubmit} disabled={!formData.name}>
              {editingTemplate ? "수정" : "생성"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>템플릿 미리보기</DialogTitle>
          </DialogHeader>
          <AgendaContentPreview content={previewContent} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useEffect, useState, useRef } from "react";
import { Plus, Pencil, Trash2, BookOpen, FileText, Upload, Download, X } from "lucide-react";
import { getAccessToken } from "@/lib/auth";

interface Guideline {
  id: number;
  title: string;
  content: string;
  filePath?: string;
  fileName?: string;
  createdAt: string;
  updatedAt: string;
}

export default function GuidelinesPage() {
  const [guidelines, setGuidelines] = useState<Guideline[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingGuideline, setEditingGuideline] = useState<Guideline | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadGuidelines();
  }, []);

  const loadGuidelines = async () => {
    try {
      const res = await fetch("/api/guidelines").catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setGuidelines(data.data || []);
      }
    } catch (error) {
      console.error("가이드라인 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const token = getAccessToken();
      if (!token) {
        alert("로그인이 필요합니다.");
        return;
      }

      const formDataObj = new FormData();
      formDataObj.append("title", formData.title);
      formDataObj.append("content", formData.content);
      
      if (selectedFile) {
        formDataObj.append("file", selectedFile);
      }

      const url = editingGuideline 
        ? `/api/guidelines/${editingGuideline.id}`
        : "/api/guidelines";
      
      const method = editingGuideline ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formDataObj,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "저장에 실패했습니다.");
      }

      setShowModal(false);
      setEditingGuideline(null);
      setFormData({ title: "", content: "" });
      setSelectedFile(null);
      loadGuidelines();
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (guideline: Guideline) => {
    setEditingGuideline(guideline);
    setFormData({
      title: guideline.title,
      content: guideline.content,
    });
    setSelectedFile(null);
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    
    try {
      const token = getAccessToken();
      if (!token) {
        alert("로그인이 필요합니다.");
        return;
      }

      const response = await fetch(`/api/guidelines/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("삭제에 실패했습니다.");
      }

      loadGuidelines();
    } catch (error) {
      alert("삭제에 실패했습니다.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  if (isLoading) {
    return <div style={{ padding: 40, textAlign: "center" }}>로딩 중...</div>;
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>
            가이드 관리
          </h1>
          <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
            안건 작성 가이드와 규정을 관리합니다.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingGuideline(null);
            setFormData({ title: "", content: "" });
            setSelectedFile(null);
            setShowModal(true);
          }}
          className="btn btn-primary"
        >
          <Plus size={18} />
          가이드 추가
        </button>
      </div>

      {/* 카드 목록 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: 16,
        }}
      >
        {guidelines.map((guideline) => (
          <div key={guideline.id} className="card" style={{ padding: 20 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: "#dbeafe",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#2563eb",
                  flexShrink: 0,
                }}
              >
                <BookOpen size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontWeight: 600, marginBottom: 4 }}>{guideline.title}</h3>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--su-text-muted)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                  }}
                >
                  {guideline.content}
                </p>
              </div>
            </div>
            
            {/* 첨부 파일 표시 */}
            {guideline.fileName && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 12px",
                  background: "#f3f4f6",
                  borderRadius: 8,
                  marginBottom: 12,
                  fontSize: 13,
                }}
              >
                <FileText size={16} style={{ color: "#6b7280" }} />
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {guideline.fileName}
                </span>
                <a
                  href={guideline.filePath}
                  download={guideline.fileName}
                  style={{ color: "#2563eb" }}
                  title="다운로드"
                >
                  <Download size={16} />
                </a>
              </div>
            )}
            
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={() => handleEdit(guideline)} className="btn btn-ghost btn-sm">
                <Pencil size={16} />
              </button>
              <button
                onClick={() => handleDelete(guideline.id)}
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--su-danger)" }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
        
        {guidelines.length === 0 && (
          <div
            className="card"
            style={{
              padding: 40,
              textAlign: "center",
              gridColumn: "1 / -1",
            }}
          >
            <FileText size={48} style={{ color: "var(--su-text-light)", margin: "0 auto 16px" }} />
            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
              등록된 가이드가 없습니다
            </h3>
            <p style={{ color: "var(--su-text-muted)", marginBottom: 16 }}>
              안건 작성 가이드를 추가해주세요.
            </p>
            <button
              onClick={() => {
                setEditingGuideline(null);
                setFormData({ title: "", content: "" });
                setSelectedFile(null);
                setShowModal(true);
              }}
              className="btn btn-primary"
            >
              <Plus size={18} />
              첫 가이드 추가
            </button>
          </div>
        )}
      </div>

      {/* 모달 */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="card"
            style={{ width: "100%", maxWidth: 600, margin: 20, maxHeight: "90vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingGuideline ? "가이드 수정" : "가이드 추가"}
              </h2>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: 24 }}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  제목 *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input"
                  required
                  placeholder="가이드 제목"
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  내용 *
                </label>
                <textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="input"
                  rows={10}
                  required
                  placeholder="마크다운 형식으로 작성하세요"
                  style={{ resize: "vertical", fontFamily: "monospace" }}
                />
              </div>
              
              {/* 파일 업로드 */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  첨부파일 (선택)
                </label>
                
                {/* 기존 파일 표시 */}
                {editingGuideline?.fileName && !selectedFile && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 12px",
                      background: "#f3f4f6",
                      borderRadius: 8,
                      marginBottom: 12,
                      fontSize: 13,
                    }}
                  >
                    <FileText size={16} style={{ color: "#6b7280" }} />
                    <span style={{ flex: 1 }}>{editingGuideline.fileName}</span>
                    <span style={{ color: "#6b7280", fontSize: 12 }}>기존 파일</span>
                  </div>
                )}
                
                {/* 새로 선택된 파일 표시 */}
                {selectedFile && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 12px",
                      background: "#dbeafe",
                      borderRadius: 8,
                      marginBottom: 12,
                      fontSize: 13,
                    }}
                  >
                    <FileText size={16} style={{ color: "#2563eb" }} />
                    <span style={{ flex: 1 }}>{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={removeSelectedFile}
                      style={{ color: "#6b7280", background: "none", border: "none", cursor: "pointer" }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
                
                <div
                  style={{
                    border: "2px dashed #d1d5db",
                    borderRadius: 8,
                    padding: 20,
                    textAlign: "center",
                    cursor: "pointer",
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={24} style={{ color: "#9ca3af", marginBottom: 8 }} />
                  <p style={{ fontSize: 14, color: "#6b7280" }}>
                    클릭하여 파일 선택
                  </p>
                  <p style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>
                    PDF, Word, 텍스트 파일 등 (최대 10MB)
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                  accept=".pdf,.doc,.docx,.txt,.hwp"
                />
              </div>
              
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)} 
                  className="btn btn-secondary"
                  disabled={isSubmitting}
                >
                  취소
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? "저장 중..." : (editingGuideline ? "수정" : "추가")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

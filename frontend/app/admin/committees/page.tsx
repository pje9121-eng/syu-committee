"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Building2, Users, UserPlus, X, ChevronDown, ChevronUp } from "lucide-react";
import { authFetch } from "@/lib/auth";

interface Committee {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
}

interface CommitteeMember {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  role: string;
  semester: string | null;
  isActive: boolean;
}

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

const MEMBER_ROLE_LABELS: Record<string, string> = {
  chair: "위원장",
  secretary: "간사",
  member: "위원",
};

const MEMBER_ROLE_COLORS: Record<string, { bg: string; color: string }> = {
  chair: { bg: "#fef3c7", color: "#92400e" },
  secretary: { bg: "#dbeafe", color: "#1e40af" },
  member: { bg: "#f3f4f6", color: "#374151" },
};

// 현재 학기 계산
function getCurrentSemester(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return `${year}-${month <= 6 ? 1 : 2}`;
}

export default function CommitteesPage() {
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCommittee, setEditingCommittee] = useState<Committee | null>(null);
  const [formData, setFormData] = useState({ name: "", description: "", isActive: true });

  // 위원 관리 상태
  const [expandedCommitteeId, setExpandedCommitteeId] = useState<number | null>(null);
  const [members, setMembers] = useState<CommitteeMember[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [selectedSemester, setSelectedSemester] = useState(getCurrentSemester());
  const [loadingMembers, setLoadingMembers] = useState(false);

  // 위원 추가 상태
  const [showAddMember, setShowAddMember] = useState(false);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [addForm, setAddForm] = useState({ userId: "", role: "member", semester: getCurrentSemester() });

  useEffect(() => {
    loadCommittees();
  }, []);

  const loadCommittees = async () => {
    try {
      const res = await fetch("/api/committees?limit=100");
      const data = await res.json();
      setCommittees(data.data || []);
    } catch (error) {
      console.error("위원회 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMembers = async (committeeId: number, semester?: string) => {
    setLoadingMembers(true);
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const semParam = semester ? `?semester=${semester}` : "";
      const res = await fetch(`/api/committees/${committeeId}/members${semParam}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }

      // 학기 목록도 로드
      const semRes = await fetch(`/api/committees/${committeeId}/semesters`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (semRes.ok) {
        const semData = await semRes.json();
        setSemesters(semData);
      }
    } catch {
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  const loadUsers = async () => {
    try {
      const res = await authFetch<{ data: User[] }>("users");
      setAllUsers(res.data || []);
    } catch {
      setAllUsers([]);
    }
  };

  const toggleExpand = (committeeId: number) => {
    if (expandedCommitteeId === committeeId) {
      setExpandedCommitteeId(null);
      setMembers([]);
    } else {
      setExpandedCommitteeId(committeeId);
      loadMembers(committeeId, selectedSemester);
    }
  };

  const handleSemesterChange = (semester: string) => {
    setSelectedSemester(semester);
    if (expandedCommitteeId) {
      loadMembers(expandedCommitteeId, semester);
    }
  };

  const handleAddMember = async () => {
    if (!addForm.userId || !expandedCommitteeId) return;
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const res = await fetch(`/api/committees/${expandedCommitteeId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: Number(addForm.userId),
          role: addForm.role,
          semester: addForm.semester,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "추가 실패");
      }
      setShowAddMember(false);
      setAddForm({ userId: "", role: "member", semester: selectedSemester });
      loadMembers(expandedCommitteeId, selectedSemester);
    } catch (err: any) {
      alert(err.message || "위원 추가에 실패했습니다.");
    }
  };

  const handleRemoveMember = async (memberId: number) => {
    if (!confirm("이 위원을 해제하시겠습니까?") || !expandedCommitteeId) return;
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      await fetch(`/api/committees/${expandedCommitteeId}/members/${memberId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      loadMembers(expandedCommitteeId, selectedSemester);
    } catch {
      alert("해제에 실패했습니다.");
    }
  };

  const handleChangeRole = async (memberId: number, newRole: string) => {
    if (!expandedCommitteeId) return;
    try {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      await fetch(`/api/committees/${expandedCommitteeId}/members/${memberId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role: newRole }),
      });
      loadMembers(expandedCommitteeId, selectedSemester);
    } catch {
      alert("역할 변경에 실패했습니다.");
    }
  };

  // 위원회 CRUD
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCommittee) {
        await authFetch(`committees/${editingCommittee.id}`, {
          method: "PATCH",
          body: JSON.stringify(formData),
        });
      } else {
        await authFetch("committees", {
          method: "POST",
          body: JSON.stringify(formData),
        });
      }
      setShowModal(false);
      setEditingCommittee(null);
      setFormData({ name: "", description: "", isActive: true });
      loadCommittees();
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장에 실패했습니다.");
    }
  };

  const handleEdit = (committee: Committee) => {
    setEditingCommittee(committee);
    setFormData({
      name: committee.name,
      description: committee.description || "",
      isActive: committee.isActive,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
      await authFetch(`committees/${id}`, { method: "DELETE" });
      loadCommittees();
    } catch {
      alert("삭제에 실패했습니다.");
    }
  };

  if (isLoading) {
    return <div style={{ padding: 40, textAlign: "center" }}>로딩 중...</div>;
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>위원회 관리</h1>
          <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
            위원회를 관리하고, 각 위원회에 위원을 배정합니다.
          </p>
        </div>
        <button
          onClick={() => { setEditingCommittee(null); setFormData({ name: "", description: "", isActive: true }); setShowModal(true); }}
          className="btn btn-primary"
        >
          <Plus size={18} />
          위원회 추가
        </button>
      </div>

      {/* 위원회 목록 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {committees.map((committee) => {
          const isExpanded = expandedCommitteeId === committee.id;

          return (
            <div key={committee.id} className="card" style={{ overflow: "hidden" }}>
              {/* 위원회 행 */}
              <div
                style={{
                  padding: "16px 20px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  background: isExpanded ? "#f8fafc" : "transparent",
                }}
                onClick={() => toggleExpand(committee.id)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: "#dbeafe", display: "flex", alignItems: "center",
                    justifyContent: "center", color: "#1e40af",
                  }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{committee.name}</div>
                    {committee.description && (
                      <div style={{ fontSize: 13, color: "var(--su-text-muted)", marginTop: 2 }}>
                        {committee.description}
                      </div>
                    )}
                  </div>
                  <span style={{
                    marginLeft: 8, padding: "3px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600,
                    background: committee.isActive ? "#dcfce7" : "#fee2e2",
                    color: committee.isActive ? "#166534" : "#991b1b",
                  }}>
                    {committee.isActive ? "활성" : "비활성"}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button onClick={(e) => { e.stopPropagation(); handleEdit(committee); }} className="btn btn-ghost btn-sm">
                    <Pencil size={16} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(committee.id); }} className="btn btn-ghost btn-sm" style={{ color: "var(--su-danger)" }}>
                    <Trash2 size={16} />
                  </button>
                  {isExpanded ? <ChevronUp size={18} color="#64748b" /> : <ChevronDown size={18} color="#64748b" />}
                </div>
              </div>

              {/* 위원 관리 패널 */}
              {isExpanded && (
                <div style={{ borderTop: "1px solid var(--su-border-light)", padding: "16px 20px", background: "#fafbfc" }}>
                  {/* 학기 선택 + 위원 추가 */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <Users size={18} color="#3b82f6" />
                      <span style={{ fontWeight: 600, fontSize: 15 }}>위원 배정</span>
                      <select
                        value={selectedSemester}
                        onChange={(e) => handleSemesterChange(e.target.value)}
                        className="input"
                        style={{ width: "auto", padding: "4px 8px", fontSize: 13 }}
                      >
                        <option value={getCurrentSemester()}>{getCurrentSemester()} (현재)</option>
                        {semesters.filter((s) => s !== getCurrentSemester()).map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        setShowAddMember(true);
                        setAddForm({ userId: "", role: "member", semester: selectedSemester });
                        if (allUsers.length === 0) loadUsers();
                      }}
                      style={{
                        display: "flex", alignItems: "center", gap: 6,
                        padding: "6px 14px", background: "#3b82f6", color: "white",
                        border: "none", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
                      }}
                    >
                      <UserPlus size={15} />
                      위원 추가
                    </button>
                  </div>

                  {/* 위원 추가 폼 (인라인) */}
                  {showAddMember && (
                    <div style={{
                      padding: 16, background: "white", border: "1px solid #e2e8f0",
                      borderRadius: 8, marginBottom: 12, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap",
                    }}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>사용자 선택</label>
                        <select
                          value={addForm.userId}
                          onChange={(e) => setAddForm({ ...addForm, userId: e.target.value })}
                          className="input"
                          style={{ fontSize: 13 }}
                        >
                          <option value="">-- 사용자 선택 --</option>
                          {allUsers
                            .filter((u) => !members.find((m) => m.userId === u.id))
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.email})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div style={{ width: 120 }}>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>역할</label>
                        <select
                          value={addForm.role}
                          onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                          className="input"
                          style={{ fontSize: 13 }}
                        >
                          <option value="member">위원</option>
                          <option value="chair">위원장</option>
                          <option value="secretary">간사</option>
                        </select>
                      </div>
                      <div style={{ width: 120 }}>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>학기</label>
                        <input
                          type="text"
                          value={addForm.semester}
                          onChange={(e) => setAddForm({ ...addForm, semester: e.target.value })}
                          className="input"
                          style={{ fontSize: 13 }}
                          placeholder="2026-1"
                        />
                      </div>
                      <button onClick={handleAddMember} className="btn btn-primary" style={{ height: 36, fontSize: 13 }}>추가</button>
                      <button onClick={() => setShowAddMember(false)} className="btn btn-secondary" style={{ height: 36, fontSize: 13 }}>취소</button>
                    </div>
                  )}

                  {/* 위원 목록 */}
                  {loadingMembers ? (
                    <div style={{ textAlign: "center", padding: 20, color: "#64748b" }}>로딩 중...</div>
                  ) : members.length === 0 ? (
                    <div style={{ textAlign: "center", padding: 24, color: "#94a3b8", fontSize: 13 }}>
                      해당 학기에 배정된 위원이 없습니다.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {members.map((member) => {
                        const roleStyle = MEMBER_ROLE_COLORS[member.role] || MEMBER_ROLE_COLORS.member;
                        return (
                          <div
                            key={member.id}
                            style={{
                              display: "flex", alignItems: "center", justifyContent: "space-between",
                              padding: "10px 14px", background: "white", borderRadius: 8,
                              border: "1px solid #e2e8f0",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{
                                width: 32, height: 32, borderRadius: "50%",
                                background: "#e2e8f0", display: "flex", alignItems: "center",
                                justifyContent: "center", fontSize: 13, fontWeight: 600, color: "#475569",
                              }}>
                                {member.userName?.charAt(0)}
                              </div>
                              <div>
                                <div style={{ fontSize: 14, fontWeight: 500 }}>{member.userName}</div>
                                <div style={{ fontSize: 12, color: "#94a3b8" }}>{member.userEmail}</div>
                              </div>
                              <span style={{
                                padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
                                background: roleStyle.bg, color: roleStyle.color,
                              }}>
                                {MEMBER_ROLE_LABELS[member.role] || member.role}
                              </span>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <select
                                value={member.role}
                                onChange={(e) => handleChangeRole(member.id, e.target.value)}
                                style={{
                                  padding: "4px 8px", fontSize: 12, border: "1px solid #e2e8f0",
                                  borderRadius: 4, background: "white", cursor: "pointer",
                                }}
                              >
                                <option value="member">위원</option>
                                <option value="chair">위원장</option>
                                <option value="secretary">간사</option>
                              </select>
                              <button
                                onClick={() => handleRemoveMember(member.id)}
                                style={{
                                  padding: "4px 8px", background: "none", border: "none",
                                  cursor: "pointer", color: "#ef4444",
                                }}
                                title="위원 해제"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {committees.length === 0 && (
          <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--su-text-muted)" }}>
            등록된 위원회가 없습니다.
          </div>
        )}
      </div>

      {/* 위원회 추가/수정 모달 */}
      {showModal && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
          onClick={() => setShowModal(false)}
        >
          <div className="card" style={{ width: "100%", maxWidth: 480, margin: 20 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingCommittee ? "위원회 수정" : "위원회 추가"}
              </h2>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: 24 }}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>위원회명 *</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="input" required placeholder="예: 규정심의위원회" />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>설명</label>
                <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input" rows={3} placeholder="위원회에 대한 설명" style={{ resize: "vertical" }} />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                  <input type="checkbox" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} style={{ width: 18, height: 18 }} />
                  <span style={{ fontSize: 14, fontWeight: 500 }}>활성화</span>
                </label>
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">취소</button>
                <button type="submit" className="btn btn-primary">{editingCommittee ? "수정" : "추가"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

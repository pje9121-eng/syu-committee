"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { authFetch } from "@/lib/auth";

interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  department?: {
    id: number;
    name: string;
  };
  createdAt: string;
}

interface Department {
  id: number;
  name: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    email: "",
    name: "",
    password: "",
    role: "viewer",
    departmentId: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [usersRes, deptsRes] = await Promise.all([
        authFetch<{ data: User[] }>("users"),
        fetch("/api/departments").then((r) => r.json()),
      ]);
      setUsers(usersRes.data || []);
      setDepartments(deptsRes.data || []);
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: Record<string, unknown> = {
        email: formData.email,
        name: formData.name,
        role: formData.role,
        departmentId: formData.departmentId ? Number(formData.departmentId) : null,
      };

      if (formData.password) {
        body.password = formData.password;
      }

      if (editingUser) {
        await authFetch(`users/${editingUser.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      } else {
        body.password = formData.password;
        await authFetch("users", {
          method: "POST",
          body: JSON.stringify(body),
        });
      }

      setShowModal(false);
      setEditingUser(null);
      setFormData({ email: "", name: "", password: "", role: "viewer", departmentId: "" });
      loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장에 실패했습니다.");
    }
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      name: user.name,
      password: "",
      role: user.role,
      departmentId: user.department?.id?.toString() || "",
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
      await authFetch(`users/${id}`, { method: "DELETE" });
      loadData();
    } catch (error) {
      alert("삭제에 실패했습니다.");
    }
  };

  const getRoleBadge = (role: string) => {
    const styles: Record<string, { bg: string; color: string; label: string }> = {
      admin: { bg: "#fee2e2", color: "#991b1b", label: "관리자" },
      dept_manager: { bg: "#dbeafe", color: "#1e40af", label: "부서담당자" },
      viewer: { bg: "#e5e7eb", color: "#374151", label: "열람자" },
    };
    const style = styles[role] || styles.viewer;
    return (
      <span
        style={{
          padding: "4px 10px",
          borderRadius: 100,
          fontSize: 12,
          fontWeight: 600,
          background: style.bg,
          color: style.color,
        }}
      >
        {style.label}
      </span>
    );
  };

  if (isLoading) {
    return <div>로딩 중...</div>;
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
            사람·권한 관리
          </h1>
          <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
            사용자, 소속 부서, 역할(권한)을 통합 관리합니다.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingUser(null);
            setFormData({ email: "", name: "", password: "", role: "viewer", departmentId: "" });
            setShowModal(true);
          }}
          className="btn btn-primary"
        >
          <Plus size={18} />
          사용자 추가
        </button>
      </div>

      {/* 테이블 */}
      <div className="card" style={{ overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "var(--su-bg-soft)" }}>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                이름
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                이메일
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                역할
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                부서
              </th>
              <th style={{ padding: "14px 16px", textAlign: "right", fontWeight: 600, fontSize: 14 }}>
                관리
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} style={{ borderBottom: "1px solid var(--su-border-light)" }}>
                <td style={{ padding: "14px 16px", fontWeight: 500 }}>{user.name}</td>
                <td style={{ padding: "14px 16px", color: "var(--su-text-muted)" }}>{user.email}</td>
                <td style={{ padding: "14px 16px" }}>{getRoleBadge(user.role)}</td>
                <td style={{ padding: "14px 16px", color: "var(--su-text-muted)" }}>
                  {user.department?.name || "-"}
                </td>
                <td style={{ padding: "14px 16px", textAlign: "right" }}>
                  <button
                    onClick={() => handleEdit(user)}
                    className="btn btn-ghost btn-sm"
                    style={{ marginRight: 8 }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(user.id)}
                    className="btn btn-ghost btn-sm"
                    style={{ color: "var(--su-danger)" }}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 40, textAlign: "center", color: "var(--su-text-muted)" }}>
                  등록된 사용자가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
            style={{ width: "100%", maxWidth: 480, margin: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingUser ? "사용자 수정" : "사용자 추가"}
              </h2>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: 24 }}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  이름
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  required
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  이메일
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input"
                  required
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  비밀번호 {editingUser && "(변경 시에만 입력)"}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input"
                  {...(!editingUser && { required: true })}
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  역할
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="input"
                  style={{ cursor: "pointer" }}
                >
                  <option value="admin">관리자</option>
                  <option value="dept_manager">부서담당자</option>
                  <option value="viewer">열람자</option>
                </select>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                  부서
                </label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="input"
                  style={{ cursor: "pointer" }}
                >
                  <option value="">부서 없음</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn btn-secondary"
                >
                  취소
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingUser ? "수정" : "추가"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}




"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Clock, Eye, Trash2, Plus, CheckCircle, XCircle } from "lucide-react";
import { authFetch } from "@/lib/auth";

interface Minute {
  id: number;
  title: string;
  meetingDate: string;
  status: string;
  committee?: { name: string } | null;
  uploadedBy?: { name: string } | null;
  createdAt: string;
}

export default function AdminMinutesPage() {
  const [minutes, setMinutes] = useState<Minute[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadMinutes();
  }, []);

  const loadMinutes = async () => {
    try {
      const data = await authFetch<{ data?: Minute[] }>("minutes?limit=50");
      setMinutes(data.data || []);
    } catch (error) {
      console.error("회의록 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      await authFetch(`minutes/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      loadMinutes();
    } catch (error) {
      alert("상태 변경에 실패했습니다.");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
      await authFetch(`minutes/${id}`, { method: "DELETE" });
      loadMinutes();
    } catch (error) {
      alert("삭제에 실패했습니다.");
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { bg: string; color: string; label: string }> = {
      uploaded: { bg: "#dbeafe", color: "#1e40af", label: "업로드됨" },
      reviewing: { bg: "#fef3c7", color: "#92400e", label: "검토 중" },
      approved: { bg: "#dcfce7", color: "#166534", label: "승인됨" },
    };
    const style = styles[status] || { bg: "#e5e7eb", color: "#374151", label: status };
    return (
      <span
        style={{
          padding: "4px 12px",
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
            회의록 관리
          </h1>
          <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
            업로드된 회의록을 관리하고 승인합니다.
          </p>
        </div>
        <Link href="/minutes/new" className="btn btn-primary">
          <Plus size={18} />
          새 회의록 업로드
        </Link>
      </div>

      {/* 테이블 */}
      <div className="card" style={{ overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "var(--su-bg-soft)" }}>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                제목
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                위원회
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                회의일
              </th>
              <th style={{ padding: "14px 16px", textAlign: "left", fontWeight: 600, fontSize: 14 }}>
                상태
              </th>
              <th style={{ padding: "14px 16px", textAlign: "right", fontWeight: 600, fontSize: 14 }}>
                관리
              </th>
            </tr>
          </thead>
          <tbody>
            {minutes.map((minute) => (
              <tr key={minute.id} style={{ borderBottom: "1px solid var(--su-border-light)" }}>
                <td style={{ padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: "var(--su-blue-100)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--su-blue-800)",
                      }}
                    >
                      <FileText size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 500 }}>{minute.title}</div>
                      <div style={{ fontSize: 12, color: "var(--su-text-muted)" }}>
                        {minute.uploadedBy?.name || "알 수 없음"}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "14px 16px", color: "var(--su-text-muted)" }}>
                  {minute.committee?.name || "-"}
                </td>
                <td style={{ padding: "14px 16px", color: "var(--su-text-muted)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Clock size={14} />
                    {new Date(minute.meetingDate).toLocaleDateString("ko-KR")}
                  </div>
                </td>
                <td style={{ padding: "14px 16px" }}>
                  {getStatusBadge(minute.status)}
                </td>
                <td style={{ padding: "14px 16px", textAlign: "right" }}>
                  <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    <Link
                      href={`/minutes/${minute.id}`}
                      className="btn btn-ghost btn-sm"
                      title="보기"
                    >
                      <Eye size={16} />
                    </Link>
                    {minute.status !== "approved" && (
                      <button
                        onClick={() => handleStatusChange(minute.id, "approved")}
                        className="btn btn-ghost btn-sm"
                        style={{ color: "var(--su-success)" }}
                        title="승인"
                      >
                        <CheckCircle size={16} />
                      </button>
                    )}
                    {minute.status === "approved" && (
                      <button
                        onClick={() => handleStatusChange(minute.id, "reviewing")}
                        className="btn btn-ghost btn-sm"
                        style={{ color: "var(--su-warning)" }}
                        title="승인 취소"
                      >
                        <XCircle size={16} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(minute.id)}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--su-danger)" }}
                      title="삭제"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {minutes.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 40, textAlign: "center", color: "var(--su-text-muted)" }}>
                  등록된 회의록이 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}




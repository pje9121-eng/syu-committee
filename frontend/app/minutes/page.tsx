"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Clock, ArrowRight, Search, Filter, Plus, Download } from "lucide-react";

interface Committee {
  id: number;
  name: string;
}

interface Minute {
  id: number;
  title: string;
  meetingDate: string;
  status: string;
  committee?: { name: string } | null;
  agendaItems: unknown[];
}

const STATUS_OPTIONS = [
  { value: "", label: "전체 상태" },
  { value: "uploaded", label: "업로드됨" },
  { value: "reviewing", label: "검토중" },
  { value: "approved", label: "승인됨" },
];

export default function MinutesPage() {
  const [minutes, setMinutes] = useState<Minute[]>([]);
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [committeeId, setCommitteeId] = useState("");
  const [keyword, setKeyword] = useState("");
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    // 사용자 정보 가져오기
    if (typeof window !== "undefined") {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          setUser(JSON.parse(userStr));
        } catch {
          setUser(null);
        }
      }
    }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [minutesRes, committeesRes] = await Promise.all([
        fetch("/api/minutes?limit=20").then((r) => r.json()),
        fetch("/api/committees").then((r) => r.json()),
      ]);
      setMinutes(minutesRes.data || []);
      setCommittees(committeesRes.data || []);
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (committeeId) params.set("committeeId", committeeId);
      if (keyword) params.set("keyword", keyword);
      params.set("limit", "20");

      const res = await fetch(`/api/minutes?${params.toString()}`);
      const data = await res.json();
      setMinutes(data.data || []);
    } catch (error) {
      console.error("검색 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setStatus("");
    setCommitteeId("");
    setKeyword("");
    loadData();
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

  return (
    <div>
      {/* 히어로 섹션 */}
      <section
        style={{
          background: "linear-gradient(135deg, var(--su-blue-800), var(--su-blue-600))",
          color: "#fff",
          padding: "48px 32px",
          borderRadius: "var(--su-radius-xl)",
          marginBottom: 32,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <FileText size={24} />
          <span style={{ fontSize: 14, fontWeight: 600, opacity: 0.9 }}>
            회의록 관리
          </span>
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 800, marginBottom: 12, lineHeight: 1.3 }}>
          회의록 열람 및 검토
        </h1>
        <p style={{ fontSize: 16, opacity: 0.9, maxWidth: 600, marginBottom: 24 }}>
          업로드된 회의록을 열람하고, 안건별 정보와 검증 결과를 확인하세요.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {/* 관리자만 업로드 버튼 표시 */}
          {user?.role === "ADMIN" && (
            <>
              <Link href="/minutes/new" className="btn btn-white">
                <Plus size={18} />
                새 회의록 업로드
              </Link>
              <Link href="/admin/minutes" className="btn btn-outline-white">
                회의록 관리
              </Link>
            </>
          )}
          {/* 사용자/위원은 안내 메시지만 표시 */}
          {user?.role !== "ADMIN" && (
            <div
              style={{
                padding: "10px 20px",
                background: "rgba(255,255,255,0.1)",
                borderRadius: 8,
                fontSize: 14,
              }}
            >
              회의록을 열람하고 PDF를 다운로드할 수 있습니다.
            </div>
          )}
        </div>
      </section>

      {/* 필터 섹션 */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
            <Filter size={20} />
            필터 및 검색
          </h2>
        </div>
        <div style={{ padding: 24 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 16,
              marginBottom: 16,
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--su-text-secondary)",
                }}
              >
                상태
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input"
                style={{ cursor: "pointer" }}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--su-text-secondary)",
                }}
              >
                위원회
              </label>
              <select
                value={committeeId}
                onChange={(e) => setCommitteeId(e.target.value)}
                className="input"
                style={{ cursor: "pointer" }}
              >
                <option value="">전체 위원회</option>
                {committees.map((comm) => (
                  <option key={comm.id} value={comm.id}>
                    {comm.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--su-text-secondary)",
                }}
              >
                키워드
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="제목 검색..."
                className="input"
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <button onClick={handleSearch} className="btn btn-primary">
              <Search size={18} />
              검색
            </button>
            <button onClick={handleReset} className="btn btn-secondary">
              초기화
            </button>
          </div>
        </div>
      </div>

      {/* 회의록 목록 */}
      <div className="card">
        <div
          style={{
            padding: "16px 24px",
            borderBottom: "1px solid var(--su-border-light)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>
            회의록 목록
            <span
              style={{
                marginLeft: 8,
                fontSize: 14,
                fontWeight: 500,
                color: "var(--su-text-muted)",
              }}
            >
              ({minutes.length}건)
            </span>
          </h2>
        </div>

        {isLoading ? (
          <div style={{ padding: 60, textAlign: "center", color: "var(--su-text-muted)" }}>
            로딩 중...
          </div>
        ) : minutes.length > 0 ? (
          <div>
            {minutes.map((minute) => (
              <div
                key={minute.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 24px",
                  borderBottom: "1px solid var(--su-border-light)",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{minute.title}</div>
                  <div
                    style={{
                      fontSize: 13,
                      color: "var(--su-text-muted)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Clock size={14} />
                    {minute.committee?.name || "위원회 미지정"} •{" "}
                    {new Date(minute.meetingDate).toLocaleDateString("ko-KR")} •{" "}
                    안건 {minute.agendaItems?.length || 0}건
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {getStatusBadge(minute.status)}
                  <Link href={`/minutes/${minute.id}`} className="btn btn-secondary btn-sm">
                    상세보기
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              padding: 60,
              textAlign: "center",
            }}
          >
            <FileText
              size={48}
              style={{ color: "var(--su-text-light)", margin: "0 auto 16px" }}
            />
            <h3
              style={{
                fontSize: 18,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
                marginBottom: 8,
              }}
            >
              등록된 회의록이 없습니다
            </h3>
            <p style={{ color: "var(--su-text-muted)", marginBottom: 24 }}>
              새 회의록을 업로드하여 시작하세요.
            </p>
            <Link href="/minutes/new" className="btn btn-primary">
              <Plus size={18} />
              새 회의록 업로드
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

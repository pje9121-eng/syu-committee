"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, LogOut, Settings, ChevronDown, Bell, Menu } from "lucide-react";

interface UserInfo {
  id: number;
  email: string;
  name: string;
  role: string;
  departmentId?: number;
}

const ROLE_MAP: Record<string, { label: string; level: string }> = {
  ADMIN: { label: "관리자", level: "Lv.5" },
  COMMITTEE_MEMBER: { label: "위원", level: "Lv.3" },
  USER: { label: "실무자", level: "Lv.4" },
};

export default function Header() {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const loadUser = () => {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        try { setUser(JSON.parse(storedUser)); } catch { setUser(null); }
      } else {
        setUser(null);
      }
    };
    loadUser();
    const handleStorageChange = () => loadUser();
    const handleAuthChange = () => loadUser();
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("authChange", handleAuthChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("authChange", handleAuthChange);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    setUser(null);
    setIsDropdownOpen(false);
    router.push("/auth/login");
    router.refresh();
  };

  const roleInfo = user ? (ROLE_MAP[user.role] || { label: user.role, level: "" }) : null;

  const emblem = (
    <div style={{ display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
      <Link href="https://www.syu.ac.kr" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", flexShrink: 0 }}>
        <img
          src="/syu-logo-full.png"
          alt="삼육대학교"
          style={{ height: 44, width: "auto", objectFit: "contain", display: "block" }}
        />
      </Link>
      <span style={{ display: "block", width: 1, height: 32, background: "#d1d5db", flexShrink: 0 }} />
      <Link href="/" style={{ textDecoration: "none", flexShrink: 0 }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: "var(--su-primary)", whiteSpace: "nowrap" }}>행정위원회 포털</span>
      </Link>
    </div>
  );

  if (!isMounted) {
    return (
      <header className="site-header">
        <div className="header-inner">
          {emblem}
          <div style={{ flex: 1 }} />
          <Link href="/auth/login" className="btn btn-primary btn-sm">로그인</Link>
        </div>
      </header>
    );
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        {emblem}
        <div style={{ flex: 1 }} />

        {/* 우측 액션 영역 */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {user ? (
            <>
              {/* 역할 배지 */}
              <div style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "5px 10px", background: "#f3f4f6", borderRadius: 8,
                border: "1px solid transparent",
              }}>
                <span style={{ fontSize: 10, color: "#6b7280" }}>역할:</span>
                <span style={{ fontSize: 12, fontWeight: 500, color: "#111827" }}>{roleInfo?.label}</span>
                {roleInfo?.level && (
                  <span style={{
                    fontSize: 10, background: "#1f2937", color: "white",
                    padding: "1px 5px", borderRadius: 3, fontWeight: 500,
                  }}>{roleInfo.level}</span>
                )}
              </div>

              {/* 알림 벨 */}
              <button
                type="button"
                onClick={() => {}}
                style={{
                  position: "relative", padding: 6, background: "none", border: "none",
                  cursor: "pointer", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "#f3f4f6"}
                onMouseLeave={(e) => e.currentTarget.style.background = "none"}
                aria-label="알림"
              >
                <Bell size={20} color="#6b7280" />
                <span style={{
                  position: "absolute", top: 4, right: 4,
                  width: 8, height: 8, background: "#ef4444", borderRadius: "50%",
                }} />
              </button>

              {/* 사용자 프로필 드롭다운 */}
              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "4px 8px", background: "none", border: "none",
                    cursor: "pointer", borderRadius: 8,
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#f3f4f6"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "none"}
                >
                  <div style={{
                    width: 28, height: 28, background: "#e5e7eb", borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <User size={16} color="#6b7280" />
                  </div>
                  <span style={{ fontSize: 14, color: "#374151" }}>{user.name}</span>
                  <ChevronDown size={16} color="#9ca3af" style={{
                    transform: isDropdownOpen ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s",
                  }} />
                </button>

                {isDropdownOpen && (
                  <>
                    <div
                      style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }}
                      onClick={() => setIsDropdownOpen(false)}
                    />
                    <div style={{
                      position: "absolute", top: "100%", right: 0, marginTop: 8,
                      width: 200, background: "#fff", borderRadius: 10,
                      boxShadow: "0 4px 20px rgba(0,0,0,0.15)", border: "1px solid #e5e7eb",
                      zIndex: 50, overflow: "hidden",
                    }}>
                      <div style={{
                        padding: "12px 16px", borderBottom: "1px solid #f3f4f6", background: "#f9fafb",
                      }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>{user.name}</div>
                        <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{user.email}</div>
                      </div>

                      <Link
                        href="/mypage"
                        onClick={() => setIsDropdownOpen(false)}
                        style={{
                          display: "flex", alignItems: "center", gap: 8,
                          padding: "12px 16px", fontSize: 14, color: "#374151",
                          textDecoration: "none",
                        }}
                        onMouseOver={(e) => e.currentTarget.style.background = "#f9fafb"}
                        onMouseOut={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        <User size={16} />마이페이지
                      </Link>

                      {user.role === "ADMIN" && (
                        <Link
                          href="/admin/settings"
                          onClick={() => setIsDropdownOpen(false)}
                          style={{
                            display: "flex", alignItems: "center", gap: 8,
                            padding: "12px 16px", fontSize: 14, color: "#374151",
                            textDecoration: "none",
                          }}
                          onMouseOver={(e) => e.currentTarget.style.background = "#f9fafb"}
                          onMouseOut={(e) => e.currentTarget.style.background = "transparent"}
                        >
                          <Settings size={16} />관리 설정
                        </Link>
                      )}

                      <button
                        onClick={handleLogout}
                        style={{
                          display: "flex", alignItems: "center", gap: 8, width: "100%",
                          padding: "12px 16px", fontSize: 14, color: "#ef4444",
                          background: "none", border: "none", cursor: "pointer", textAlign: "left",
                        }}
                        onMouseOver={(e) => e.currentTarget.style.background = "#fef2f2"}
                        onMouseOut={(e) => e.currentTarget.style.background = "transparent"}
                      >
                        <LogOut size={16} />로그아웃
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <Link href="/auth/login" className="btn btn-primary btn-sm">로그인</Link>
          )}
        </div>
      </div>
    </header>
  );
}

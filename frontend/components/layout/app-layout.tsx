"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { getMenuItemsForRole } from "@/lib/site-config";

interface User {
  id: number;
  email: string;
  name: string;
  role: "USER" | "COMMITTEE_MEMBER" | "ADMIN";
  departmentId: number | null;
}

interface AppLayoutProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  allowedRoles?: string[];
}

function navIsActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  if (href === "/dashboard") return false;
  return pathname.startsWith(`${href}/`);
}

export default function AppLayout({
  children,
  requireAuth = true,
  allowedRoles,
}: AppLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = () => {
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const userStr = localStorage.getItem("user");

      if (!token || !userStr) {
        if (requireAuth) {
          router.push("/auth/login");
        }
        setIsLoading(false);
        return;
      }

      try {
        const userData = JSON.parse(userStr) as User;

        if (allowedRoles && !allowedRoles.includes(userData.role)) {
          alert("접근 권한이 없습니다.");
          router.push("/");
          return;
        }

        setUser(userData);
      } catch {
        if (requireAuth) {
          router.push("/auth/login");
        }
      }
      setIsLoading(false);
    };

    loadUser();

    const handleAuthChange = () => loadUser();
    window.addEventListener("authChange", handleAuthChange);
    return () => window.removeEventListener("authChange", handleAuthChange);
  }, [router, requireAuth, allowedRoles]);

  const handleLogout = () => {
    if (confirm("로그아웃 하시겠습니까?")) {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new Event("authChange"));
      router.push("/auth/login");
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "ADMIN":
        return { label: "관리자" };
      case "COMMITTEE_MEMBER":
        return { label: "위원" };
      case "USER":
        return { label: "안건작성자" };
      default:
        return { label: role };
    }
  };

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "50vh",
        }}
      >
        <p style={{ color: "var(--su-text-muted)" }}>로딩 중...</p>
      </div>
    );
  }

  if (!user && requireAuth) {
    return null;
  }

  if (!user) {
    return <>{children}</>;
  }

  const menuItems = getMenuItemsForRole(user?.role);
  const roleBadge = getRoleBadge(user.role);

  return (
    <div style={{ display: "flex", minHeight: "calc(100vh - 72px)" }}>
      <aside
        style={{
          width: 260,
          background: "var(--su-bg-white)",
          borderRight: "1px solid var(--su-border-light)",
          position: "fixed",
          top: 72,
          left: 0,
          height: "calc(100vh - 72px)",
          overflowY: "auto",
          zIndex: 90,
          boxShadow: "var(--su-shadow-sm)",
        }}
      >
        <div
          style={{
            padding: "18px 16px",
            borderBottom: "1px solid var(--su-border-light)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                background: "var(--su-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
                fontWeight: 600,
                color: "var(--su-bg-white)",
                flexShrink: 0,
              }}
            >
              {user.name.charAt(0)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--su-text-primary)",
                  lineHeight: 1.35,
                }}
              >
                {user.name}
              </div>
              <div
                style={{
                  display: "inline-block",
                  marginTop: 6,
                  padding: "2px 8px",
                  fontSize: 11,
                  fontWeight: 600,
                  background: "var(--su-bg-soft)",
                  color: "var(--su-text-muted)",
                  borderRadius: 6,
                  border: "1px solid var(--su-border-light)",
                }}
              >
                {roleBadge.label}
              </div>
            </div>
          </div>
        </div>

        <nav style={{ padding: "12px 0" }}>
          {user.role === "ADMIN" && (
            <div
              style={{
                padding: "6px 16px 8px",
                fontSize: 11,
                fontWeight: 600,
                color: "var(--su-text-muted)",
                letterSpacing: "0.02em",
              }}
            >
              관리자 메뉴
            </div>
          )}

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = navIsActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 16px",
                  margin: "2px 8px",
                  borderRadius: "var(--su-radius-sm)",
                  textDecoration: "none",
                  background: isActive ? "var(--su-bg-soft)" : "transparent",
                  color: isActive ? "var(--su-primary)" : "var(--su-text-secondary)",
                  fontSize: 14,
                  fontWeight: isActive ? 600 : 500,
                  transition: "background 0.15s, color 0.15s",
                  borderLeft: isActive ? "3px solid var(--su-primary)" : "3px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = "var(--su-bg-light)";
                    e.currentTarget.style.color = "var(--su-text-primary)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = "var(--su-text-secondary)";
                  }
                }}
              >
                <Icon size={18} strokeWidth={2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div
          style={{
            padding: "10px 8px",
            borderTop: "1px solid var(--su-border-light)",
            marginTop: "auto",
          }}
        >
          <button
            type="button"
            onClick={handleLogout}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 16px",
              margin: "0 8px",
              borderRadius: "var(--su-radius-sm)",
              color: "var(--su-text-muted)",
              background: "transparent",
              border: "none",
              width: "calc(100% - 16px)",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 500,
              transition: "background 0.15s, color 0.15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "var(--su-bg-soft)";
              e.currentTarget.style.color = "var(--su-danger)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = "var(--su-text-muted)";
            }}
          >
            <LogOut size={18} strokeWidth={2} />
            로그아웃
          </button>
        </div>
      </aside>

      <main
        style={{
          flex: 1,
          marginLeft: 260,
          background: "var(--su-bg-light)",
          minHeight: "calc(100vh - 72px)",
        }}
      >
        {children}
      </main>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { MenuItem, getMenuItemsForRole } from "@/lib/site-config";

function navIsActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  if (href === "/dashboard") return false;
  return pathname.startsWith(`${href}/`);
}

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<{
    name: string;
    role: string;
  } | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const userDataStr = localStorage.getItem("user");
    if (userDataStr) {
      try {
        setUser(JSON.parse(userDataStr));
      } catch {
        setUser(null);
      }
    }
  }, []);

  if (!isMounted || !user) {
    return null;
  }

  const menuItems: MenuItem[] = getMenuItemsForRole(user.role);

  return (
    <aside
      style={{
        width: 260,
        minHeight: "100vh",
        background: "var(--su-bg-white)",
        borderRight: "1px solid var(--su-border-light)",
        position: "fixed",
        top: 0,
        left: 0,
        overflowY: "auto",
        zIndex: 100,
        boxShadow: "var(--su-shadow-sm)",
      }}
    >
      <div
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid var(--su-border-light)",
        }}
      >
        <Link
          href="https://www.syu.ac.kr"
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: "block", marginBottom: 12, textDecoration: "none" }}
        >
          <img
            src="https://www.syu.ac.kr/grad/wp-content/themes/syu-hakbu/images/logo/logo.png"
            alt="삼육대학교"
            style={{ height: 28, width: "auto" }}
          />
        </Link>
        <div style={{ height: 1, background: "var(--su-border-light)", marginBottom: 12 }} />
        <Link
          href="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            textDecoration: "none",
          }}
        >
          <Image
            src="/syu-logo.png"
            alt="행정위원회"
            width={36}
            height={36}
            style={{ borderRadius: "50%", flexShrink: 0 }}
          />
          <div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                color: "var(--su-text-primary)",
                lineHeight: 1.3,
              }}
            >
              행정위원회
            </div>
            <div
              style={{
                fontSize: 11,
                color: "var(--su-text-muted)",
                lineHeight: 1.3,
              }}
            >
              포털
            </div>
          </div>
        </Link>
      </div>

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
            }}
          >
            {user.name.substring(0, 1)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--su-text-primary)",
              }}
            >
              {user.name}
            </div>
            <div
              style={{
                fontSize: 12,
                color: "var(--su-text-muted)",
                marginTop: 4,
              }}
            >
              {user.role === "ADMIN" && "관리자"}
              {user.role === "USER" && "안건 작성자"}
              {user.role === "COMMITTEE_MEMBER" && "위원회 위원"}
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
    </aside>
  );
}

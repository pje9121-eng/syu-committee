"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, LogIn, AlertCircle } from "lucide-react";

// 테스트 계정 목록 (3가지 역할만)
const TEST_ACCOUNTS = [
  {
    id: "user",
    label: "사용자",
    badge: "USER",
    description: "안건 작성 및 제출",
    email: "user@syu.ac.kr",
    password: "user1234!",
    role: "USER",
  },
  {
    id: "admin",
    label: "관리자",
    badge: "ADMIN",
    description: "시스템 전체 관리",
    email: "admin@syu.ac.kr",
    password: "admin1234!",
    role: "ADMIN",
  },
  {
    id: "member",
    label: "위원",
    badge: "MEMBER",
    description: "회의 참석 및 안건 심의",
    email: "member@syu.ac.kr",
    password: "member1234!",
    role: "COMMITTEE_MEMBER",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedTestAccount, setSelectedTestAccount] = useState<string>("user");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "로그인에 실패했습니다.");
      }

      // 토큰 저장 (accessToken 키로 통일)
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("token", data.accessToken); // 호환성 유지
      localStorage.setItem("user", JSON.stringify(data.user));

      // 커스텀 이벤트로 로그인 상태 변경 알림
      window.dispatchEvent(new Event("authChange"));

      // 모든 역할 공통 대시보드로 리다이렉트
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  // 테스트 계정으로 빠른 로그인
  const handleTestLogin = async (accountId: string) => {
    const account = TEST_ACCOUNTS.find((acc) => acc.id === accountId);
    if (!account) return;

    setEmail(account.email);
    setPassword(account.password);
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: account.email, password: account.password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "로그인에 실패했습니다.");
      }

      // 토큰 저장 (accessToken 키로 통일)
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("token", data.accessToken); // 호환성 유지
      localStorage.setItem("user", JSON.stringify(data.user));

      // 커스텀 이벤트로 로그인 상태 변경 알림
      window.dispatchEvent(new Event("authChange"));

      // 모든 역할 공통 대시보드로 리다이렉트
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "calc(100vh - 200px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 20px",
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 0,
        }}
      >
        {/* 헤더 */}
        <div
          style={{
            background: "linear-gradient(135deg, var(--su-blue-800), var(--su-blue-700))",
            color: "#fff",
            padding: "32px 24px",
            textAlign: "center",
            borderRadius: "var(--su-radius-lg) var(--su-radius-lg) 0 0",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              background: "rgba(255,255,255,0.15)",
              borderRadius: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <LogIn size={32} />
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
            삼육대학교 행정위원회 포털
          </h1>
          <p style={{ fontSize: 14, opacity: 0.9 }}>
            로그인하여 서비스를 이용하세요
          </p>
        </div>

        {/* 폼 */}
        <div style={{ padding: "32px 24px" }}>
          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "12px 16px",
                background: "#fee2e2",
                color: "#991b1b",
                borderRadius: "var(--su-radius-md)",
                marginBottom: 20,
                fontSize: 14,
              }}
            >
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {/* 테스트 역할 선택 */}
          <div style={{ marginBottom: 24 }}>
            <label
              style={{
                display: "block",
                marginBottom: 12,
                fontSize: 14,
                fontWeight: 600,
                color: "var(--su-text-secondary)",
              }}
            >
              테스트 역할 선택
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {TEST_ACCOUNTS.map((account) => (
                <label
                  key={account.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "12px 16px",
                    border: `2px solid ${
                      selectedTestAccount === account.id
                        ? "var(--su-primary)"
                        : "var(--su-border)"
                    }`,
                    borderRadius: "var(--su-radius-md)",
                    cursor: "pointer",
                    background:
                      selectedTestAccount === account.id
                        ? "rgba(54, 99, 181, 0.05)"
                        : "transparent",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    if (selectedTestAccount !== account.id) {
                      e.currentTarget.style.borderColor = "var(--su-primary-light)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedTestAccount !== account.id) {
                      e.currentTarget.style.borderColor = "var(--su-border)";
                    }
                  }}
                >
                  <input
                    type="radio"
                    name="testAccount"
                    value={account.id}
                    checked={selectedTestAccount === account.id}
                    onChange={(e) => setSelectedTestAccount(e.target.value)}
                    style={{
                      marginRight: 12,
                      width: 18,
                      height: 18,
                      cursor: "pointer",
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 16, fontWeight: 600, color: "var(--su-text)" }}>
                        {account.label}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          background:
                            account.id === "admin"
                              ? "#fee2e2"
                              : account.id === "member"
                              ? "#dbeafe"
                              : "#f3f4f6",
                          color:
                            account.id === "admin"
                              ? "#991b1b"
                              : account.id === "member"
                              ? "#1e40af"
                              : "#374151",
                          borderRadius: 4,
                        }}
                      >
                        {account.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                      {account.description}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTestLogin(selectedTestAccount)}
            disabled={isLoading}
            className="btn btn-primary"
            style={{
              width: "100%",
              padding: "14px 24px",
              fontSize: 16,
              opacity: isLoading ? 0.7 : 1,
            }}
          >
            {isLoading ? "로그인 중..." : `${TEST_ACCOUNTS.find((a) => a.id === selectedTestAccount)?.label}(으)로 로그인`}
          </button>
        </div>

        {/* 푸터 */}
        <div
          style={{
            padding: "20px 24px",
            borderTop: "1px solid var(--su-border-light)",
            background: "var(--su-bg-light)",
            borderRadius: "0 0 var(--su-radius-lg) var(--su-radius-lg)",
            textAlign: "center",
          }}
        >
          <p style={{ fontSize: 13, color: "var(--su-text-muted)", marginBottom: 8 }}>
            ※ 와이어프레임 데모용 역할 선택
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 24, fontSize: 12, color: "var(--su-text-muted)" }}>
            <span>로그인 문제</span>
            <span>전산팀 문의</span>
            <span>계정 문의</span>
            <span>02-000-0000</span>
          </div>
          <Link
            href="/"
            style={{
              display: "inline-block",
              marginTop: 12,
              fontSize: 14,
              color: "var(--su-primary)",
              textDecoration: "none",
              fontWeight: 500,
            }}
          >
            ← 메인으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}




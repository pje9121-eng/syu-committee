"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    // 메인 페이지 접속 시 로그인 페이지로 리다이렉트
    router.push("/auth/login");
  }, [router]);

  return (
    <div style={{ 
      minHeight: "100vh", 
      display: "flex", 
      alignItems: "center", 
      justifyContent: "center",
      background: "var(--su-bg)"
    }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ 
          fontSize: 18, 
          color: "var(--su-text-muted)",
          marginBottom: 12
        }}>
          페이지 이동 중...
        </div>
        <div style={{
          width: 40,
          height: 40,
          border: "3px solid var(--su-border)",
          borderTop: "3px solid var(--su-primary)",
          borderRadius: "50%",
          margin: "0 auto",
          animation: "spin 1s linear infinite"
        }} />
      </div>
      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

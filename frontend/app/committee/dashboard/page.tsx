"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CommitteeDashboardPage() {
  const router = useRouter();

  useEffect(() => {
    // /committee/dashboard 접속 시 통합 대시보드로 리다이렉트
    router.replace("/dashboard");
  }, [router]);

  return (
    <div style={{ padding: 40, textAlign: "center" }}>
      <p style={{ color: "#64748b" }}>대시보드로 이동 중...</p>
    </div>
  );
}

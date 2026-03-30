"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminMeetingsPage() {
  const router = useRouter();

  useEffect(() => {
    // 회의 관리는 /meetings 로 통합
    router.replace("/meetings");
  }, [router]);

  return (
    <div style={{ padding: 40, textAlign: "center" }}>
      <p style={{ color: "#64748b" }}>회의 관리 페이지로 이동 중...</p>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DepartmentsPage() {
  const router = useRouter();

  useEffect(() => {
    // 부서 관리는 사람·권한 관리로 통합
    router.replace("/admin/users");
  }, [router]);

  return (
    <div style={{ padding: 40, textAlign: "center" }}>
      <p style={{ color: "#64748b" }}>사람·권한 관리 페이지로 이동 중...</p>
    </div>
  );
}

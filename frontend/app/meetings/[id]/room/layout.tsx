"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function MeetingRoomLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
    const userStr = localStorage.getItem("user");

    if (!token || !userStr) {
      router.push("/auth/login");
      return;
    }

    try {
      const user = JSON.parse(userStr);
      if (user.role === "ADMIN" || user.role === "COMMITTEE_MEMBER") {
        setAuthorized(true);
      } else {
        alert("회의방은 관리자 또는 위원만 접근할 수 있습니다.");
        router.push("/dashboard");
      }
    } catch {
      router.push("/auth/login");
    }
  }, [router]);

  if (!authorized) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "50vh" }}>
        <p style={{ color: "#64748b" }}>접근 권한을 확인하는 중...</p>
      </div>
    );
  }

  return <>{children}</>;
}

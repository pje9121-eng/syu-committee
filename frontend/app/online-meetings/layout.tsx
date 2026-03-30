"use client";

import AppLayout from "@/components/layout/app-layout";

export default function OnlineMeetingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppLayout requireAuth={true} allowedRoles={["ADMIN", "COMMITTEE_MEMBER"]}>
      {children}
    </AppLayout>
  );
}

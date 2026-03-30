"use client";

import AppLayout from "@/components/layout/app-layout";

export default function CommitteeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppLayout requireAuth={true} allowedRoles={["COMMITTEE_MEMBER", "ADMIN"]}>
      {children}
    </AppLayout>
  );
}

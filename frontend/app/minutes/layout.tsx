"use client";

import AppLayout from "@/components/layout/app-layout";

export default function MinutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppLayout requireAuth={true}>
      {children}
    </AppLayout>
  );
}

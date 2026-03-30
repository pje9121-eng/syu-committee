import type { Issue } from "./minutes";

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return "날짜 정보 없음";
  }
  return `${date.toLocaleDateString("ko-KR")} ${date.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function formatOptionalDate(value?: string | null): string {
  if (!value) {
    return "기록 없음";
  }
  return formatDateTime(value);
}

export function issueBadgeVariant(status: Issue["status"]) {
  switch (status) {
    case "verified":
      return "success" as const;
    case "rejected":
      return "warning" as const;
    default:
      return "muted" as const;
  }
}





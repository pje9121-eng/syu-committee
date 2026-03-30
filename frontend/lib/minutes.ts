import { apiFetch } from "./api";

export interface AgendaItem {
  id: number;
  title: string;
  handlingDepartments?: { id: number; name: string; code?: string | null }[];
  pageFrom?: number | null;
  pageTo?: number | null;
  submittingDepartment?: {
    id: number;
    name: string;
  } | null;
}

export interface TypoCheck {
  id: number;
  provider: "languagetool" | "openai";
  status: "queued" | "done" | "error";
  resultJson?: Record<string, unknown> | null;
  createdAt: string;
}

export interface TypoSummary {
  total: number;
  completed: number;
  queued: number;
  failed: number;
  lastCheckedAt: string | null;
}

export interface Review {
  id: number;
  decision: "approve" | "changes_requested";
  comment?: string | null;
  reviewerDepartment?: {
    id: number;
    name: string;
  } | null;
  createdAt: string;
}

export interface ReviewSummary {
  total: number;
  approved: number;
  changesRequested: number;
  lastDecisionAt: string | null;
}

export interface Issue {
  id: number;
  description: string;
  status: "submitted" | "verified" | "rejected";
  reporterDepartment?: {
    id: number;
    name: string;
  } | null;
  targetDepartment?: {
    id: number;
    name: string;
  } | null;
  manager?: {
    id: number;
    name: string;
    email: string;
  } | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface IssueSummary {
  total: number;
  submitted: number;
  verified: number;
  rejected: number;
  open: number;
  lastUpdatedAt: string | null;
}

export interface Minute {
  id: number;
  title: string;
  meetingDate: string;
  pdfPath: string;
  status: string;
  committee?: {
    id: number;
    name: string;
  } | null;
  uploadedBy?: {
    id: number;
    name: string;
    email: string;
  } | null;
  agendaItems: AgendaItem[];
  typoChecks: TypoCheck[];
  typoSummary: TypoSummary;
  reviews: Review[];
  reviewSummary: ReviewSummary;
  issues: Issue[];
  issueSummary: IssueSummary;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedMinutes {
  data: Minute[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface MinutesQuery {
  status?: string;
  committeeId?: number;
  keyword?: string;
  page?: number;
  limit?: number;
}

export async function fetchMinutes(
  query?: MinutesQuery,
): Promise<PaginatedMinutes> {
  const params = new URLSearchParams();
  if (query?.status) params.set("status", query.status);
  if (query?.committeeId) params.set("committeeId", String(query.committeeId));
  if (query?.keyword) params.set("keyword", query.keyword);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));

  const path = params.toString()
    ? `minutes?${params.toString()}`
    : "minutes";
  return apiFetch<PaginatedMinutes>(path);
}

export async function fetchMinuteById(id: number): Promise<Minute> {
  return apiFetch<Minute>(`minutes/${id}`);
}


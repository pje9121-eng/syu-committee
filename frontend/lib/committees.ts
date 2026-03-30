import { apiFetch } from "./api";

export interface Committee {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface PaginatedCommittees {
  data: Committee[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function fetchCommittees(): Promise<PaginatedCommittees> {
  return apiFetch<PaginatedCommittees>("committees?isActive=true&limit=100");
}




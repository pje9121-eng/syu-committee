// 서버 사이드와 클라이언트 사이드에서 다른 URL 사용
const getBaseUrl = () => {
  // 서버 사이드 (SSR)
  if (typeof window === "undefined") {
    return process.env.INTERNAL_API_URL || "http://localhost:3022/api";
  }
  // 클라이언트 사이드
  return process.env.NEXT_PUBLIC_API_BASE_URL || "/api";
};

export const API_BASE_URL = getBaseUrl();

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  revalidate?: number
): Promise<T> {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;

  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: revalidate === undefined ? "no-store" : "default",
    next:
      revalidate === undefined
        ? undefined
        : {
            revalidate,
          },
  });

  if (!response.ok) {
    throw new Error(`API 요청 실패: ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as T;
}

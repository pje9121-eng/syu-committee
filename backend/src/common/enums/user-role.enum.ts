export enum UserRole {
  USER = 'USER',
  COMMITTEE_MEMBER = 'COMMITTEE_MEMBER',
  ADMIN = 'ADMIN',
}

/**
 * JWT·DB 등에서 온 role 문자열을 UserRole로 통일 (권한 가드·매핑 오류 방지)
 */
export function normalizeUserRole(role: unknown): UserRole | null {
  const raw = String(role ?? '')
    .trim()
    .toUpperCase()
    .replace(/-/g, '_');
  if (!raw) return null;
  const allowed = Object.values(UserRole) as string[];
  return allowed.includes(raw) ? (raw as UserRole) : null;
}




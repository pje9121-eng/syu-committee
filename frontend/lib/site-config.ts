import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Calendar,
  FileText,
  Search,
  BookOpen,
  Settings,
  Users,
  Building2,
  ClipboardList,
  UserCircle,
  FilePlus,
  Video,
} from "lucide-react";

export interface MenuItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const SITE_TITLE = "삼육대학교 행정위원회 포털";
export const SITE_DESCRIPTION =
  "삼육대학교 행정위원회 포털 - 회의 관리, 안건 심의, 회의록 관리를 한 곳에서.";
export const SITE_LOGO_MARK = "SYU";
export const SITE_LOGO_LINE1 = "삼육대학교";
export const SITE_LOGO_LINE2 = "행정위원회 포털";

const baseMenu: MenuItem[] = [
  { href: "/dashboard", label: "대시보드", icon: LayoutDashboard },
  { href: "/meetings", label: "회의 일정", icon: Calendar },
  { href: "/mypage", label: "마이페이지", icon: UserCircle },
  { href: "/guidelines", label: "가이드", icon: BookOpen },
  { href: "/search", label: "검색", icon: Search },
];

/** 안건작성자: 회의 일정은 대시보드 캘린더·목록으로 통합(사이드바 중복 제거). 전체 목록은 대시보드「전체 →」 */
const userMenu: MenuItem[] = [
  baseMenu[0],
  { href: "/agenda/new", label: "안건 작성", icon: FilePlus },
  ...baseMenu.slice(2),
];

const committeeMenu: MenuItem[] = [
  ...baseMenu.slice(0, 2),
  { href: "/online-meetings", label: "온라인 회의", icon: Video },
  { href: "/minutes", label: "회의록", icon: FileText },
  ...baseMenu.slice(2),
];

const adminMenu: MenuItem[] = [
  baseMenu[0],
  { href: "/meetings", label: "회의 관리", icon: Calendar },
  { href: "/online-meetings", label: "온라인 회의", icon: Video },
  { href: "/admin/agendas", label: "안건 검토", icon: ClipboardList },
  { href: "/admin/minutes", label: "회의록 관리", icon: FileText },
  { href: "/admin/agenda-templates", label: "안건 템플릿", icon: FileText },
  { href: "/admin/users", label: "사람·권한 관리", icon: Users },
  { href: "/admin/committees", label: "위원회 관리", icon: Building2 },
  { href: "/admin/settings", label: "설정", icon: Settings },
  { href: "/mypage", label: "마이페이지", icon: UserCircle },
  { href: "/guidelines", label: "가이드", icon: BookOpen },
  { href: "/search", label: "검색", icon: Search },
];

export const MENU_ITEMS_BY_ROLE: Record<string, MenuItem[]> = {
  USER: userMenu,
  COMMITTEE_MEMBER: committeeMenu,
  ADMIN: adminMenu,
};

function dedupeMenuByHref(items: MenuItem[]): MenuItem[] {
  const byHref = new Map<string, MenuItem>();
  for (const item of items) {
    if (!byHref.has(item.href)) byHref.set(item.href, item);
  }
  return Array.from(byHref.values());
}

export const getMenuItemsForRole = (role?: string): MenuItem[] => {
  const raw = role ? MENU_ITEMS_BY_ROLE[role] ?? baseMenu : baseMenu;
  return dedupeMenuByHref(raw);
};

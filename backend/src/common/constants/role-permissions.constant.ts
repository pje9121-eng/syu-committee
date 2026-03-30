import { Permission } from '../enums/permission.enum';
import { UserRole } from '../enums/user-role.enum';

/**
 * 역할별 권한 매핑
 */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.USER]: [
    Permission.MEETING_VIEW_ASSIGNED,
    Permission.AGENDA_CREATE,
    Permission.AGENDA_EDIT_OWN,
    Permission.AGENDA_DELETE_OWN,
    Permission.AGENDA_VIEW_OWN,
    Permission.AGENDA_SUBMIT,
    Permission.TEMPLATE_VIEW,
    Permission.GUIDELINE_VIEW,
  ],

  [UserRole.COMMITTEE_MEMBER]: [
    Permission.MEETING_VIEW_ASSIGNED,
    Permission.MEETING_SCHEDULE_RESPOND,
    /** 위원도 안건 직접 작성·제출·삭제(본인 건) 가능 */
    Permission.AGENDA_CREATE,
    Permission.AGENDA_EDIT_OWN,
    Permission.AGENDA_DELETE_OWN,
    Permission.AGENDA_SUBMIT,
    Permission.AGENDA_VIEW_OWN,
    Permission.AGENDA_VIEW_MEETING,
    Permission.AGENDA_REVIEW_DEPT,
    Permission.MINUTES_VIEW_MEETING,
    Permission.MINUTES_DOWNLOAD,
    Permission.SESSION_JOIN,
    Permission.VOTE_CAST,
    Permission.CHAT_USE,
    Permission.SIGN_ATTENDANCE,
    Permission.GUIDELINE_VIEW,
  ],

  [UserRole.ADMIN]: [
    // 회의
    Permission.MEETING_VIEW_ALL,
    Permission.MEETING_VIEW_ASSIGNED,
    Permission.MEETING_CREATE,
    Permission.MEETING_EDIT,
    Permission.MEETING_DELETE,
    Permission.MEETING_CLOSE,
    Permission.MEETING_SCHEDULE_RESPOND,

    // 안건
    Permission.AGENDA_CREATE,
    Permission.AGENDA_EDIT_OWN,
    Permission.AGENDA_EDIT_ALL,
    Permission.AGENDA_DELETE_OWN,
    Permission.AGENDA_DELETE_ALL,
    Permission.AGENDA_VIEW_OWN,
    Permission.AGENDA_VIEW_MEETING,
    Permission.AGENDA_SUBMIT,
    Permission.AGENDA_APPROVE,
    Permission.AGENDA_REJECT,
    Permission.AGENDA_REQUEST_CHANGES,
    Permission.AGENDA_REVIEW_DEPT,

    // 회의록
    Permission.MINUTES_GENERATE,
    Permission.MINUTES_VIEW_ALL,
    Permission.MINUTES_VIEW_MEETING,
    Permission.MINUTES_DOWNLOAD,
    Permission.MINUTES_EDIT,

    // 회의 진행
    Permission.SESSION_JOIN,
    Permission.VOTE_CAST,
    Permission.VOTE_MANAGE,
    Permission.CHAT_USE,
    Permission.CHAT_MODERATE,
    Permission.SIGN_ATTENDANCE,
    Permission.SESSION_CONTROL,

    // 설정/템플릿
    Permission.TEMPLATE_VIEW,
    Permission.TEMPLATE_CREATE,
    Permission.TEMPLATE_EDIT,
    Permission.TEMPLATE_DELETE,
    Permission.GUIDELINE_VIEW,
    Permission.GUIDELINE_MANAGE,
    Permission.USER_VIEW_ALL,
    Permission.USER_CREATE,
    Permission.USER_EDIT,
    Permission.USER_DELETE,
    Permission.DEPT_MANAGE,
    Permission.COMMITTEE_MANAGE,
  ],
};

/**
 * 특정 역할이 특정 권한을 가지는지 확인
 */
export function hasPermission(
  role: UserRole,
  permission: Permission,
): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

/**
 * 특정 역할이 여러 권한 중 하나라도 가지는지 확인
 */
export function hasAnyPermission(
  role: UserRole,
  permissions: Permission[],
): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

/**
 * 특정 역할이 모든 권한을 가지는지 확인
 */
export function hasAllPermissions(
  role: UserRole,
  permissions: Permission[],
): boolean {
  return permissions.every((p) => hasPermission(role, p));
}

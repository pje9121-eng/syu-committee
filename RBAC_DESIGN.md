# RBAC 설계: Role-Based Access Control

**프로젝트**: 행정위원회 안건관리 시스템  
**작성일**: 2026-01-23  
**버전**: 1.0

---

## 📊 산출물 B: RBAC 설계

### 1. 역할(Role) 정의

#### 1.1 USER (안건 작성자)
**설명**: 부서 소속 직원으로 안건을 작성하고 제출하는 역할

**주요 책임**:
- 회의 일정 확인
- 안건 작성 (표 편집, 파일 업로드)
- 임시저장 / 제출
- 본인 안건 상태 확인
- 관리자 피드백에 따른 수정

**제약**:
- 본인이 작성한 안건만 수정 가능
- 다른 사용자의 안건 열람 불가
- 회의 진행 참여 불가

#### 1.2 COMMITTEE_MEMBER (회의 참석 위원)
**설명**: 위원회 소속 위원으로 회의에 참석하여 안건을 검토하고 투표하는 역할

**주요 책임**:
- 회의 일정 확인 및 참석 응답
- 통합 회의록 (모든 안건) 사전 열람
- 회의 진행 참여
  - 안건별 찬반 투표
  - 회의 채팅 참여
  - 전자서명
- 본인 부서 안건 검토 의견 제출

**제약**:
- 안건 작성 불가
- 회의 일정 변경 불가
- 다른 위원회 회의 접근 불가

#### 1.3 ADMIN (관리자 / 간사)
**설명**: 시스템 전체 관리자이자 회의 운영 간사

**주요 책임**:
- 회의 생성 / 수정 / 삭제
- 회의 참석자 지정
- 안건 제출 마감 관리
- 제출된 안건 검토 (승인/반려/수정요청)
- 오탈자 검증 실행 및 확인
- 템플릿 관리
- 위원 관리 (계정 생성, 역할 부여)
- 회의 진행 모더레이션
  - 안건 순서 제어
  - 투표 시작/종료
  - 채팅 모더레이션
- 최종 회의록 PDF 생성 및 반출
- 통합 회의록 미리보기

**제약**:
- 없음 (전체 시스템 접근)

---

### 2. 권한(Permission) 정의

#### 2.1 회의(Meeting) 관련
| Permission ID | 설명 | USER | MEMBER | ADMIN |
|--------------|------|------|--------|-------|
| `MEETING_VIEW_ALL` | 모든 회의 조회 | ❌ | ❌ | ✅ |
| `MEETING_VIEW_ASSIGNED` | 자신이 참여한 회의 조회 | ✅ | ✅ | ✅ |
| `MEETING_CREATE` | 회의 생성 | ❌ | ❌ | ✅ |
| `MEETING_EDIT` | 회의 수정 (일시, 장소, 참석자) | ❌ | ❌ | ✅ |
| `MEETING_DELETE` | 회의 삭제 | ❌ | ❌ | ✅ |
| `MEETING_CLOSE` | 회의 마감 (안건 제출 종료) | ❌ | ❌ | ✅ |
| `MEETING_SCHEDULE_RESPOND` | 일정 참석 응답 | ❌ | ✅ | ✅ |

#### 2.2 안건(Agenda) 관련
| Permission ID | 설명 | USER | MEMBER | ADMIN |
|--------------|------|------|--------|-------|
| `AGENDA_CREATE` | 안건 생성 | ✅ | ❌ | ✅ |
| `AGENDA_EDIT_OWN` | 본인 안건 수정 | ✅ | ❌ | ✅ |
| `AGENDA_EDIT_ALL` | 모든 안건 수정 | ❌ | ❌ | ✅ |
| `AGENDA_DELETE_OWN` | 본인 안건 삭제 | ✅ (제출 전) | ❌ | ✅ |
| `AGENDA_DELETE_ALL` | 모든 안건 삭제 | ❌ | ❌ | ✅ |
| `AGENDA_VIEW_OWN` | 본인 안건 조회 | ✅ | ❌ | ✅ |
| `AGENDA_VIEW_MEETING` | 특정 회의 안건 전체 조회 | ❌ | ✅ (참석 회의만) | ✅ |
| `AGENDA_SUBMIT` | 안건 제출 | ✅ | ❌ | ✅ |
| `AGENDA_APPROVE` | 안건 승인 | ❌ | ❌ | ✅ |
| `AGENDA_REJECT` | 안건 반려 | ❌ | ❌ | ✅ |
| `AGENDA_REQUEST_CHANGES` | 안건 수정 요청 | ❌ | ❌ | ✅ |
| `AGENDA_REVIEW_DEPT` | 본인 부서 안건 의견 제출 | ❌ | ✅ | ✅ |

#### 2.3 회의록(Minutes) 관련
| Permission ID | 설명 | USER | MEMBER | ADMIN |
|--------------|------|------|--------|-------|
| `MINUTES_GENERATE` | 회의록 생성 (PDF) | ❌ | ❌ | ✅ |
| `MINUTES_VIEW_ALL` | 모든 회의록 조회 | ❌ | ❌ | ✅ |
| `MINUTES_VIEW_MEETING` | 참석한 회의의 회의록 조회 | ❌ | ✅ | ✅ |
| `MINUTES_DOWNLOAD` | 회의록 PDF 다운로드 | ❌ | ✅ | ✅ |
| `MINUTES_EDIT` | 회의록 수정 | ❌ | ❌ | ✅ |

#### 2.4 회의 진행(Session) 관련
| Permission ID | 설명 | USER | MEMBER | ADMIN |
|--------------|------|------|--------|-------|
| `SESSION_JOIN` | 회의실 입장 | ❌ | ✅ (참석자만) | ✅ |
| `VOTE_CAST` | 투표 참여 | ❌ | ✅ | ✅ |
| `VOTE_MANAGE` | 투표 시작/종료 | ❌ | ❌ | ✅ |
| `CHAT_USE` | 채팅 참여 | ❌ | ✅ | ✅ |
| `CHAT_MODERATE` | 채팅 관리 (삭제 등) | ❌ | ❌ | ✅ |
| `SIGN_ATTENDANCE` | 전자서명 (출석) | ❌ | ✅ | ✅ |
| `SESSION_CONTROL` | 회의 진행 제어 (안건 순서) | ❌ | ❌ | ✅ |

#### 2.5 템플릿/설정 관련
| Permission ID | 설명 | USER | MEMBER | ADMIN |
|--------------|------|------|--------|-------|
| `TEMPLATE_VIEW` | 템플릿 조회 | ✅ | ❌ | ✅ |
| `TEMPLATE_CREATE` | 템플릿 생성 | ❌ | ❌ | ✅ |
| `TEMPLATE_EDIT` | 템플릿 수정 | ❌ | ❌ | ✅ |
| `TEMPLATE_DELETE` | 템플릿 삭제 | ❌ | ❌ | ✅ |
| `GUIDELINE_VIEW` | 가이드 조회 | ✅ | ✅ | ✅ |
| `GUIDELINE_MANAGE` | 가이드 관리 | ❌ | ❌ | ✅ |
| `USER_VIEW_ALL` | 전체 사용자 조회 | ❌ | ❌ | ✅ |
| `USER_CREATE` | 사용자 생성 | ❌ | ❌ | ✅ |
| `USER_EDIT` | 사용자 수정 (권한 변경) | ❌ | ❌ | ✅ |
| `USER_DELETE` | 사용자 삭제 | ❌ | ❌ | ✅ |
| `DEPT_MANAGE` | 부서 관리 | ❌ | ❌ | ✅ |
| `COMMITTEE_MANAGE` | 위원회 관리 | ❌ | ❌ | ✅ |

---

### 3. Role ↔ Permission 매핑표 (종합)

#### 3.1 USER 권한 목록
```typescript
const USER_PERMISSIONS = [
  'MEETING_VIEW_ASSIGNED',
  'AGENDA_CREATE',
  'AGENDA_EDIT_OWN',
  'AGENDA_DELETE_OWN', // 제출 전만
  'AGENDA_VIEW_OWN',
  'AGENDA_SUBMIT',
  'TEMPLATE_VIEW',
  'GUIDELINE_VIEW',
];
```

#### 3.2 COMMITTEE_MEMBER 권한 목록
```typescript
const COMMITTEE_MEMBER_PERMISSIONS = [
  'MEETING_VIEW_ASSIGNED',
  'MEETING_SCHEDULE_RESPOND',
  'AGENDA_VIEW_MEETING', // 참석 회의만
  'AGENDA_REVIEW_DEPT', // 본인 부서 안건
  'MINUTES_VIEW_MEETING',
  'MINUTES_DOWNLOAD',
  'SESSION_JOIN',
  'VOTE_CAST',
  'CHAT_USE',
  'SIGN_ATTENDANCE',
  'GUIDELINE_VIEW',
];
```

#### 3.3 ADMIN 권한 목록
```typescript
const ADMIN_PERMISSIONS = [
  // 회의
  'MEETING_VIEW_ALL',
  'MEETING_VIEW_ASSIGNED',
  'MEETING_CREATE',
  'MEETING_EDIT',
  'MEETING_DELETE',
  'MEETING_CLOSE',
  'MEETING_SCHEDULE_RESPOND',
  
  // 안건
  'AGENDA_CREATE',
  'AGENDA_EDIT_OWN',
  'AGENDA_EDIT_ALL',
  'AGENDA_DELETE_OWN',
  'AGENDA_DELETE_ALL',
  'AGENDA_VIEW_OWN',
  'AGENDA_VIEW_MEETING',
  'AGENDA_SUBMIT',
  'AGENDA_APPROVE',
  'AGENDA_REJECT',
  'AGENDA_REQUEST_CHANGES',
  'AGENDA_REVIEW_DEPT',
  
  // 회의록
  'MINUTES_GENERATE',
  'MINUTES_VIEW_ALL',
  'MINUTES_VIEW_MEETING',
  'MINUTES_DOWNLOAD',
  'MINUTES_EDIT',
  
  // 회의 진행
  'SESSION_JOIN',
  'VOTE_CAST',
  'VOTE_MANAGE',
  'CHAT_USE',
  'CHAT_MODERATE',
  'SIGN_ATTENDANCE',
  'SESSION_CONTROL',
  
  // 설정/템플릿
  'TEMPLATE_VIEW',
  'TEMPLATE_CREATE',
  'TEMPLATE_EDIT',
  'TEMPLATE_DELETE',
  'GUIDELINE_VIEW',
  'GUIDELINE_MANAGE',
  'USER_VIEW_ALL',
  'USER_CREATE',
  'USER_EDIT',
  'USER_DELETE',
  'DEPT_MANAGE',
  'COMMITTEE_MANAGE',
];
```

---

### 4. 회의 스코프(Scope) 적용

#### 4.1 개념
- 사용자는 **특정 회의**에 대해서만 권한을 가짐
- 권한 체크 시 회의 ID + 사용자 역할 + Permission을 함께 확인

#### 4.2 예시
```typescript
// 회의 참석자 체크
function canAccessMeeting(user: User, meetingId: number): boolean {
  if (user.role === 'ADMIN') return true;
  
  // MeetingParticipant 테이블에서 확인
  const participant = MeetingParticipant.findOne({
    where: { userId: user.id, meetingId }
  });
  
  return !!participant;
}

// 안건 수정 권한 체크
function canEditAgenda(user: User, agenda: Agenda): boolean {
  if (user.role === 'ADMIN') return true;
  
  if (user.role === 'USER') {
    // 본인이 작성한 안건만 수정 가능
    return agenda.createdById === user.id && 
           agenda.status !== 'APPROVED';
  }
  
  return false;
}

// 회의록 조회 권한 체크
function canViewMinutes(user: User, meeting: Meeting): boolean {
  if (user.role === 'ADMIN') return true;
  
  if (user.role === 'COMMITTEE_MEMBER') {
    // 해당 회의 참석자인지 확인
    return canAccessMeeting(user, meeting.id);
  }
  
  return false;
}
```

---

### 5. Guard 구현 전략 (NestJS)

#### 5.1 PermissionsGuard
```typescript
// common/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.get<string[]>(
      'permissions',
      context.getHandler()
    );
    
    if (!requiredPermissions) return true;
    
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    
    const userPermissions = ROLE_PERMISSIONS[user.role];
    
    return requiredPermissions.every(p => userPermissions.includes(p));
  }
}

// 사용 예시
@Controller('agendas')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AgendasController {
  @Post()
  @Permissions('AGENDA_CREATE')
  create(@CurrentUser() user: User, @Body() dto: CreateAgendaDto) {
    // ...
  }
  
  @Put(':id')
  @Permissions('AGENDA_EDIT_OWN')
  async update(
    @CurrentUser() user: User,
    @Param('id') id: number,
    @Body() dto: UpdateAgendaDto
  ) {
    const agenda = await this.agendasService.findOne(id);
    
    // 추가 스코프 체크
    if (user.role !== 'ADMIN' && agenda.createdById !== user.id) {
      throw new ForbiddenException();
    }
    
    // ...
  }
}
```

#### 5.2 MeetingScopeGuard
```typescript
// common/guards/meeting-scope.guard.ts
@Injectable()
export class MeetingScopeGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const meetingId = request.params.meetingId || request.body.meetingId;
    
    if (!meetingId) return true; // 다른 가드에서 처리
    if (user.role === 'ADMIN') return true;
    
    // MeetingParticipant 테이블 확인
    const participant = await this.participantRepo.findOne({
      where: { userId: user.id, meetingId: Number(meetingId) }
    });
    
    return !!participant;
  }
}
```

---

### 6. Frontend 권한 체크

#### 6.1 권한 유틸리티
```typescript
// lib/permissions.ts
export type Permission = 'AGENDA_CREATE' | 'MEETING_CREATE' | ...;

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  USER: ['AGENDA_CREATE', 'AGENDA_EDIT_OWN', ...],
  COMMITTEE_MEMBER: ['SESSION_JOIN', 'VOTE_CAST', ...],
  ADMIN: ['*'], // 모든 권한
};

export function hasPermission(
  userRole: string, 
  permission: Permission
): boolean {
  const permissions = ROLE_PERMISSIONS[userRole] || [];
  return permissions.includes('*') || permissions.includes(permission);
}

export function hasAnyPermission(
  userRole: string,
  permissions: Permission[]
): boolean {
  return permissions.some(p => hasPermission(userRole, p));
}
```

#### 6.2 컴포넌트 사용 예시
```tsx
// components/with-permission.tsx
export function WithPermission({ 
  permission, 
  children 
}: { 
  permission: Permission; 
  children: React.ReactNode;
}) {
  const user = getUser();
  
  if (!user || !hasPermission(user.role, permission)) {
    return null;
  }
  
  return <>{children}</>;
}

// 사용
<WithPermission permission="AGENDA_CREATE">
  <Link href="/agenda/new">안건 작성</Link>
</WithPermission>
```

---

### 7. 마이그레이션 계획

#### 7.1 기존 Role 변경
```sql
-- UserRole enum 업데이트
ALTER TABLE users MODIFY COLUMN role ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN');

-- 기존 데이터 마이그레이션
UPDATE users SET role = 'ADMIN' WHERE role = 'admin';
UPDATE users SET role = 'USER' WHERE role = 'dept_manager';
UPDATE users SET role = 'USER' WHERE role = 'viewer';
```

#### 7.2 새 테이블 생성
```sql
-- MeetingParticipant 테이블
CREATE TABLE meeting_participants (
  id INT PRIMARY KEY AUTO_INCREMENT,
  meeting_id INT NOT NULL,
  user_id INT NOT NULL,
  role ENUM('CHAIR', 'MEMBER', 'OBSERVER') DEFAULT 'MEMBER',
  attendance_status ENUM('PENDING', 'ACCEPTED', 'DECLINED') DEFAULT 'PENDING',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_participant (meeting_id, user_id)
);
```

---

## 📋 권한 정책 요약

### 핵심 원칙
1. **최소 권한 원칙**: 각 역할은 업무 수행에 필요한 최소 권한만 부여
2. **회의 스코프**: 위원은 참석한 회의만 접근 가능
3. **소유권 체크**: USER는 본인이 작성한 안건만 수정 가능
4. **관리자 우선**: ADMIN은 모든 권한 보유

### 역할별 핵심 기능
- **USER**: 안건 작성/제출, 본인 안건 관리
- **COMMITTEE_MEMBER**: 회의 참석, 투표, 검토, 서명
- **ADMIN**: 회의 운영, 안건 검토, 시스템 관리

---

**설계 완료**: 2026-01-23  
**다음 단계**: IA 설계 (페이지/라우트 접근 정책표)

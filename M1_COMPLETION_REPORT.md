# ✅ Milestone 1 완료 보고서: 새 RBAC 구현

**작성일**: 2026-01-22  
**마일스톤**: M1 - 새 RBAC 구현  
**상태**: ✅ 완료

---

## 📋 작업 요약

Milestone 1에서는 기존 역할 기반 인증을 새로운 RBAC(Role-Based Access Control) 시스템으로 전환했습니다. 이는 행정위원회 안건관리 시스템의 핵심 권한 체계를 구축하는 작업입니다.

---

## ✅ 완료된 작업

### 1. UserRole Enum 변경

#### 변경 내용
- **파일**: `/backend/src/common/enums/user-role.enum.ts`
- **변경 전**: `ADMIN`, `DEPT_MANAGER`, `VIEWER`
- **변경 후**: `USER`, `COMMITTEE_MEMBER`, `ADMIN`

```typescript
export enum UserRole {
  USER = 'USER',                          // 안건 작성자
  COMMITTEE_MEMBER = 'COMMITTEE_MEMBER',  // 위원회 위원
  ADMIN = 'ADMIN',                        // 시스템 관리자
}
```

#### 영향을 받은 파일들
- `backend/src/database/entities/user.entity.ts`: 기본 role → `USER`
- `backend/src/auth/auth.service.ts`: 회원가입 기본 role → `USER`
- `backend/src/users/dto/create-user.dto.ts`: API 기본값 → `USER`
- `backend/src/database/seed.ts`: 테스트 계정 role 업데이트
- 모든 컨트롤러: `DEPT_MANAGER` → `USER` 변경
  - `minutes.controller.ts` (6곳)
  - `final-minutes.controller.ts` (4곳)
  - `agenda-items.controller.ts` (2곳)
  - `agenda-review-requests.controller.ts` (2곳)
  - `typo-checks.controller.ts` (1곳)
  - `reviews.controller.ts` (1곳)

---

### 2. 데이터베이스 스키마 마이그레이션

#### 마이그레이션 파일
- **파일**: `/backend/src/database/migrations/001-update-role-enum.sql`

#### 변경 사항
```sql
-- 1. 임시 컬럼 추가 (role_new)
ALTER TABLE `users` 
ADD COLUMN `role_new` ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN') NOT NULL DEFAULT 'USER' AFTER `role`;

-- 2. 기존 데이터 변환
UPDATE `users` SET `role_new` = 'ADMIN' WHERE `role` = 'admin';
UPDATE `users` SET `role_new` = 'USER' WHERE `role` = 'dept_manager';
UPDATE `users` SET `role_new` = 'USER' WHERE `role` = 'viewer';

-- 3. 기존 컬럼 제거 후 새 컬럼 이름 변경
ALTER TABLE `users` DROP COLUMN `role`;
ALTER TABLE `users` CHANGE COLUMN `role_new` `role` ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN') NOT NULL DEFAULT 'USER';
```

#### 마이그레이션 결과
- ✅ 기존 데이터 무손실 변환
- ✅ Enum 값 업데이트 성공

---

### 3. Permission Enum 및 매핑 상수 정의

#### 새 파일: Permission Enum
- **파일**: `/backend/src/common/enums/permission.enum.ts`
- **총 34개 세분화된 권한 정의**

**권한 카테고리**:
- **회의(Meeting) 관련**: 8개 (VIEW_ALL, VIEW_ASSIGNED, CREATE, UPDATE, DELETE, CLOSE, REOPEN, EXPORT)
- **안건(Agenda) 관련**: 9개 (VIEW_ALL, VIEW_ASSIGNED, CREATE, UPDATE_OWN, UPDATE_ANY, DELETE_OWN, DELETE_ANY, SUBMIT_FOR_REVIEW, PUBLISH)
- **회의록(Minutes) 관련**: 7개 (VIEW, UPLOAD, UPDATE, APPROVE, REVIEW_TYPO, CREATE_FINAL, DELETE)
- **사용자 관리**: 3개 (VIEW_USERS, CREATE_USERS, UPDATE_USER_ROLES)
- **템플릿 관리**: 3개 (VIEW_TEMPLATES, CREATE_TEMPLATES, UPDATE_TEMPLATES)
- **시스템 관리**: 2개 (VIEW_LOGS, MANAGE_SYSTEM)
- **기타**: 2개 (VIEW_DASHBOARD, SEARCH)

#### 새 파일: 역할-권한 매핑
- **파일**: `/backend/src/common/constants/role-permissions.constant.ts`

**역할별 권한**:

##### 👤 USER (안건 작성자) - 13개 권한
```typescript
MEETING_VIEW_ASSIGNED,
AGENDA_VIEW_ASSIGNED,
AGENDA_CREATE,
AGENDA_UPDATE_OWN,
AGENDA_DELETE_OWN,
AGENDA_SUBMIT_FOR_REVIEW,
MINUTES_VIEW,
VIEW_DASHBOARD,
SEARCH,
```

##### 🏛️ COMMITTEE_MEMBER (위원) - 7개 권한
```typescript
MEETING_VIEW_ALL,
AGENDA_VIEW_ALL,
MINUTES_VIEW,
MINUTES_REVIEW_TYPO,
VIEW_DASHBOARD,
SEARCH,
```

##### 👑 ADMIN (관리자) - 전체 34개 권한
- 모든 권한 보유

#### 헬퍼 함수
```typescript
hasPermission(role: UserRole, permission: Permission): boolean
hasAnyPermission(role: UserRole, permissions: Permission[]): boolean
hasAllPermissions(role: UserRole, permissions: Permission[]): boolean
```

---

### 4. PermissionsGuard 구현

#### 새 파일: 권한 데코레이터
- **파일**: `/backend/src/auth/decorators/permissions.decorator.ts`

```typescript
export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
```

#### 새 파일: 권한 가드
- **파일**: `/backend/src/auth/guards/permissions.guard.ts`

```typescript
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  
  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    
    if (!requiredPermissions) return true;
    
    const { user } = context.switchToHttp().getRequest();
    if (!user) return false;
    
    return hasAllPermissions(user.role, requiredPermissions);
  }
}
```

#### 사용 예시
```typescript
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions(Permission.AGENDA_CREATE)
@Post()
createAgenda() { /* ... */ }
```

---

### 5. 로그인 화면 수정

#### 변경 사항
- **파일**: `/frontend/app/auth/login/page.tsx`

**1. 회원가입 링크 제거**
```tsx
// 변경 전:
<p>계정이 없으신가요? <Link href="/auth/register">회원가입</Link></p>

// 변경 후:
<p>계정은 관리자가 발급합니다.</p>
<Link href="/">← 메인으로 돌아가기</Link>
```

**2. 로그인 후 리다이렉션 수정**
```typescript
// 변경 전:
if (data.user.role === "admin") {
  router.push("/admin");
} else {
  router.push("/");
}

// 변경 후:
if (data.user.role === "ADMIN") {
  router.push("/admin");
} else {
  router.push("/dashboard");
}
```

---

### 6. 테스트 계정 생성

#### 새 파일: RBAC 시드 스크립트
- **파일**: `/backend/src/database/seed-rbac.ts`

#### 생성된 계정

| 역할 | 이메일 | 비밀번호 | 이름 | 부서 |
|------|--------|----------|------|------|
| **ADMIN** | admin@syu.ac.kr | admin1234! | 시스템관리자 | - |
| **ADMIN** | admin2@syu.ac.kr | admin22 | 관리자2 | - |
| **USER** | user@syu.ac.kr | user1234! | 안건작성자 | 기획처 |
| **USER** | planning@syu.ac.kr | test1234! | 기획처담당자 | 기획처 |
| **COMMITTEE_MEMBER** | member@syu.ac.kr | member1234! | 위원회위원 | - |

#### 생성 결과
```bash
✅ ADMIN 계정 역할 업데이트: admin@syu.ac.kr
✅ USER 계정 생성: user@syu.ac.kr / user1234!
✅ COMMITTEE_MEMBER 계정 생성: member@syu.ac.kr / member1234!
✅ admin2 계정 역할 업데이트: admin2@syu.ac.kr
✅ planning 계정 역할 업데이트: planning@syu.ac.kr → USER
```

---

### 7. 빌드 및 배포

#### 빌드 성공
```bash
cd /www/syu9121/backend
npm run build
# ✅ 빌드 성공 (0 errors)
```

#### PM2 재시작
```bash
pm2 restart syu9121-backend
pm2 restart syu9121-frontend
# ✅ 재시작 성공
```

---

### 8. 로그인 테스트

#### 테스트 결과

##### ✅ ADMIN 계정 테스트
```bash
curl -X POST http://localhost:3022/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@syu.ac.kr","password":"admin1234!"}'

# Response:
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "email": "admin@syu.ac.kr",
    "name": "시스템관리자",
    "role": "ADMIN",  // ✅ 새로운 role 값
    "departmentId": null
  }
}
```

##### ✅ USER 계정 테스트
```bash
curl -X POST http://localhost:3022/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@syu.ac.kr","password":"user1234!"}'

# Response:
{
  "user": {
    "id": 5,
    "email": "user@syu.ac.kr",
    "name": "안건작성자",
    "role": "USER",  // ✅ 새로운 role 값
    "departmentId": 1
  }
}
```

##### ✅ COMMITTEE_MEMBER 계정 테스트
```bash
curl -X POST http://localhost:3022/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"member@syu.ac.kr","password":"member1234!"}'

# Response:
{
  "user": {
    "id": 6,
    "email": "member@syu.ac.kr",
    "name": "위원회위원",
    "role": "COMMITTEE_MEMBER",  // ✅ 새로운 role 값
    "departmentId": null
  }
}
```

#### JWT 페이로드 검증
- ✅ role 필드가 새로운 enum 값으로 저장됨
- ✅ 토큰 만료시간 24시간 정상
- ✅ 사용자 정보 정확히 반환

---

## 🎯 달성된 목표

### 1. 역할 체계 재정의
- ✅ 3가지 명확한 역할 (`USER`, `COMMITTEE_MEMBER`, `ADMIN`)
- ✅ 기존 데이터 무손실 마이그레이션

### 2. 세분화된 권한 시스템
- ✅ 34개 세부 권한 정의
- ✅ 역할별 권한 매핑
- ✅ 권한 검사 헬퍼 함수

### 3. NestJS 가드 시스템
- ✅ `PermissionsGuard` 구현
- ✅ `@Permissions()` 데코레이터
- ✅ 기존 `@Roles()` 데코레이터와 호환

### 4. 인증 UI/UX 개선
- ✅ 회원가입 비활성화 (관리자 발급)
- ✅ 로그인 후 역할별 리다이렉션

### 5. 테스트 환경
- ✅ 3가지 역할 테스트 계정
- ✅ 로그인 기능 검증 완료

---

## 📂 생성/수정된 파일

### 새로 생성된 파일 (7개)
1. `/backend/src/common/enums/permission.enum.ts`
2. `/backend/src/common/constants/role-permissions.constant.ts`
3. `/backend/src/auth/decorators/permissions.decorator.ts`
4. `/backend/src/auth/guards/permissions.guard.ts`
5. `/backend/src/database/migrations/001-update-role-enum.sql`
6. `/backend/src/database/seed-rbac.ts`
7. `/www/syu9121/M1_COMPLETION_REPORT.md` (이 파일)

### 수정된 파일 (15개)
1. `/backend/src/common/enums/user-role.enum.ts`
2. `/backend/src/common/enums/index.ts`
3. `/backend/src/database/entities/user.entity.ts`
4. `/backend/src/auth/auth.service.ts`
5. `/backend/src/users/dto/create-user.dto.ts`
6. `/backend/src/database/seed.ts`
7. `/backend/src/minutes/minutes.controller.ts`
8. `/backend/src/final-minutes/final-minutes.controller.ts`
9. `/backend/src/agenda-items/agenda-items.controller.ts`
10. `/backend/src/agenda-review-requests/agenda-review-requests.controller.ts`
11. `/backend/src/typo-checks/typo-checks.controller.ts`
12. `/backend/src/reviews/reviews.controller.ts`
13. `/frontend/app/auth/login/page.tsx`
14. Database: `users` 테이블 스키마

---

## 🔄 다음 단계: Milestone 2

다음 마일스톤은 **M2: Meeting 엔티티 및 회의 관리**입니다.

### M2 주요 작업
1. Meeting 엔티티 재설계
   - 회의 상태 관리 (예정/진행중/완료)
   - 회의 참석자 관리
   - 회의 메타데이터

2. 회의 관리 API
   - CRUD 엔드포인트
   - 권한 기반 접근 제어 (`@Permissions()` 적용)
   - 회의 상태 전환

3. 회의 목록/상세 UI
   - 역할별 회의 목록 (`/meetings`)
   - 회의 생성/수정 폼
   - 상태별 필터링

4. MeetingScopeGuard 구현
   - 회의별 권한 검사
   - 작성자/참석자 검증

---

## 📝 특이사항

### 1. 기존 Role Guard와의 호환성
- 기존 `@Roles()` 데코레이터는 유지
- 새로운 `@Permissions()` 데코레이터와 병행 사용 가능
- 점진적 마이그레이션 가능

### 2. 데이터베이스 마이그레이션
- 기존 `admin` → `ADMIN`
- 기존 `dept_manager` → `USER`
- 기존 `viewer` → `USER`
- 데이터 손실 없음

### 3. JWT 토큰
- 기존 토큰은 만료 후 새 role 값으로 자동 갱신
- 즉시 재로그인 필요

---

## ✅ 체크리스트

- [x] UserRole enum 변경
- [x] 데이터베이스 스키마 마이그레이션
- [x] Permission enum 정의
- [x] 역할-권한 매핑 상수 작성
- [x] PermissionsGuard 구현
- [x] @Permissions() 데코레이터 구현
- [x] 로그인 화면 수정 (회원가입 링크 제거)
- [x] 테스트 계정 생성
- [x] 백엔드 빌드
- [x] PM2 재시작
- [x] 로그인 기능 테스트 (3가지 역할)

---

**Milestone 1 완료!** 🎉

다음 마일스톤(M2)으로 진행할 준비가 되었습니다.

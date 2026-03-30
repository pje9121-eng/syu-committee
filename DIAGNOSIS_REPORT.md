# 현 상태 진단 리포트
**작성일**: 2026-01-23  
**대상 프로젝트**: 삼육대학교 행정위원회 포털 (syu9121.syu.my)

---

## 📊 산출물 A: 현 상태 진단

### 1. 기술 스택 및 구조

#### 아키텍처
- **구조**: Frontend/Backend 분리형 (Monorepo)
- **배포**: PM2 프로세스 관리
  - `syu9121-backend` (포트: 3022)
  - `syu9121-frontend` (포트: 4022)

#### Backend
- **프레임워크**: NestJS 11.0.1
- **언어**: TypeScript 5.7
- **ORM**: TypeORM 0.3.20
- **DB**: MySQL/MariaDB
  - 호스트: localhost
  - 데이터베이스: `syu9121_db`
  - 사용자: `syu9121`
- **인증**: JWT (Passport.js + bcrypt)
- **API 문서**: Swagger (`/docs`)
- **보안**:
  - IP 화이트리스트 가드
  - Rate Limiting (60초 100회)
- **PDF**: Puppeteer (chromium) - 서버 사이드 PDF 생성

#### Frontend
- **프레임워크**: Next.js 16.0.10 (App Router + Turbopack)
- **언어**: TypeScript 5
- **UI**: Tailwind CSS 4 + Custom CSS Variables
- **컴포넌트**: Radix UI (select, slot, tabs)
- **PDF 뷰어**: pdfjs-dist + react-pdf
- **아이콘**: lucide-react
- **미들웨어**: IP 제한 (삼육대 네트워크 전용)

#### 디렉토리 구조
```
/www/syu9121/
├── backend/
│   ├── src/
│   │   ├── agenda-items/           # 안건 아이템 관리
│   │   ├── agenda-review-requests/ # 안건 검토 요청
│   │   ├── agenda-templates/       # 안건 템플릿
│   │   ├── auth/                   # 인증 (JWT)
│   │   ├── committees/             # 위원회
│   │   ├── departments/            # 부서
│   │   ├── final-minutes/          # 최종 회의록
│   │   ├── guidelines/             # 작성 가이드
│   │   ├── minutes/                # 회의록
│   │   ├── reviews/                # 검토
│   │   ├── typo-checks/            # 오탈자 검사
│   │   ├── users/                  # 사용자 관리
│   │   ├── health/                 # 헬스체크
│   │   ├── database/
│   │   │   └── entities/          # 21개 엔티티
│   │   ├── common/                # Guards, Filters, Enums
│   │   └── config/                # 환경설정
│   ├── uploads/                   # 파일 업로드 디렉토리
│   └── dist/                      # 빌드 결과물
│
├── frontend/
│   ├── app/
│   │   ├── admin/                 # 관리자 페이지
│   │   │   ├── agenda-templates/
│   │   │   ├── committees/
│   │   │   ├── departments/
│   │   │   ├── guidelines/
│   │   │   ├── issues/            # ⚠️ 제거 대상
│   │   │   ├── mailer/
│   │   │   ├── minutes/
│   │   │   ├── scores/            # ⚠️ 제거 대상
│   │   │   ├── settings/
│   │   │   └── users/
│   │   ├── auth/
│   │   │   ├── login/
│   │   │   └── register/          # ⚠️ 제거 대상
│   │   ├── guidelines/
│   │   ├── minutes/
│   │   │   ├── [id]/
│   │   │   ├── final/[id]/
│   │   │   ├── history/
│   │   │   ├── new/
│   │   │   └── viewer-demo/
│   │   └── search/
│   ├── components/
│   │   ├── agenda-editor/         # 안건 에디터 (표 편집 포함)
│   │   ├── minutes/
│   │   ├── layout/
│   │   └── ui/                    # 공통 UI 컴포넌트
│   └── lib/                       # API, Auth, Utils
│
├── ecosystem.config.js            # PM2 설정
└── 개발가이드.txt                  # 기존 요구사항 문서
```

---

### 2. 기존 기능 점검

#### 2.1 인증 / 권한 구조
**현재 상태**:
- **방식**: 이메일/패스워드 기반 JWT
- **역할(Role)**: `admin`, `dept_manager`, `viewer`
- **회원가입**: 공개 엔드포인트 존재 (`/api/auth/register`)
- **가드**: 
  - `JwtAuthGuard`: JWT 인증
  - `RolesGuard`: 역할 기반 접근 제어
  - `IpWhitelistGuard`: IP 제한 (전역)

**문제점**:
- ❌ 회의 단위 권한 스코프 없음
- ❌ Permission 기반 세밀한 제어 부재
- ❌ 회원가입이 공개되어 있음 (관리자 승인 필요)
- ❌ 회의 참석 위원(COMMITTEE_MEMBER) 역할 없음

#### 2.2 데이터베이스 엔티티 (21개)
**핵심 엔티티**:
1. `UserEntity` - 사용자
2. `DepartmentEntity` - 부서
3. `CommitteeEntity` - 위원회
4. `MinuteEntity` - 회의록
5. `AgendaItemEntity` - 안건 아이템
   - 타입: `FILE` (PDF 기반) vs `DIRECT` (직접 작성)
   - 상태: `DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED`
   - `contentJson`: 안건 본문 (blocks: paragraph/table)
6. `AgendaTemplateEntity` - 안건 템플릿
7. `AgendaReviewRequestEntity` - 안건 검토 요청
8. `MinuteReviewerEntity` - 회의록 열람 부서
9. `MinuteReviewEntity` - 회의록 검토
10. `FinalMinutesEntity` - 최종 회의록
11. `GuidelineEntity` - 작성 가이드
12. `LawArticleEntity` - 법 조항 CMS
13. `TypoCheckEntity` - 오탈자 검사
14. `EmailLogEntity` - 이메일 발송 로그
15. `PdfTextChunkEntity` - PDF 벡터 검색용
16. `SearchIndexEntity` - 전문 검색 인덱스

**⚠️ 제거 대상 엔티티** (회의/안건과 무관):
17. `IconEventEntity` - 가미피케이션 이벤트
18. `IconEventLogEntity` - 이벤트 로그
19. `ScoreEntity` - 부서별 점수
20. `IssueEntity` - 오류 신고

#### 2.3 회의/안건 관련 기능 (유지)
**회의록 (Minutes)**:
- ✅ PDF 업로드 / 뷰어
- ✅ 안건 아이템 매핑
- ✅ 상태 관리: `uploaded`, `reviewing`, `approved`
- ✅ 열람 부서 지정
- ✅ 오탈자 검증 (Stub)
- ✅ PDF 텍스트 추출 + 검색 인덱싱

**안건 아이템 (AgendaItems)**:
- ✅ 파일 기반 (PDF 페이지 범위)
- ✅ 직접 작성 (contentJson: 표 + 텍스트 블록)
- ✅ 안건 검토 요청 (AgendaReviewRequests)
- ✅ 표 에디터 컴포넌트 존재 (`table-editor.tsx`)

**안건 템플릿**:
- ✅ 템플릿 CRUD
- ✅ JSON 스키마 기반

**기타**:
- ✅ 부서/위원회 관리
- ✅ 가이드라인/법 조항 CMS
- ✅ 검색 (전문 검색 + 벡터 검색 준비)

#### 2.4 부가 기능 (제거 대상)
**가미피케이션 (Gamification)**:
- ❌ 점수 시스템 (ScoreEntity)
  - 빠른 승인: +3점
  - 오류 발견: +7점
  - 아이콘 이벤트: +1~3점
- ❌ 아이콘 이벤트 (IconEvents)
  - 일일 쿼터, 쿨다운, 포인트 설정
  - 클릭 로그 (IconEventLogs)
- ❌ 리더보드 UI (메인 페이지, 관리자 페이지)

**오류 신고 (Issues)**:
- ❌ 부서 간 오류 제보 시스템
- ❌ 상태: `submitted`, `verified`, `rejected`
- ❌ 관리자 검증 후 점수 부여 연동

**공개 회원가입**:
- ❌ `/auth/register` 페이지 및 API
- ❌ 기본 역할 `VIEWER` 자동 부여

---

### 3. 제거 대상 기능 목록

#### Backend 제거 대상
**엔티티 (4개)**:
1. `IconEventEntity` (`icon_events` 테이블)
2. `IconEventLogEntity` (`icon_event_logs` 테이블)
3. `ScoreEntity` (`scores` 테이블)
4. `IssueEntity` (`issues` 테이블)

**Enum**:
- `ScoreReason`
- `IssueStatus`

**모듈/서비스/컨트롤러**:
- (현재 명시적 모듈 없음 - 엔티티만 존재)

**Auth 수정**:
- `/api/auth/register` 엔드포인트 제거 또는 관리자 전용으로 변경

#### Frontend 제거 대상
**페이지**:
1. `/app/auth/register/page.tsx` - 공개 회원가입
2. `/app/admin/scores/page.tsx` - 점수 관리
3. `/app/admin/issues/page.tsx` - 오류 신고 관리

**컴포넌트 / 로직**:
- 메인 페이지 (`/app/page.tsx`)의 리더보드 섹션
- 관리자 대시보드 점수 통계

**기타**:
- 점수/이벤트 관련 타입 정의
- API 호출 로직

---

### 4. 현재 문제점

#### 4.1 아키텍처 / 구조
1. **권한 모델 부족**:
   - Permission 기반 세밀한 제어 없음
   - 회의 단위 스코프 (특정 회의 참석자만 접근) 불가
   - 역할이 3가지로 고정 (USER, COMMITTEE_MEMBER 역할 부재)

2. **레이아웃 불일치**:
   - 메인 페이지: 헤더 기반
   - 관리자 페이지: 사이드바 레이아웃
   - 일반 사용자 페이지: 레이아웃 혼재

3. **회의 진행 기능 부재**:
   - 실시간 투표 없음
   - 채팅 없음
   - 전자서명 없음
   - 출석 체크 없음

4. **안건 작성 UX**:
   - 표 에디터가 있지만 통합된 작성 페이지 부재
   - 회의 선택 → 안건 작성 플로우 불명확
   - 마이페이지 미구현

#### 4.2 데이터 모델
1. **회의(Meeting) 엔티티 부재**:
   - 현재 `MinuteEntity`가 회의록과 회의를 동시에 표현
   - 회의 생성 → 안건 작성 → 회의 진행 → 회의록 생성 플로우 불가
   - 회의 참석자 명단 관리 불가

2. **투표/채팅/서명 테이블 없음**:
   - `Vote`, `ChatMessage`, `AttendanceSignature` 테이블 필요

3. **회의 일정/참석 응답**:
   - `MeetingParticipant` 테이블 없음
   - 일정 조정 기능 없음

4. **알림**:
   - `Notification` 테이블 없음

#### 4.3 기능 범위
1. **가미피케이션 과잉**:
   - 회의/안건 관리보다 점수 시스템이 주요 피처처럼 노출
   - 실제 운영에 불필요한 복잡도

2. **오탈자 검증**:
   - TypoCheck 엔티티 있지만 실제 로직은 Stub

3. **PDF 생성**:
   - Puppeteer 사용하지만 실제 회의록 PDF 생성 로직 미확인

---

### 5. 실행 방법

#### 개발 환경
```bash
# Backend
cd backend
npm install
npm run build
npm run start:dev  # 또는 PM2

# Frontend
cd frontend
npm install
npm run dev
```

#### 프로덕션 (PM2)
```bash
# 빌드
cd backend && npm run build
cd ../frontend && npm run build

# PM2 시작/재시작
pm2 start ecosystem.config.js
# 또는
pm2 restart syu9121-backend
pm2 restart syu9121-frontend

# 로그 확인
pm2 logs syu9121-backend
pm2 logs syu9121-frontend
```

#### 환경 변수 (backend/.env)
```env
PORT=3022
CORS_ORIGINS=http://localhost:4022,http://syu9121.sda.ai.kr:4022
JWT_SECRET=...
JWT_EXPIRES_IN=1h
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_USERNAME=syu9121
DATABASE_PASSWORD=dgaXQLQP
DATABASE_NAME=syu9121_db
TYPEORM_SYNC=false
TYPEORM_LOGGING=false
```

#### 접속 URL
- Frontend: `http://syu9121.sda.ai.kr:4022` 또는 `http://162.120.184.40:4022`
- Backend API: `http://syu9121.sda.ai.kr:3022`
- Swagger Docs: `http://syu9121.sda.ai.kr:3022/docs`

#### 테스트 계정
```
관리자: admin@syu.ac.kr / admin1234!
부서 담당자: planning@syu.ac.kr / test1234!
새 관리자: admin2@syu.ac.kr / admin22
```

---

## 🎯 다음 단계

### ✅ 완료된 진단 항목
- [x] 디렉토리 구조 분석
- [x] 기술 스택 확인
- [x] 기존 기능 분석
- [x] 제거 대상 식별
- [x] 현재 문제점 도출

### ⏭️ 다음 작업 (설계 단계)
1. **RBAC 설계** (Role ↔ Permission 매핑표)
2. **IA 설계** (페이지/라우트 접근 정책표)
3. **데이터 모델 설계** (새 엔티티 + 마이그레이션)
4. **Milestone 0 시작** (불필요 기능 제거)

---

**진단 완료**: 2026-01-23  
**다음 단계**: RBAC 설계 및 IA 설계 진행

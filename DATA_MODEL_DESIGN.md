# 데이터 모델 설계: Database Schema & Entities

**프로젝트**: 행정위원회 안건관리 시스템  
**작성일**: 2026-01-23  
**버전**: 1.0

---

## 🗄️ 산출물 D: 데이터 모델 설계

### 1. 엔티티 관계도 (ERD) 개요

```
User ─────┬──── Meeting (1:N, createdBy)
          ├──── MeetingParticipant (1:N)
          ├──── Agenda (1:N, createdBy)
          ├──── Vote (1:N)
          ├──── ChatMessage (1:N)
          ├──── AttendanceSignature (1:N)
          ├──── Notification (1:N)
          └──── EventLog (1:N)

Department ──── User (1:N)
           ──── Agenda (1:N, submittingDepartment)

Committee ──── Meeting (1:N)

Meeting ────┬─── MeetingParticipant (1:N)
            ├─── Agenda (1:N)
            ├─── Minutes (1:1)
            ├─── Vote (1:N)
            ├─── ChatMessage (1:N)
            └─── AttendanceSignature (1:N)

Agenda ─────┬─── AgendaReviewRequest (1:N)
            ├─── AgendaFile (1:N)
            ├─── Vote (1:N)
            └─── SearchIndex (1:N)

Template ─── Agenda (1:N, template)

Minutes ────┬─── AgendaSnapshot (1:N)
            └─── PdfFile (1:1)
```

---

### 2. 핵심 엔티티 상세

#### 2.1 User (사용자)
**상태**: 기존 엔티티 수정

**필드**:
```typescript
@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 320, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 255, select: false })
  @Exclude()
  passwordHash: string;

  @Column({
    type: 'enum',
    enum: UserRole, // USER, COMMITTEE_MEMBER, ADMIN
    default: UserRole.USER,
  })
  role: UserRole;

  @ManyToOne(() => DepartmentEntity, optional)
  department?: DepartmentEntity;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  // Relations
  @OneToMany(() => MeetingEntity, (m) => m.createdBy)
  createdMeetings?: MeetingEntity[];

  @OneToMany(() => MeetingParticipantEntity, (p) => p.user)
  meetingParticipations?: MeetingParticipantEntity[];

  @OneToMany(() => AgendaEntity, (a) => a.createdBy)
  createdAgendas?: AgendaEntity[];

  @OneToMany(() => VoteEntity, (v) => v.user)
  votes?: VoteEntity[];

  @OneToMany(() => ChatMessageEntity, (c) => c.user)
  chatMessages?: ChatMessageEntity[];

  @OneToMany(() => AttendanceSignatureEntity, (s) => s.user)
  signatures?: AttendanceSignatureEntity[];

  @OneToMany(() => NotificationEntity, (n) => n.user)
  notifications?: NotificationEntity[];
}
```

**변경사항**:
- ❌ 제거: `authUserId` (외부 인증 연동 제거)
- ✅ 수정: `role` enum → `USER`, `COMMITTEE_MEMBER`, `ADMIN`
- ✅ 추가: `isActive` (계정 활성화 상태)

---

#### 2.2 Meeting (회의) ⭐ 신규
**설명**: 회의 정보 (회의록과 분리)

**필드**:
```typescript
export enum MeetingStatus {
  DRAFT = 'draft',           // 작성 중
  OPEN = 'open',            // 안건 제출 가능
  CLOSED = 'closed',        // 안건 제출 마감
  IN_PROGRESS = 'in_progress', // 진행 중
  COMPLETED = 'completed',  // 완료
  CANCELLED = 'cancelled',  // 취소
}

@Entity('meetings')
export class MeetingEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @ManyToOne(() => CommitteeEntity)
  committee: CommitteeEntity;

  @Column({ type: 'datetime', name: 'scheduled_at' })
  scheduledAt: Date;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location?: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'zoom_link' })
  zoomLink?: string;

  @Column({ type: 'datetime', name: 'agenda_deadline' })
  agendaDeadline: Date; // 안건 제출 마감

  @Column({
    type: 'enum',
    enum: MeetingStatus,
    default: MeetingStatus.DRAFT,
  })
  status: MeetingStatus;

  @ManyToOne(() => UserEntity)
  createdBy: UserEntity;

  @Column({ type: 'text', nullable: true })
  description?: string;

  // Relations
  @OneToMany(() => MeetingParticipantEntity, (p) => p.meeting, { cascade: true })
  participants?: MeetingParticipantEntity[];

  @OneToMany(() => AgendaEntity, (a) => a.meeting)
  agendas?: AgendaEntity[];

  @OneToOne(() => MinutesEntity, (m) => m.meeting)
  minutes?: MinutesEntity;

  @OneToMany(() => VoteEntity, (v) => v.meeting)
  votes?: VoteEntity[];

  @OneToMany(() => ChatMessageEntity, (c) => c.meeting)
  chatMessages?: ChatMessageEntity[];

  @OneToMany(() => AttendanceSignatureEntity, (s) => s.meeting)
  signatures?: AttendanceSignatureEntity[];
}
```

---

#### 2.3 MeetingParticipant (회의 참석자) ⭐ 신규
**설명**: 회의별 참석자 매핑 + 역할

**필드**:
```typescript
export enum ParticipantRole {
  CHAIR = 'chair',       // 의장
  MEMBER = 'member',     // 위원
  OBSERVER = 'observer', // 참관
}

export enum AttendanceStatus {
  PENDING = 'pending',   // 응답 대기
  ACCEPTED = 'accepted', // 참석
  DECLINED = 'declined', // 불참
}

@Entity('meeting_participants')
@Unique(['meeting', 'user'])
export class MeetingParticipantEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.participants, {
    onDelete: 'CASCADE',
  })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, (u) => u.meetingParticipations, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: ParticipantRole,
    default: ParticipantRole.MEMBER,
  })
  role: ParticipantRole;

  @Column({
    type: 'enum',
    enum: AttendanceStatus,
    default: AttendanceStatus.PENDING,
  })
  attendanceStatus: AttendanceStatus;

  @Column({ type: 'text', nullable: true })
  comment?: string; // 불참 사유 등
}
```

---

#### 2.4 Agenda (안건)
**상태**: 기존 엔티티 대폭 수정

**필드**:
```typescript
export enum AgendaStatus {
  DRAFT = 'draft',             // 임시저장
  SUBMITTED = 'submitted',     // 제출됨
  APPROVED = 'approved',       // 승인됨
  REJECTED = 'rejected',       // 반려됨
  CHANGES_REQUESTED = 'changes_requested', // 수정요청
}

export enum AgendaType {
  DIRECT = 'direct',  // 직접 작성 (contentJson)
  FILE = 'file',      // 파일 기반
}

@Entity('agendas')
export class AgendaEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.agendas, {
    onDelete: 'CASCADE',
  })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, (u) => u.createdAgendas, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  createdBy?: UserEntity;

  @ManyToOne(() => DepartmentEntity, optional)
  submittingDepartment?: DepartmentEntity;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({
    type: 'enum',
    enum: AgendaType,
    default: AgendaType.DIRECT,
  })
  type: AgendaType;

  @Column({
    type: 'enum',
    enum: AgendaStatus,
    default: AgendaStatus.DRAFT,
  })
  status: AgendaStatus;

  @Column({ type: 'json', name: 'content_json', nullable: true })
  contentJson?: AgendaContent; // 직접 작성 시 (표 + 텍스트 블록)

  @Column({ type: 'int', name: 'order_num', default: 0 })
  orderNum: number; // 안건 순서

  @ManyToOne(() => TemplateEntity, optional)
  template?: TemplateEntity;

  @Column({ type: 'text', name: 'admin_comment', nullable: true })
  adminComment?: string; // 관리자 코멘트 (반려/수정요청 사유)

  @Column({ type: 'datetime', name: 'submitted_at', nullable: true })
  submittedAt?: Date;

  @Column({ type: 'datetime', name: 'reviewed_at', nullable: true })
  reviewedAt?: Date;

  // Relations
  @OneToMany(() => AgendaFileEntity, (f) => f.agenda, { cascade: true })
  files?: AgendaFileEntity[];

  @OneToMany(() => AgendaReviewRequestEntity, (r) => r.agenda, { cascade: true })
  reviewRequests?: AgendaReviewRequestEntity[];

  @OneToMany(() => VoteEntity, (v) => v.agenda)
  votes?: VoteEntity[];

  @OneToMany(() => SearchIndexEntity, (s) => s.agenda)
  searchIndices?: SearchIndexEntity[];
}
```

**변경사항**:
- ❌ 제거: `minute` 관계 → `meeting` 관계로 변경
- ❌ 제거: `pageFrom`, `pageTo` (파일 기반은 AgendaFile로 분리)
- ❌ 제거: `pdfPath` (AgendaFile로 분리)
- ✅ 추가: `adminComment` (관리자 피드백)
- ✅ 추가: `submittedAt`, `reviewedAt` (타임스탬프)

---

#### 2.5 AgendaFile (안건 첨부파일) ⭐ 신규
**설명**: 안건 증빙파일 (다중 파일 지원)

**필드**:
```typescript
@Entity('agenda_files')
export class AgendaFileEntity extends BaseEntity {
  @ManyToOne(() => AgendaEntity, (a) => a.files, {
    onDelete: 'CASCADE',
  })
  agenda: AgendaEntity;

  @Column({ type: 'varchar', length: 255, name: 'file_name' })
  fileName: string; // 원본 파일명

  @Column({ type: 'varchar', length: 500, name: 'file_path' })
  filePath: string; // 저장 경로

  @Column({ type: 'varchar', length: 50, name: 'file_type' })
  fileType: string; // MIME type

  @Column({ type: 'int', name: 'file_size' })
  fileSize: number; // bytes

  @Column({ type: 'int', name: 'order_num', default: 0 })
  orderNum: number; // 파일 순서
}
```

---

#### 2.6 Template (안건 템플릿)
**상태**: 기존 엔티티 유지 (경미한 수정)

**필드**:
```typescript
@Entity('agenda_templates')
export class TemplateEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'json', name: 'content_json' })
  contentJson: AgendaContent; // 템플릿 구조

  @Column({ type: 'varchar', length: 500, name: 'thumbnail_path', nullable: true })
  thumbnailPath?: string; // 캡쳐본 경로

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @ManyToOne(() => UserEntity, optional)
  createdBy?: UserEntity;

  // Relations
  @OneToMany(() => AgendaEntity, (a) => a.template)
  agendas?: AgendaEntity[];
}
```

---

#### 2.7 Minutes (회의록)
**상태**: 기존 엔티티 수정

**필드**:
```typescript
export enum MinutesStatus {
  GENERATING = 'generating', // 생성 중
  DRAFT = 'draft',          // 초안
  FINAL = 'final',          // 최종본
  PUBLISHED = 'published',  // 배포됨
}

@Entity('minutes')
export class MinutesEntity extends BaseEntity {
  @OneToOne(() => MeetingEntity, (m) => m.minutes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  meeting: MeetingEntity;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({
    type: 'enum',
    enum: MinutesStatus,
    default: MinutesStatus.DRAFT,
  })
  status: MinutesStatus;

  @Column({ type: 'varchar', length: 500, name: 'pdf_path', nullable: true })
  pdfPath?: string; // 최종 PDF 경로

  @Column({ type: 'json', name: 'content_json', nullable: true })
  contentJson?: any; // 회의록 구조 (안건 스냅샷 + 투표 결과)

  @ManyToOne(() => UserEntity, optional)
  generatedBy?: UserEntity; // 생성자 (관리자)

  @Column({ type: 'datetime', name: 'generated_at', nullable: true })
  generatedAt?: Date;

  // Relations
  @OneToMany(() => AgendaSnapshotEntity, (s) => s.minutes, { cascade: true })
  agendaSnapshots?: AgendaSnapshotEntity[];
}
```

**변경사항**:
- ❌ 제거: `committee`, `meetingDate`, `uploadedBy` → `meeting` 관계로 통합
- ✅ 추가: `contentJson` (회의록 구조화 데이터)
- ✅ 추가: `generatedBy`, `generatedAt`

---

#### 2.8 AgendaSnapshot (안건 스냅샷) ⭐ 신규
**설명**: 회의록에 포함될 안건의 스냅샷 (회의 당시 상태 보존)

**필드**:
```typescript
@Entity('agenda_snapshots')
export class AgendaSnapshotEntity extends BaseEntity {
  @ManyToOne(() => MinutesEntity, (m) => m.agendaSnapshots, {
    onDelete: 'CASCADE',
  })
  minutes: MinutesEntity;

  @Column({ type: 'int', name: 'original_agenda_id' })
  originalAgendaId: number; // 원본 안건 ID

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'json', name: 'content_json' })
  contentJson: AgendaContent; // 안건 내용 스냅샷

  @Column({ type: 'int', name: 'order_num' })
  orderNum: number;

  @Column({ type: 'json', name: 'vote_result', nullable: true })
  voteResult?: {
    agree: number;
    disagree: number;
    abstain: number;
    result: 'approved' | 'rejected';
  };
}
```

---

#### 2.9 Vote (투표) ⭐ 신규
**설명**: 안건별 찬반 투표

**필드**:
```typescript
export enum VoteChoice {
  AGREE = 'agree',       // 찬성
  DISAGREE = 'disagree', // 반대
  ABSTAIN = 'abstain',   // 기권
}

@Entity('votes')
@Unique(['meeting', 'agenda', 'user'])
export class VoteEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.votes, {
    onDelete: 'CASCADE',
  })
  meeting: MeetingEntity;

  @ManyToOne(() => AgendaEntity, (a) => a.votes, {
    onDelete: 'CASCADE',
  })
  agenda: AgendaEntity;

  @ManyToOne(() => UserEntity, (u) => u.votes, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: VoteChoice,
  })
  choice: VoteChoice;

  @Column({ type: 'text', nullable: true })
  comment?: string; // 의견

  @Column({ type: 'datetime', name: 'voted_at' })
  votedAt: Date;
}
```

---

#### 2.10 ChatMessage (채팅 메시지) ⭐ 신규
**설명**: 회의 진행 중 채팅

**필드**:
```typescript
@Entity('chat_messages')
export class ChatMessageEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.chatMessages, {
    onDelete: 'CASCADE',
  })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, (u) => u.chatMessages, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'boolean', default: false, name: 'is_deleted' })
  isDeleted: boolean; // 관리자 삭제

  @Column({ type: 'datetime', name: 'sent_at' })
  sentAt: Date;
}
```

---

#### 2.11 AttendanceSignature (전자서명) ⭐ 신규
**설명**: 회의 종료 시 출석 서명

**필드**:
```typescript
@Entity('attendance_signatures')
@Unique(['meeting', 'user'])
export class AttendanceSignatureEntity extends BaseEntity {
  @ManyToOne(() => MeetingEntity, (m) => m.signatures, {
    onDelete: 'CASCADE',
  })
  meeting: MeetingEntity;

  @ManyToOne(() => UserEntity, (u) => u.signatures, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({ type: 'varchar', length: 500, name: 'signature_data' })
  signatureData: string; // Base64 이미지 또는 텍스트 서명

  @Column({ type: 'datetime', name: 'signed_at' })
  signedAt: Date;

  @Column({ type: 'varchar', length: 100, name: 'ip_address', nullable: true })
  ipAddress?: string;
}
```

---

#### 2.12 Notification (알림) ⭐ 신규
**설명**: 사용자 알림

**필드**:
```typescript
export enum NotificationType {
  MEETING_CREATED = 'meeting_created',       // 회의 생성됨
  MEETING_REMINDER = 'meeting_reminder',     // 회의 임박
  AGENDA_DEADLINE = 'agenda_deadline',       // 안건 마감 임박
  AGENDA_APPROVED = 'agenda_approved',       // 안건 승인됨
  AGENDA_REJECTED = 'agenda_rejected',       // 안건 반려됨
  AGENDA_CHANGES_REQUESTED = 'agenda_changes_requested', // 수정요청
  MEETING_STARTED = 'meeting_started',       // 회의 시작됨
  MINUTES_PUBLISHED = 'minutes_published',   // 회의록 배포
}

@Entity('notifications')
export class NotificationEntity extends BaseEntity {
  @ManyToOne(() => UserEntity, (u) => u.notifications, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @Column({
    type: 'enum',
    enum: NotificationType,
  })
  type: NotificationType;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'json', nullable: true })
  metadata?: any; // 링크 정보 등

  @Column({ type: 'boolean', default: false, name: 'is_read' })
  isRead: boolean;

  @Column({ type: 'datetime', name: 'created_at' })
  createdAt: Date;
}
```

---

#### 2.13 EventLog (이벤트 로그) ⭐ 신규
**설명**: 감사 로그 (투표/채팅/서명 등)

**필드**:
```typescript
export enum EventType {
  MEETING_CREATED = 'meeting_created',
  MEETING_STARTED = 'meeting_started',
  MEETING_ENDED = 'meeting_ended',
  AGENDA_SUBMITTED = 'agenda_submitted',
  AGENDA_APPROVED = 'agenda_approved',
  AGENDA_REJECTED = 'agenda_rejected',
  VOTE_CAST = 'vote_cast',
  CHAT_SENT = 'chat_sent',
  SIGNATURE_ADDED = 'signature_added',
  MINUTES_GENERATED = 'minutes_generated',
}

@Entity('event_logs')
export class EventLogEntity extends BaseEntity {
  @ManyToOne(() => UserEntity, optional)
  user?: UserEntity;

  @Column({
    type: 'enum',
    enum: EventType,
  })
  eventType: EventType;

  @Column({ type: 'varchar', length: 100, name: 'entity_type', nullable: true })
  entityType?: string; // Meeting, Agenda, Vote 등

  @Column({ type: 'int', name: 'entity_id', nullable: true })
  entityId?: number;

  @Column({ type: 'json', nullable: true })
  metadata?: any; // 추가 정보

  @Column({ type: 'varchar', length: 100, name: 'ip_address', nullable: true })
  ipAddress?: string;

  @Column({ type: 'datetime', name: 'created_at' })
  createdAt: Date;
}
```

---

### 3. 기존 엔티티 유지/삭제

#### 3.1 유지 (수정)
- ✅ `UserEntity` (role enum 변경)
- ✅ `DepartmentEntity` (그대로)
- ✅ `CommitteeEntity` (그대로)
- ✅ `AgendaEntity` (대폭 수정)
- ✅ `TemplateEntity` (경미 수정)
- ✅ `MinutesEntity` (수정)
- ✅ `AgendaReviewRequestEntity` (유지)
- ✅ `GuidelineEntity` (그대로)
- ✅ `LawArticleEntity` (그대로)
- ✅ `EmailLogEntity` (그대로)
- ✅ `PdfTextChunkEntity` (그대로)
- ✅ `SearchIndexEntity` (그대로)

#### 3.2 삭제
- ❌ `IconEventEntity`
- ❌ `IconEventLogEntity`
- ❌ `ScoreEntity`
- ❌ `IssueEntity`
- ❌ `TypoCheckEntity` (1차 MVP에서 미사용)
- ❌ `MinuteReviewEntity` (AgendaReviewRequest로 대체)
- ❌ `MinuteReviewerEntity` (MeetingParticipant로 대체)
- ❌ `FinalMinutesEntity` (Minutes로 통합)

---

### 4. 마이그레이션 계획

#### 4.1 1단계: 제거 대상 삭제
```sql
-- 1. 외래키 제약 제거
ALTER TABLE icon_event_logs DROP FOREIGN KEY FK_icon_event;
ALTER TABLE icon_event_logs DROP FOREIGN KEY FK_user;

-- 2. 테이블 삭제
DROP TABLE IF EXISTS icon_event_logs;
DROP TABLE IF EXISTS icon_events;
DROP TABLE IF EXISTS scores;
DROP TABLE IF EXISTS issues;
DROP TABLE IF EXISTS typo_checks;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS minute_reviewers;
DROP TABLE IF EXISTS final_minutes;

-- 3. Enum 정리 (필요시 수동)
```

#### 4.2 2단계: 새 테이블 생성
```sql
-- 1. Meeting 테이블
CREATE TABLE meetings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  committee_id INT NOT NULL,
  scheduled_at DATETIME NOT NULL,
  location VARCHAR(200),
  zoom_link VARCHAR(500),
  agenda_deadline DATETIME NOT NULL,
  status ENUM('draft', 'open', 'closed', 'in_progress', 'completed', 'cancelled') DEFAULT 'draft',
  created_by_id INT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (committee_id) REFERENCES committees(id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_status (status),
  INDEX idx_scheduled_at (scheduled_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. MeetingParticipant 테이블
CREATE TABLE meeting_participants (
  id INT PRIMARY KEY AUTO_INCREMENT,
  meeting_id INT NOT NULL,
  user_id INT NOT NULL,
  role ENUM('chair', 'member', 'observer') DEFAULT 'member',
  attendance_status ENUM('pending', 'accepted', 'declined') DEFAULT 'pending',
  comment TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_participant (meeting_id, user_id),
  INDEX idx_meeting (meeting_id),
  INDEX idx_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. AgendaFile 테이블
CREATE TABLE agenda_files (
  id INT PRIMARY KEY AUTO_INCREMENT,
  agenda_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type VARCHAR(50) NOT NULL,
  file_size INT NOT NULL,
  order_num INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (agenda_id) REFERENCES agenda_items(id) ON DELETE CASCADE,
  INDEX idx_agenda (agenda_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Vote 테이블
CREATE TABLE votes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  meeting_id INT NOT NULL,
  agenda_id INT NOT NULL,
  user_id INT NOT NULL,
  choice ENUM('agree', 'disagree', 'abstain') NOT NULL,
  comment TEXT,
  voted_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  FOREIGN KEY (agenda_id) REFERENCES agenda_items(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_vote (meeting_id, agenda_id, user_id),
  INDEX idx_meeting (meeting_id),
  INDEX idx_agenda (agenda_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. ChatMessage 테이블
CREATE TABLE chat_messages (
  id INT PRIMARY KEY AUTO_INCREMENT,
  meeting_id INT NOT NULL,
  user_id INT NOT NULL,
  message TEXT NOT NULL,
  is_deleted BOOLEAN DEFAULT FALSE,
  sent_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_meeting (meeting_id),
  INDEX idx_sent_at (sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. AttendanceSignature 테이블
CREATE TABLE attendance_signatures (
  id INT PRIMARY KEY AUTO_INCREMENT,
  meeting_id INT NOT NULL,
  user_id INT NOT NULL,
  signature_data VARCHAR(500) NOT NULL,
  signed_at DATETIME NOT NULL,
  ip_address VARCHAR(100),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_signature (meeting_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Notification 테이블
CREATE TABLE notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  type ENUM('meeting_created', 'meeting_reminder', 'agenda_deadline', 'agenda_approved', 'agenda_rejected', 'agenda_changes_requested', 'meeting_started', 'minutes_published') NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  metadata JSON,
  is_read BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id),
  INDEX idx_is_read (is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. EventLog 테이블
CREATE TABLE event_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  event_type ENUM('meeting_created', 'meeting_started', 'meeting_ended', 'agenda_submitted', 'agenda_approved', 'agenda_rejected', 'vote_cast', 'chat_sent', 'signature_added', 'minutes_generated') NOT NULL,
  entity_type VARCHAR(100),
  entity_id INT,
  metadata JSON,
  ip_address VARCHAR(100),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_event_type (event_type),
  INDEX idx_entity (entity_type, entity_id),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. AgendaSnapshot 테이블
CREATE TABLE agenda_snapshots (
  id INT PRIMARY KEY AUTO_INCREMENT,
  minutes_id INT NOT NULL,
  original_agenda_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_json JSON NOT NULL,
  order_num INT NOT NULL,
  vote_result JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (minutes_id) REFERENCES minutes(id) ON DELETE CASCADE,
  INDEX idx_minutes (minutes_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 4.3 3단계: 기존 테이블 수정
```sql
-- 1. Users 테이블
ALTER TABLE users 
  MODIFY COLUMN role ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN') DEFAULT 'USER',
  ADD COLUMN is_active BOOLEAN DEFAULT TRUE AFTER role;

-- 기존 데이터 마이그레이션
UPDATE users SET role = 'ADMIN' WHERE role = 'admin';
UPDATE users SET role = 'USER' WHERE role IN ('dept_manager', 'viewer');

-- 2. Agenda_items 테이블
ALTER TABLE agenda_items
  DROP FOREIGN KEY FK_agenda_minute, -- 기존 minute FK 제거
  DROP COLUMN minute_id,
  ADD COLUMN meeting_id INT NOT NULL AFTER id,
  ADD FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  DROP COLUMN page_from,
  DROP COLUMN page_to,
  DROP COLUMN pdf_path,
  ADD COLUMN admin_comment TEXT AFTER status,
  ADD COLUMN submitted_at DATETIME AFTER admin_comment,
  ADD COLUMN reviewed_at DATETIME AFTER submitted_at,
  ADD COLUMN template_id INT AFTER reviewed_at,
  ADD FOREIGN KEY (template_id) REFERENCES agenda_templates(id) ON DELETE SET NULL,
  MODIFY COLUMN status ENUM('draft', 'submitted', 'approved', 'rejected', 'changes_requested') DEFAULT 'draft';

-- 3. Minutes 테이블
ALTER TABLE minutes
  DROP FOREIGN KEY FK_minutes_committee,
  DROP COLUMN committee_id,
  DROP COLUMN meeting_date,
  DROP COLUMN uploaded_by_id,
  ADD COLUMN meeting_id INT UNIQUE NOT NULL AFTER id,
  ADD FOREIGN KEY (meeting_id) REFERENCES meetings(id) ON DELETE CASCADE,
  ADD COLUMN content_json JSON AFTER pdf_path,
  ADD COLUMN generated_by_id INT AFTER content_json,
  ADD COLUMN generated_at DATETIME AFTER generated_by_id,
  ADD FOREIGN KEY (generated_by_id) REFERENCES users(id) ON DELETE SET NULL,
  MODIFY COLUMN status ENUM('generating', 'draft', 'final', 'published') DEFAULT 'draft';
```

#### 4.4 4단계: 기존 데이터 마이그레이션 스크립트
```typescript
// migration/migrate-to-new-schema.ts
import { DataSource } from 'typeorm';

async function migrateData(dataSource: DataSource) {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    // 1. Minutes → Meeting 변환
    const oldMinutes = await queryRunner.query(`
      SELECT * FROM minutes WHERE status != 'draft'
    `);

    for (const minute of oldMinutes) {
      // Meeting 생성
      const result = await queryRunner.query(`
        INSERT INTO meetings (
          title, committee_id, scheduled_at, location,
          agenda_deadline, status, created_by_id,
          created_at, updated_at
        ) VALUES (?, ?, ?, NULL, ?, 'completed', ?, ?, ?)
      `, [
        minute.title,
        minute.committee_id,
        minute.meeting_date,
        new Date(minute.meeting_date), // 임시 마감일
        minute.uploaded_by_id || 1, // 기본 관리자
        minute.created_at,
        minute.updated_at,
      ]);

      const meetingId = result.insertId;

      // Agenda 연결 업데이트
      await queryRunner.query(`
        UPDATE agenda_items
        SET meeting_id = ?
        WHERE minute_id = ?
      `, [meetingId, minute.id]);

      // Minutes 연결 업데이트
      await queryRunner.query(`
        UPDATE minutes
        SET meeting_id = ?
        WHERE id = ?
      `, [meetingId, minute.id]);
    }

    await queryRunner.commitTransaction();
    console.log('Migration completed successfully');
  } catch (error) {
    await queryRunner.rollbackTransaction();
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await queryRunner.release();
  }
}
```

---

### 5. TypeORM 엔티티 인덱스

```typescript
@Index(['status'])
@Index(['scheduledAt'])
class MeetingEntity { ... }

@Index(['meeting', 'user'])
class MeetingParticipantEntity { ... }

@Index(['meeting', 'agenda', 'user'], { unique: true })
class VoteEntity { ... }

@Index(['meeting', 'sentAt'])
class ChatMessageEntity { ... }

@Index(['user', 'isRead'])
class NotificationEntity { ... }

@Index(['eventType', 'createdAt'])
class EventLogEntity { ... }
```

---

### 6. 테스트 Seed 데이터

```typescript
// database/seed-new-schema.ts
async function seedTestData() {
  // 1. 테스트 계정 생성
  const adminUser = await userRepo.save({
    email: 'admin@syu.ac.kr',
    name: '시스템관리자',
    passwordHash: await bcrypt.hash('admin1234!', 10),
    role: UserRole.ADMIN,
    isActive: true,
  });

  const user1 = await userRepo.save({
    email: 'user1@syu.ac.kr',
    name: '안건작성자1',
    passwordHash: await bcrypt.hash('user1234!', 10),
    role: UserRole.USER,
    department: planningDept,
    isActive: true,
  });

  const member1 = await userRepo.save({
    email: 'member1@syu.ac.kr',
    name: '위원1',
    passwordHash: await bcrypt.hash('member1234!', 10),
    role: UserRole.COMMITTEE_MEMBER,
    isActive: true,
  });

  // 2. 회의 생성
  const meeting = await meetingRepo.save({
    title: '제1차 행정위원회 정기회의',
    committee: committeeEntity,
    scheduledAt: new Date('2026-02-15 14:00:00'),
    location: '본관 회의실',
    zoomLink: 'https://zoom.us/j/123456789',
    agendaDeadline: new Date('2026-02-10 23:59:59'),
    status: MeetingStatus.OPEN,
    createdBy: adminUser,
    description: '2026년 예산안 심의',
  });

  // 3. 참석자 지정
  await participantRepo.save([
    {
      meeting,
      user: member1,
      role: ParticipantRole.CHAIR,
      attendanceStatus: AttendanceStatus.ACCEPTED,
    },
    // ... 추가 참석자
  ]);

  // 4. 안건 생성 (USER)
  const agenda = await agendaRepo.save({
    meeting,
    createdBy: user1,
    submittingDepartment: planningDept,
    title: '2026년도 예산안',
    summary: '2026년도 사업 예산 계획',
    type: AgendaType.DIRECT,
    status: AgendaStatus.SUBMITTED,
    contentJson: {
      blocks: [
        {
          type: 'table',
          caption: '예산 내역',
          columns: 3,
          rows: [
            [
              { text: '항목', isHeader: true },
              { text: '금액', isHeader: true },
              { text: '비고', isHeader: true },
            ],
            [
              { text: '인건비' },
              { text: '50,000,000원' },
              { text: '급여 및 4대보험' },
            ],
          ],
        },
      ],
    },
    orderNum: 1,
    submittedAt: new Date(),
  });

  console.log('Seed data created successfully');
}
```

---

## 📋 데이터 모델 요약

### 새로 추가된 엔티티 (9개)
1. **MeetingEntity** - 회의 정보
2. **MeetingParticipantEntity** - 회의 참석자
3. **AgendaFileEntity** - 안건 첨부파일
4. **VoteEntity** - 투표
5. **ChatMessageEntity** - 채팅
6. **AttendanceSignatureEntity** - 전자서명
7. **NotificationEntity** - 알림
8. **EventLogEntity** - 감사 로그
9. **AgendaSnapshotEntity** - 안건 스냅샷

### 수정된 엔티티 (4개)
- UserEntity (role enum, isActive)
- AgendaEntity (meeting 관계, 필드 추가/제거)
- MinutesEntity (meeting 관계, contentJson)
- TemplateEntity (경미)

### 제거된 엔티티 (8개)
- IconEventEntity, IconEventLogEntity
- ScoreEntity, IssueEntity
- TypoCheckEntity, MinuteReviewEntity
- MinuteReviewerEntity, FinalMinutesEntity

### 총 엔티티 수
- **기존**: 21개
- **신규**: +9개
- **제거**: -8개
- **최종**: 22개

---

**설계 완료**: 2026-01-23  
**다음 단계**: Milestone 0 시작 (불필요 기능 제거)

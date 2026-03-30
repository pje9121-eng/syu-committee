-- Meeting 엔티티 테이블 생성
-- MeetingParticipant 테이블 생성
-- Minutes 테이블에 meeting_id 컬럼 추가

-- 1. meetings 테이블 생성
CREATE TABLE IF NOT EXISTS `meetings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `title` VARCHAR(200) NOT NULL,
  `scheduled_at` DATETIME NOT NULL,
  `location` VARCHAR(200) NULL,
  `zoom_link` VARCHAR(500) NULL,
  `agenda_deadline` DATETIME NOT NULL,
  `status` ENUM('draft', 'open', 'closed', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'draft',
  `description` TEXT NULL,
  `committeeId` INT NOT NULL,
  `createdById` INT NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `IDX_meetings_status` (`status`),
  INDEX `IDX_meetings_scheduled_at` (`scheduled_at`),
  INDEX `FK_meetings_committee` (`committeeId`),
  INDEX `FK_meetings_createdBy` (`createdById`),
  CONSTRAINT `FK_meetings_committee` FOREIGN KEY (`committeeId`) REFERENCES `committees` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_meetings_createdBy` FOREIGN KEY (`createdById`) REFERENCES `users` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. meeting_participants 테이블 생성
CREATE TABLE IF NOT EXISTS `meeting_participants` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `role` ENUM('chair', 'member', 'observer') NOT NULL DEFAULT 'member',
  `attendanceStatus` ENUM('pending', 'accepted', 'declined') NOT NULL DEFAULT 'pending',
  `comment` TEXT NULL,
  `meetingId` INT NOT NULL,
  `userId` INT NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `UQ_meeting_participants_meeting_user` (`meetingId`, `userId`),
  INDEX `FK_meeting_participants_meeting` (`meetingId`),
  INDEX `FK_meeting_participants_user` (`userId`),
  CONSTRAINT `FK_meeting_participants_meeting` FOREIGN KEY (`meetingId`) REFERENCES `meetings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_meeting_participants_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. minutes 테이블에 meeting_id 컬럼 추가 (nullable)
ALTER TABLE `minutes`
ADD COLUMN `meeting_id` INT NULL AFTER `id`,
ADD INDEX `FK_minutes_meeting` (`meeting_id`),
ADD CONSTRAINT `FK_minutes_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `meetings` (`id`) ON DELETE SET NULL;

-- 완료 확인
SELECT 'Migration 002 완료: Meeting 엔티티 생성' AS status;

-- Agenda 엔티티 업데이트: Meeting 연결 및 상태 관리 개선

-- 1. meetingId 컬럼 추가
ALTER TABLE `agenda_items`
ADD COLUMN `meetingId` INT NOT NULL AFTER `id`,
ADD INDEX `FK_agenda_items_meeting` (`meetingId`),
ADD CONSTRAINT `FK_agenda_items_meeting` 
  FOREIGN KEY (`meetingId`) REFERENCES `meetings` (`id`) ON DELETE CASCADE;

-- 2. minuteId를 nullable로 변경 (회의록 생성 전에도 안건 작성 가능)
ALTER TABLE `agenda_items`
MODIFY COLUMN `minuteId` INT NULL;

-- 3. createdById를 NOT NULL로 변경 (안건은 반드시 작성자가 있어야 함)
-- 기존 NULL 값이 있다면 먼저 기본값으로 업데이트
UPDATE `agenda_items` SET `createdById` = 1 WHERE `createdById` IS NULL;

-- 기존 외래키 제약 조건 삭제
ALTER TABLE `agenda_items`
DROP FOREIGN KEY `FK_c9efc566143f31880f1ec9b0106`;

-- createdById를 NOT NULL로 변경
ALTER TABLE `agenda_items`
MODIFY COLUMN `createdById` INT NOT NULL;

-- 외래키 제약 조건 다시 생성 (ON DELETE CASCADE로 변경)
ALTER TABLE `agenda_items`
ADD CONSTRAINT `FK_agenda_items_createdBy`
FOREIGN KEY (`createdById`) REFERENCES `users` (`id`) ON DELETE CASCADE;

-- 4. 새 컬럼 추가
ALTER TABLE `agenda_items`
ADD COLUMN `rejection_reason` TEXT NULL AFTER `order_num`,
ADD COLUMN `submitted_at` DATETIME NULL AFTER `rejection_reason`,
ADD COLUMN `approved_at` DATETIME NULL AFTER `submitted_at`;

-- 5. AgendaStatus enum 업데이트 (approved, rejected, changes_requested 추가)
ALTER TABLE `agenda_items`
MODIFY COLUMN `status` ENUM('draft', 'submitted', 'approved', 'rejected', 'changes_requested') NOT NULL DEFAULT 'draft';

-- 6. 기존 데이터 상태 업데이트 (reviewing → submitted, finalized → approved)
UPDATE `agenda_items` SET `status` = 'submitted' WHERE `status` = 'reviewing';
UPDATE `agenda_items` SET `status` = 'approved' WHERE `status` = 'finalized';

-- 완료 확인
SELECT 'Migration 003 완료: Agenda 엔티티 업데이트' AS status;

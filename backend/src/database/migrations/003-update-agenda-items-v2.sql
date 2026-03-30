-- Agenda 엔티티 업데이트: 상태 관리 개선 (meetingId는 이미 추가됨)

-- 1. minuteId를 nullable로 변경 (회의록 생성 전에도 안건 작성 가능)
ALTER TABLE `agenda_items`
MODIFY COLUMN `minuteId` INT NULL;

-- 2. createdById를 NOT NULL로 변경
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

-- 3. 새 컬럼 추가
ALTER TABLE `agenda_items`
ADD COLUMN `rejection_reason` TEXT NULL AFTER `order_num`,
ADD COLUMN `submitted_at` DATETIME NULL AFTER `rejection_reason`,
ADD COLUMN `approved_at` DATETIME NULL AFTER `submitted_at`;

-- 4. AgendaStatus enum 업데이트
ALTER TABLE `agenda_items`
MODIFY COLUMN `status` ENUM('draft', 'submitted', 'approved', 'rejected', 'changes_requested') NOT NULL DEFAULT 'draft';

-- 5. 기존 데이터 상태 업데이트 (reviewing → submitted, finalized → approved)
UPDATE `agenda_items` SET `status` = 'submitted' WHERE `status` = 'reviewing';
UPDATE `agenda_items` SET `status` = 'approved' WHERE `status` = 'finalized';

-- 완료 확인
SELECT 'Migration 003 완료: Agenda 엔티티 업데이트' AS status;

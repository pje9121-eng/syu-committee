-- UserRole enum 업데이트: admin, dept_manager, viewer → USER, COMMITTEE_MEMBER, ADMIN
-- 기존 데이터 마이그레이션 포함

-- 1. 임시 컬럼 추가
ALTER TABLE `users` 
ADD COLUMN `role_new` ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN') NOT NULL DEFAULT 'USER' AFTER `role`;

-- 2. 기존 데이터 변환
UPDATE `users` SET `role_new` = 'ADMIN' WHERE `role` = 'admin';
UPDATE `users` SET `role_new` = 'USER' WHERE `role` = 'dept_manager';
UPDATE `users` SET `role_new` = 'USER' WHERE `role` = 'viewer';

-- 3. 기존 컬럼 제거
ALTER TABLE `users` DROP COLUMN `role`;

-- 4. 새 컬럼 이름 변경
ALTER TABLE `users` CHANGE COLUMN `role_new` `role` ENUM('USER', 'COMMITTEE_MEMBER', 'ADMIN') NOT NULL DEFAULT 'USER';

-- 완료 확인
SELECT 'Migration 001 완료: UserRole enum 업데이트' AS status;

-- 회의 초안 저장 시 일정·마감 미정 허용 (nullable)
-- MariaDB/MySQL에서 수동 실행 후 TypeORM 엔티티와 함께 사용하세요.

ALTER TABLE `meetings`
  MODIFY COLUMN `scheduled_at` DATETIME NULL,
  MODIFY COLUMN `agenda_deadline` DATETIME NULL;

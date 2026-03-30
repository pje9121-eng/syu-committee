-- agenda_items: 담당 부서를 ManyToMany 조인 테이블 대신 JSON 컬럼으로 저장
-- synchronize: false 환이므로 배포 DB에 수동 적용 필요.
--
-- 1) 컬럼 추가
ALTER TABLE agenda_items
  ADD COLUMN handling_department_ids JSON NULL
    COMMENT '담당 부서 ID 배열';

-- 2) (선택) 기존 agenda_item_handling_departments 테이블이 있으면 데이터 이전 후 해당 테이블은 드롭해도 됨
-- MariaDB/MySQL 예시 (테이블·데이터가 있을 때만 실행):
--
-- UPDATE agenda_items a
-- INNER JOIN (
--   SELECT agenda_item_id, CAST(CONCAT('[', GROUP_CONCAT(department_id ORDER BY department_id SEPARATOR ','), ']') AS JSON) AS ids
--   FROM agenda_item_handling_departments
--   GROUP BY agenda_item_id
-- ) j ON j.agenda_item_id = a.id
-- SET a.handling_department_ids = j.ids;
--
-- DROP TABLE IF EXISTS agenda_item_handling_departments;

-- 3) departments.code (엔티티와 동기화 — 누락 시 목록 API JOIN에서 실패)
-- ALTER TABLE departments
--   ADD COLUMN code VARCHAR(32) NULL COMMENT '행정 부서 코드';

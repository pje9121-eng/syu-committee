-- 수동 실행: synchronize=false 환경용
-- 부서 코드 + 안건 담당(협조) 부서 다대다

ALTER TABLE departments
  ADD COLUMN code VARCHAR(32) NULL COMMENT '표기용 부서 코드' AFTER name;

CREATE TABLE IF NOT EXISTS agenda_item_handling_departments (
  agenda_item_id INT NOT NULL,
  department_id INT NOT NULL,
  PRIMARY KEY (agenda_item_id, department_id),
  CONSTRAINT fk_aihd_agenda_item
    FOREIGN KEY (agenda_item_id) REFERENCES agenda_items(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_aihd_department
    FOREIGN KEY (department_id) REFERENCES departments(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

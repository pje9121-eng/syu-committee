-- 수정결의(원안건 복사본) 관계 컬럼
-- 운영 DB에 적용: mysql 클라이언트로 실행 (계정 규칙에 맞게)

ALTER TABLE agenda_items
  ADD COLUMN amendment_of_id INT NULL COMMENT '원안건 ID',
  ADD COLUMN amendment_sequence INT NOT NULL DEFAULT 1 COMMENT '동일 원안 대비 수정결의 차수',
  ADD COLUMN amendment_reason TEXT NULL COMMENT '수정 사유',
  ADD INDEX idx_agenda_amendment_of (amendment_of_id);

ALTER TABLE agenda_items
  ADD CONSTRAINT fk_agenda_amendment_of
  FOREIGN KEY (amendment_of_id) REFERENCES agenda_items(id)
  ON DELETE CASCADE;

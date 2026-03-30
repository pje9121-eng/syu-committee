export enum AgendaStatus {
  DRAFT = 'draft',                         // 임시저장
  SUBMITTED = 'submitted',                 // 제출됨
  APPROVED = 'approved',                   // 승인됨
  REJECTED = 'rejected',                   // 반려됨
  CHANGES_REQUESTED = 'changes_requested', // 수정요청
}

export enum AgendaType {
  FILE = 'file',      // 파일 기반 (PDF)
  DIRECT = 'direct',  // 직접 작성 (contentJson)
}


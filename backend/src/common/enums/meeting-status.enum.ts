export enum MeetingStatus {
  DRAFT = 'draft', // 작성 중
  OPEN = 'open', // 안건 제출 가능
  CLOSED = 'closed', // 안건 제출 마감
  IN_PROGRESS = 'in_progress', // 진행 중
  COMPLETED = 'completed', // 완료
  CANCELLED = 'cancelled', // 취소
}

// 안건 콘텐츠 JSON 타입 정의
export interface AgendaCell {
  text: string;
  rowSpan?: number;
  colSpan?: number;
  align?: 'left' | 'center' | 'right';
  isHeader?: boolean;
  headerSubtext?: string;
  bold?: boolean;
  merged?: boolean;
  rowTone?: 'selected' | 'neutral';
  /** SUM_COL | DATE_RANGE */
  formula?: string;
  dateStart?: string;
  dateEnd?: string;
  /** DATE_RANGE: day = 당일+시간, range = 기간 */
  scheduleKind?: 'day' | 'range';
  timeStart?: string;
  timeEnd?: string;
  columnKind?: 'money';
}

export interface AgendaTableBlock {
  type: 'table';
  caption?: string;
  columns: number;
  rows: AgendaCell[][];
}

export interface AgendaParagraphBlock {
  type: 'paragraph';
  text: string;
}

export type AgendaBlock = AgendaParagraphBlock | AgendaTableBlock;

export interface AgendaContent {
  blocks: AgendaBlock[];
  /** SectionList 편집기용 전체 섹션 데이터 (date, amount, dropdown 등 포함) */
  sections?: any[];
}

export enum AgendaType {
  FILE = 'file',
  DIRECT = 'direct',
}

export enum AgendaStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  REVIEWING = 'reviewing',
  FINALIZED = 'finalized',
}

export interface AgendaTemplate {
  id: number;
  name: string;
  description?: string;
  contentJson: AgendaContent;
  isActive: boolean;
  displayOrder: number;
  createdBy?: {
    id: number;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}


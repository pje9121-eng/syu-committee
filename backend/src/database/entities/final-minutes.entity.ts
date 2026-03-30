import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { FinalMinutesStatus } from '../../common/enums';
import { MinuteEntity } from './minute.entity';
import { UserEntity } from './user.entity';
import { AgendaContent } from './agenda-item.entity';

// 참석자 타입
export interface Attendee {
  name: string;
  department?: string;
  position?: string;
  remark?: string;
}

// 최종 안건 타입
export interface FinalAgenda {
  agendaId?: number;
  order: number;
  codeTitle: string;      // 규칙이 반영된 전체 제목 (예: 행정25-16-02-01. ...)
  pureTitle: string;      // 사용자가 입력한 '안건제목' 부분
  contentJson: AgendaContent;
}

@Entity('final_minutes')
export class FinalMinutesEntity extends BaseEntity {
  @ManyToOne(() => MinuteEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'minute_id' })
  minute: MinuteEntity;

  @ManyToOne(() => MinuteEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'base_minutes_id' })
  baseMinutes?: MinuteEntity;

  @Column({ type: 'json', name: 'attendees_json', nullable: true })
  attendeesJson?: Attendee[];

  @Column({ type: 'json', name: 'agendas_json', nullable: true })
  agendasJson?: FinalAgenda[];

  @Column({
    type: 'enum',
    enum: FinalMinutesStatus,
    default: FinalMinutesStatus.EDITING,
  })
  status: FinalMinutesStatus;

  @Column({ type: 'varchar', length: 500, name: 'pdf_path', nullable: true })
  pdfPath?: string;

  @Column({ type: 'varchar', length: 50, name: 'meeting_code', nullable: true })
  meetingCode?: string;  // 예: 행정25-16

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy?: UserEntity;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by' })
  updatedBy?: UserEntity;
}


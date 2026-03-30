import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FinalMinutesStatus } from '../common/enums';
import {
  FinalMinutesEntity,
  FinalAgenda,
} from '../database/entities/final-minutes.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { CreateFinalMinutesDto, AttendeeDto } from './dto/create-final-minutes.dto';
import { UpdateFinalMinutesDto } from './dto/update-final-minutes.dto';
import { AddAgendaToFinalDto } from './dto/add-agenda.dto';

@Injectable()
export class FinalMinutesService {
  constructor(
    @InjectRepository(FinalMinutesEntity)
    private readonly finalMinutesRepository: Repository<FinalMinutesEntity>,
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepository: Repository<AgendaItemEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async findByMinute(minuteId: number): Promise<FinalMinutesEntity | null> {
    return this.finalMinutesRepository.findOne({
      where: { minute: { id: minuteId } },
      relations: ['minute', 'minute.committee', 'createdBy', 'updatedBy'],
    });
  }

  async findOne(id: number): Promise<FinalMinutesEntity> {
    const finalMinutes = await this.finalMinutesRepository.findOne({
      where: { id },
      relations: ['minute', 'minute.committee', 'createdBy', 'updatedBy'],
    });

    if (!finalMinutes) {
      throw new NotFoundException('최종회의록을 찾을 수 없습니다.');
    }

    return finalMinutes;
  }

  async create(
    dto: CreateFinalMinutesDto,
    userId: number,
  ): Promise<FinalMinutesEntity> {
    const minute = await this.minuteRepository.findOne({
      where: { id: dto.minuteId },
      relations: ['committee'],
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    // 이미 최종회의록이 있는지 확인
    const existing = await this.findByMinute(dto.minuteId);
    if (existing) {
      throw new BadRequestException('이미 최종회의록이 존재합니다.');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    const finalMinutes = this.finalMinutesRepository.create({
      minute,
      meetingCode: dto.meetingCode,
      attendeesJson: dto.attendeesJson || [],
      agendasJson: [],
      status: FinalMinutesStatus.EDITING,
      createdBy: user ?? undefined,
      updatedBy: user ?? undefined,
    });

    return this.finalMinutesRepository.save(finalMinutes);
  }

  async update(
    id: number,
    dto: UpdateFinalMinutesDto,
    userId: number,
  ): Promise<FinalMinutesEntity> {
    const finalMinutes = await this.findOne(id);

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (dto.meetingCode !== undefined) {
      finalMinutes.meetingCode = dto.meetingCode;
    }

    if (dto.attendeesJson !== undefined) {
      finalMinutes.attendeesJson = dto.attendeesJson;
    }

    if (dto.agendasJson !== undefined) {
      finalMinutes.agendasJson = dto.agendasJson;
    }

    if (dto.status !== undefined) {
      finalMinutes.status = dto.status;
    }

    finalMinutes.updatedBy = user ?? undefined;

    return this.finalMinutesRepository.save(finalMinutes);
  }

  /**
   * 안건을 최종회의록에 추가
   */
  async addAgenda(
    finalMinutesId: number,
    dto: AddAgendaToFinalDto,
    userId: number,
  ): Promise<FinalMinutesEntity> {
    const finalMinutes = await this.findOne(finalMinutesId);

    const agenda = await this.agendaRepository.findOne({
      where: { id: dto.agendaId },
    });

    if (!agenda) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    // 안건 제목 자동 생성 (예: 행정25-16-02)
    const codeTitle = this.generateCodeTitle(
      finalMinutes.meetingCode || '',
      dto.order,
      dto.pureTitle,
    );

    const newAgenda: FinalAgenda = {
      agendaId: agenda.id,
      order: dto.order,
      codeTitle,
      pureTitle: dto.pureTitle,
      contentJson: agenda.contentJson || { blocks: [] },
    };

    const existingAgendas = finalMinutes.agendasJson || [];
    // 같은 order가 있으면 교체, 없으면 추가
    const index = existingAgendas.findIndex((a) => a.order === dto.order);
    if (index >= 0) {
      existingAgendas[index] = newAgenda;
    } else {
      existingAgendas.push(newAgenda);
      existingAgendas.sort((a, b) => a.order - b.order);
    }

    return this.update(
      finalMinutesId,
      { agendasJson: existingAgendas },
      userId,
    );
  }

  /**
   * 안건 제목 코드 자동 생성
   * 예: 행정25-16-02. 안건제목
   */
  private generateCodeTitle(
    meetingCode: string,
    order: number,
    pureTitle: string,
  ): string {
    const orderStr = order.toString().padStart(2, '0');
    if (meetingCode) {
      return `${meetingCode}-${orderStr}. ${pureTitle}`;
    }
    return `${orderStr}. ${pureTitle}`;
  }

  /**
   * 참석자 추가
   */
  async addAttendee(
    finalMinutesId: number,
    attendee: AttendeeDto,
    userId: number,
  ): Promise<FinalMinutesEntity> {
    const finalMinutes = await this.findOne(finalMinutesId);

    const attendees = finalMinutes.attendeesJson || [];
    attendees.push(attendee);

    return this.update(finalMinutesId, { attendeesJson: attendees }, userId);
  }

  /**
   * 참석자 삭제
   */
  async removeAttendee(
    finalMinutesId: number,
    index: number,
    userId: number,
  ): Promise<FinalMinutesEntity> {
    const finalMinutes = await this.findOne(finalMinutesId);

    const attendees = finalMinutes.attendeesJson || [];
    if (index < 0 || index >= attendees.length) {
      throw new BadRequestException('잘못된 인덱스입니다.');
    }

    attendees.splice(index, 1);

    return this.update(finalMinutesId, { attendeesJson: attendees }, userId);
  }

  /**
   * 최종회의록 확정
   */
  async finalize(id: number, userId: number): Promise<FinalMinutesEntity> {
    return this.update(id, { status: FinalMinutesStatus.FINALIZED }, userId);
  }

  /**
   * 회의록의 안건 목록 조회 (최종회의록 추가용)
   */
  async getAvailableAgendas(minuteId: number): Promise<AgendaItemEntity[]> {
    return this.agendaRepository.find({
      where: { minute: { id: minuteId } },
      relations: ['submittingDepartment'],
      order: { orderNum: 'ASC', createdAt: 'ASC' },
    });
  }
}

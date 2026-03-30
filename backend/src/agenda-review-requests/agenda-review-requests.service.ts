import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReviewRequestStatus } from '../common/enums';
import { AgendaReviewRequestEntity } from '../database/entities/agenda-review-request.entity';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CreateReviewRequestDto } from './dto/create-review-request.dto';
import { RespondReviewRequestDto } from './dto/respond-review-request.dto';

@Injectable()
export class AgendaReviewRequestsService {
  constructor(
    @InjectRepository(AgendaReviewRequestEntity)
    private readonly requestRepository: Repository<AgendaReviewRequestEntity>,
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepository: Repository<AgendaItemEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async findByAgenda(agendaId: number): Promise<AgendaReviewRequestEntity[]> {
    return this.requestRepository.find({
      where: { agenda: { id: agendaId } },
      relations: ['agenda', 'fromUser', 'toDepartment'],
      order: { requestedAt: 'DESC' },
    });
  }

  async findByDepartment(departmentId: number): Promise<AgendaReviewRequestEntity[]> {
    return this.requestRepository.find({
      where: { toDepartment: { id: departmentId } },
      relations: ['agenda', 'agenda.minute', 'agenda.submittingDepartment', 'fromUser', 'toDepartment'],
      order: { requestedAt: 'DESC' },
    });
  }

  async findPendingByDepartment(departmentId: number): Promise<AgendaReviewRequestEntity[]> {
    return this.requestRepository.find({
      where: {
        toDepartment: { id: departmentId },
        status: ReviewRequestStatus.REQUESTED,
      },
      relations: ['agenda', 'agenda.minute', 'agenda.submittingDepartment', 'fromUser', 'toDepartment'],
      order: { requestedAt: 'DESC' },
    });
  }

  async create(
    dto: CreateReviewRequestDto,
    userId: number,
  ): Promise<AgendaReviewRequestEntity> {
    const agenda = await this.agendaRepository.findOne({
      where: { id: dto.agendaId },
    });

    if (!agenda) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    const department = await this.departmentRepository.findOne({
      where: { id: dto.toDepartmentId },
    });

    if (!department) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    // 이미 같은 부서에 요청이 있는지 확인
    const existing = await this.requestRepository.findOne({
      where: {
        agenda: { id: dto.agendaId },
        toDepartment: { id: dto.toDepartmentId },
        status: ReviewRequestStatus.REQUESTED,
      },
    });

    if (existing) {
      throw new BadRequestException('이미 해당 부서에 검토 요청이 진행 중입니다.');
    }

    const request = this.requestRepository.create({
      agenda,
      toDepartment: department,
      fromUser: user ?? undefined,
      message: dto.message,
      status: ReviewRequestStatus.REQUESTED,
      requestedAt: new Date(),
    });

    return this.requestRepository.save(request);
  }

  async respond(
    requestId: number,
    dto: RespondReviewRequestDto,
  ): Promise<AgendaReviewRequestEntity> {
    const request = await this.requestRepository.findOne({
      where: { id: requestId },
      relations: ['agenda', 'fromUser', 'toDepartment'],
    });

    if (!request) {
      throw new NotFoundException('검토 요청을 찾을 수 없습니다.');
    }

    if (request.status !== ReviewRequestStatus.REQUESTED) {
      throw new BadRequestException('이미 처리된 요청입니다.');
    }

    request.status =
      dto.status === 'confirmed'
        ? ReviewRequestStatus.CONFIRMED
        : ReviewRequestStatus.REJECTED;
    request.responseComment = dto.comment;
    request.respondedAt = new Date();

    return this.requestRepository.save(request);
  }

  async getAgendaReviewStatus(agendaId: number): Promise<{
    status: 'none' | 'pending' | 'confirmed' | 'rejected';
    requests: AgendaReviewRequestEntity[];
  }> {
    const requests = await this.findByAgenda(agendaId);

    if (requests.length === 0) {
      return { status: 'none', requests: [] };
    }

    const hasRejected = requests.some(
      (r) => r.status === ReviewRequestStatus.REJECTED,
    );
    if (hasRejected) {
      return { status: 'rejected', requests };
    }

    const hasPending = requests.some(
      (r) => r.status === ReviewRequestStatus.REQUESTED,
    );
    if (hasPending) {
      return { status: 'pending', requests };
    }

    return { status: 'confirmed', requests };
  }
}

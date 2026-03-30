import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { EmailStatus, MinuteStatus } from '../common/enums';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { CommitteeEntity } from '../database/entities/committee.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { EmailLogEntity } from '../database/entities/email-log.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { MinuteReviewerEntity, ReviewerStatus } from '../database/entities/minute-reviewer.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { batchResolveHandlingDepartmentEntities } from '../common/utils/agenda-handling-departments.util';
import { CreateMinuteDto } from './dto/create-minute.dto';
import {
  ListMinutesQueryDto,
  PaginatedMinuteResponseDto,
} from './dto/list-minutes.dto';
import { MinuteResponseDto } from './dto/minute-response.dto';
import { UpdateMinuteDto } from './dto/update-minute.dto';

@Injectable()
export class MinutesService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'minutes');

  constructor(
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
    @InjectRepository(CommitteeEntity)
    private readonly committeeRepository: Repository<CommitteeEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepository: Repository<AgendaItemEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
    @InjectRepository(MinuteReviewerEntity)
    private readonly reviewerRepository: Repository<MinuteReviewerEntity>,
    @InjectRepository(EmailLogEntity)
    private readonly emailLogRepository: Repository<EmailLogEntity>,
  ) {
    // 업로드 디렉토리 생성
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  private readonly minuteDetailRelations: string[] = [
    'committee',
    'uploadedBy',
    'agendaItems',
    'agendaItems.submittingDepartment',
    'typoChecks',
    'reviews',
    'reviews.reviewerDepartment',
    // scores/issues 관련 참조 제거 (더 이상 사용하지 않음)
  ];

  async findAll(
    query: ListMinutesQueryDto,
  ): Promise<PaginatedMinuteResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const qb = this.minuteRepository
      .createQueryBuilder('minute')
      .leftJoinAndSelect('minute.committee', 'committee')
      .leftJoinAndSelect('minute.uploadedBy', 'uploadedBy');

    if (query.status) {
      qb.andWhere('minute.status = :status', { status: query.status });
    }

    if (query.committeeId) {
      qb.andWhere('committee.id = :committeeId', {
        committeeId: query.committeeId,
      });
    }

    if (query.uploadedById) {
      qb.andWhere('uploadedBy.id = :uploadedById', {
        uploadedById: query.uploadedById,
      });
    }

    if (query.keyword) {
      qb.andWhere('minute.title LIKE :keyword', {
        keyword: `%${query.keyword}%`,
      });
    }

    if (query.meetingDateFrom) {
      qb.andWhere('minute.meetingDate >= :meetingDateFrom', {
        meetingDateFrom: query.meetingDateFrom,
      });
    }

    if (query.meetingDateTo) {
      qb.andWhere('minute.meetingDate <= :meetingDateTo', {
        meetingDateTo: query.meetingDateTo,
      });
    }

    qb.orderBy(
      query.sortByLatest === false ? 'minute.meetingDate' : 'minute.meetingDate',
      query.sortByLatest === false ? 'ASC' : 'DESC',
    )
      .addOrderBy('minute.createdAt', 'DESC')
      .skip(skip)
      .take(take);

    const [rows, total] = await qb.getManyAndCount();

    const response = new PaginatedMinuteResponseDto();
    response.data = rows.map((row) => new MinuteResponseDto(row));
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  private async toMinuteResponseDto(
    minute: MinuteEntity,
  ): Promise<MinuteResponseDto> {
    const agendas = minute.agendaItems ?? [];
    if (agendas.length === 0) {
      return new MinuteResponseDto(minute);
    }
    const map = await batchResolveHandlingDepartmentEntities(
      this.departmentRepository,
      agendas,
    );
    return new MinuteResponseDto(minute, map);
  }

  async findOne(id: number): Promise<MinuteResponseDto> {
    const minute = await this.minuteRepository.findOne({
      where: { id },
      relations: this.minuteDetailRelations,
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    return this.toMinuteResponseDto(minute);
  }

  async createWithFile(
    dto: CreateMinuteDto,
    userId: number,
    file?: Express.Multer.File,
  ): Promise<MinuteResponseDto> {
    const committee = await this.getCommittee(dto.committeeId);
    const uploadedBy = await this.getUser(userId);

    let pdfPath = dto.pdfPath;

    // 파일이 업로드된 경우 저장 (UUID로 파일명 생성하여 인코딩 문제 방지)
    if (file) {
      const ext = path.extname(file.originalname) || '.pdf';
      const uniqueFileName = `${randomUUID()}${ext}`;
      pdfPath = `/uploads/minutes/${uniqueFileName}`;
      
      const fullPath = path.join(this.uploadDir, uniqueFileName);
      fs.writeFileSync(fullPath, file.buffer);
    }

    if (!pdfPath) {
      throw new BadRequestException('PDF 파일이 필요합니다.');
    }

    const entity = this.minuteRepository.create({
      title: dto.title,
      meetingDate: dto.meetingDate,
      pdfPath,
      status: dto.status ?? MinuteStatus.UPLOADED,
      committee,
      uploadedBy,
    });

    const saved = await this.minuteRepository.save(entity);

    if (dto.agendaItems?.length) {
      const agendaEntities = await Promise.all(
        dto.agendaItems.map(async (item) => {
          const submittingDepartment = item.submittingDepartmentId
            ? await this.getDepartment(item.submittingDepartmentId)
            : undefined;

          return this.agendaRepository.create({
            title: item.title,
            pageFrom: item.pageFrom,
            pageTo: item.pageTo,
            minute: saved,
            submittingDepartment,
          });
        }),
      );

      if (agendaEntities.length > 0) {
        await this.agendaRepository.save(agendaEntities);
      }
    }
    
    const reloaded = await this.minuteRepository.findOne({
      where: { id: saved.id },
      relations: this.minuteDetailRelations,
    });

    return this.toMinuteResponseDto(reloaded ?? saved);
  }

  async create(dto: CreateMinuteDto): Promise<MinuteResponseDto> {
    const committee = await this.getCommittee(dto.committeeId);
    const uploadedBy = dto.uploadedById
      ? await this.getUser(dto.uploadedById)
      : undefined;

    if (!dto.pdfPath) {
      throw new BadRequestException('PDF 경로가 필요합니다.');
    }

    const entity = this.minuteRepository.create({
      title: dto.title,
      meetingDate: dto.meetingDate,
      pdfPath: dto.pdfPath,
      status: dto.status ?? MinuteStatus.UPLOADED,
      committee,
      uploadedBy,
    });

    const saved = await this.minuteRepository.save(entity);

    if (dto.agendaItems?.length) {
      const agendaEntities = await Promise.all(
        dto.agendaItems.map(async (item) => {
          const submittingDepartment = item.submittingDepartmentId
            ? await this.getDepartment(item.submittingDepartmentId)
            : undefined;

          return this.agendaRepository.create({
            title: item.title,
            pageFrom: item.pageFrom,
            pageTo: item.pageTo,
            minute: saved,
            submittingDepartment,
          });
        }),
      );

      if (agendaEntities.length > 0) {
        await this.agendaRepository.save(agendaEntities);
      }
    }
    const reloaded = await this.minuteRepository.findOne({
      where: { id: saved.id },
      relations: this.minuteDetailRelations,
    });

    return this.toMinuteResponseDto(reloaded ?? saved);
  }

  async updateWithFile(
    id: number,
    dto: UpdateMinuteDto,
    file?: Express.Multer.File,
  ): Promise<MinuteResponseDto> {
    const minute = await this.minuteRepository.findOne({
      where: { id },
      relations: this.minuteDetailRelations,
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    if (dto.committeeId !== undefined) {
      minute.committee = await this.getCommittee(dto.committeeId);
    }

    if (dto.uploadedById !== undefined) {
      minute.uploadedBy = dto.uploadedById
        ? await this.getUser(dto.uploadedById)
        : undefined;
    }

    if (dto.title !== undefined) {
      minute.title = dto.title;
    }

    if (dto.meetingDate !== undefined) {
      minute.meetingDate = dto.meetingDate;
    }

    // 새 파일이 업로드된 경우 (UUID로 파일명 생성)
    if (file) {
      // 기존 파일 삭제
      if (minute.pdfPath) {
        const oldFilePath = path.join(process.cwd(), minute.pdfPath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }

      const ext = path.extname(file.originalname) || '.pdf';
      const uniqueFileName = `${randomUUID()}${ext}`;
      minute.pdfPath = `/uploads/minutes/${uniqueFileName}`;
      
      const fullPath = path.join(this.uploadDir, uniqueFileName);
      fs.writeFileSync(fullPath, file.buffer);
    } else if (dto.pdfPath !== undefined) {
      minute.pdfPath = dto.pdfPath;
    }

    if (dto.status !== undefined) {
      minute.status = dto.status;
    }

    if (dto.agendaItems) {
      const existingAgendaMap = new Map(
        (minute.agendaItems ?? []).map((agenda) => [agenda.id, agenda]),
      );

      const agendasToSave: AgendaItemEntity[] = [];
      const agendasToRemove: AgendaItemEntity[] = [];

      for (const agendaDto of dto.agendaItems) {
        if (agendaDto.id) {
          const existingAgenda = existingAgendaMap.get(agendaDto.id);
          if (!existingAgenda) {
            continue;
          }

          if (agendaDto.isDeleted) {
            agendasToRemove.push(existingAgenda);
            continue;
          }

          if (agendaDto.title !== undefined) {
            existingAgenda.title = agendaDto.title;
          }
          if (agendaDto.pageFrom !== undefined) {
            existingAgenda.pageFrom = agendaDto.pageFrom;
          }
          if (agendaDto.pageTo !== undefined) {
            existingAgenda.pageTo = agendaDto.pageTo;
          }
          if (agendaDto.submittingDepartmentId !== undefined) {
            existingAgenda.submittingDepartment = agendaDto.submittingDepartmentId
              ? await this.getDepartment(agendaDto.submittingDepartmentId)
              : undefined;
          }

          agendasToSave.push(existingAgenda);
        } else if (!agendaDto.isDeleted) {
          if (!agendaDto.title) {
            throw new BadRequestException('새 안건은 제목이 필요합니다.');
          }

          const submittingDepartment = agendaDto.submittingDepartmentId
            ? await this.getDepartment(agendaDto.submittingDepartmentId)
            : undefined;

          const newAgenda = this.agendaRepository.create({
            title: agendaDto.title,
            pageFrom: agendaDto.pageFrom,
            pageTo: agendaDto.pageTo,
            minute,
            submittingDepartment,
          });
          agendasToSave.push(newAgenda);
        }
      }

      if (agendasToSave.length > 0) {
        await this.agendaRepository.save(agendasToSave);
      }
      if (agendasToRemove.length > 0) {
        await this.agendaRepository.remove(agendasToRemove);
      }
    }

    await this.minuteRepository.save(minute);
    const reloaded = await this.minuteRepository.findOne({
      where: { id: minute.id },
      relations: this.minuteDetailRelations,
    });
    return this.toMinuteResponseDto(reloaded ?? minute);
  }

  async update(id: number, dto: UpdateMinuteDto): Promise<MinuteResponseDto> {
    return this.updateWithFile(id, dto);
  }

  async remove(id: number): Promise<void> {
    const minute = await this.minuteRepository.findOne({
      where: { id },
      relations: [
        'agendaItems',
        'typoChecks',
        'reviews',
        'issues',
      ],
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    // PDF 파일 삭제
    if (minute.pdfPath) {
      const filePath = path.join(process.cwd(), minute.pdfPath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await this.minuteRepository.remove(minute);
  }

  private async getCommittee(id: number): Promise<CommitteeEntity> {
    const where: FindOptionsWhere<CommitteeEntity> = { id };
    const committee = await this.committeeRepository.findOne({ where });

    if (!committee) {
      throw new NotFoundException('위원회를 찾을 수 없습니다.');
    }

    return committee;
  }

  private async getUser(id: number): Promise<UserEntity> {
    const where: FindOptionsWhere<UserEntity> = { id };
    const user = await this.userRepository.findOne({ where, relations: ['department'] });

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    return user;
  }

  private async getDepartment(id: number): Promise<DepartmentEntity> {
    const where: FindOptionsWhere<DepartmentEntity> = { id };
    const department = await this.departmentRepository.findOne({ where });

    if (!department) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    return department;
  }

  // ========== 열람 부서 관리 ==========

  async getReviewers(minuteId: number): Promise<MinuteReviewerEntity[]> {
    const minute = await this.minuteRepository.findOne({
      where: { id: minuteId },
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    return this.reviewerRepository.find({
      where: { minute: { id: minuteId } },
      relations: ['department'],
      order: { createdAt: 'DESC' },
    });
  }

  async addReviewers(
    minuteId: number,
    reviewers: { departmentId: number; pageFrom?: number; pageTo?: number }[],
  ): Promise<MinuteReviewerEntity[]> {
    const minute = await this.minuteRepository.findOne({
      where: { id: minuteId },
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    const results: MinuteReviewerEntity[] = [];

    for (const reviewer of reviewers) {
      const department = await this.getDepartment(reviewer.departmentId);

      // 이미 등록된 부서인지 확인
      const existing = await this.reviewerRepository.findOne({
        where: {
          minute: { id: minuteId },
          department: { id: reviewer.departmentId },
        },
      });

      if (existing) {
        // 기존 레코드 업데이트
        if (reviewer.pageFrom !== undefined) {
          existing.pageFrom = reviewer.pageFrom;
        }
        if (reviewer.pageTo !== undefined) {
          existing.pageTo = reviewer.pageTo;
        }
        const saved = await this.reviewerRepository.save(existing);
        results.push(saved);
      } else {
        // 새 레코드 생성
        const entity = this.reviewerRepository.create({
          minute,
          department,
          pageFrom: reviewer.pageFrom,
          pageTo: reviewer.pageTo,
          status: ReviewerStatus.PENDING,
        });
        const saved = await this.reviewerRepository.save(entity);
        results.push(saved);
      }
    }

    return results;
  }

  async removeReviewer(minuteId: number, reviewerId: number): Promise<void> {
    const reviewer = await this.reviewerRepository.findOne({
      where: { id: reviewerId, minute: { id: minuteId } },
    });

    if (!reviewer) {
      throw new NotFoundException('열람 부서를 찾을 수 없습니다.');
    }

    await this.reviewerRepository.remove(reviewer);
  }

  async notifyReviewers(minuteId: number): Promise<{ notifiedCount: number }> {
    const minute = await this.minuteRepository.findOne({
      where: { id: minuteId },
      relations: ['committee'],
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    const reviewers = await this.reviewerRepository.find({
      where: {
        minute: { id: minuteId },
        status: ReviewerStatus.PENDING,
      },
      relations: ['department'],
    });

    let notifiedCount = 0;

    for (const reviewer of reviewers) {
      // 부서에 속한 사용자들 조회
      const users = await this.userRepository.find({
        where: { department: { id: reviewer.department.id } },
      });

      // 이메일 발송 로그 기록 (실제 발송은 이메일 서비스 연동 필요)
      const emailLog = this.emailLogRepository.create({
        toDepartment: reviewer.department,
        subject: `[회의록 검토 요청] ${minute.title}`,
        body: `
${minute.committee?.name ?? '위원회'} 회의록 검토가 요청되었습니다.

제목: ${minute.title}
회의 일자: ${minute.meetingDate}
${reviewer.pageFrom && reviewer.pageTo ? `열람 페이지: ${reviewer.pageFrom} - ${reviewer.pageTo}페이지` : '전체 페이지'}

회의록 포털에서 확인해 주세요.
        `.trim(),
        status: EmailStatus.QUEUED,
        metaJson: {
          minuteId: minute.id,
          reviewerId: reviewer.id,
          departmentId: reviewer.department.id,
        },
      });
      await this.emailLogRepository.save(emailLog);

      // 알림 상태 업데이트
      reviewer.status = ReviewerStatus.NOTIFIED;
      reviewer.notifiedAt = new Date();
      await this.reviewerRepository.save(reviewer);
      notifiedCount++;
    }

    return { notifiedCount };
  }

  async completeReview(
    minuteId: number,
    reviewerId: number,
    comment?: string,
  ): Promise<MinuteReviewerEntity> {
    const reviewer = await this.reviewerRepository.findOne({
      where: { id: reviewerId, minute: { id: minuteId } },
      relations: ['department'],
    });

    if (!reviewer) {
      throw new NotFoundException('열람 부서를 찾을 수 없습니다.');
    }

    reviewer.status = ReviewerStatus.COMPLETED;
    reviewer.completedAt = new Date();
    if (comment) {
      reviewer.comment = comment;
    }

    return this.reviewerRepository.save(reviewer);
  }

  // 안건에 연결된 부서들을 자동으로 열람 부서로 추가
  async autoAddReviewersFromAgendas(minuteId: number): Promise<MinuteReviewerEntity[]> {
    const minute = await this.minuteRepository.findOne({
      where: { id: minuteId },
      relations: ['agendaItems', 'agendaItems.submittingDepartment'],
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    const departmentMap = new Map<number, { pageFrom?: number; pageTo?: number }>();

    // 안건별로 부서와 페이지 범위 수집
    for (const agenda of minute.agendaItems ?? []) {
      if (agenda.submittingDepartment) {
        const deptId = agenda.submittingDepartment.id;
        const existing = departmentMap.get(deptId);

        if (existing) {
          // 페이지 범위 확장
          if (agenda.pageFrom && (!existing.pageFrom || agenda.pageFrom < existing.pageFrom)) {
            existing.pageFrom = agenda.pageFrom;
          }
          if (agenda.pageTo && (!existing.pageTo || agenda.pageTo > existing.pageTo)) {
            existing.pageTo = agenda.pageTo;
          }
        } else {
          departmentMap.set(deptId, {
            pageFrom: agenda.pageFrom ?? undefined,
            pageTo: agenda.pageTo ?? undefined,
          });
        }
      }
    }

    // 수집된 부서들을 열람 부서로 추가
    const reviewers = Array.from(departmentMap.entries()).map(([departmentId, pages]) => ({
      departmentId,
      pageFrom: pages.pageFrom,
      pageTo: pages.pageTo,
    }));

    return this.addReviewers(minuteId, reviewers);
  }
}

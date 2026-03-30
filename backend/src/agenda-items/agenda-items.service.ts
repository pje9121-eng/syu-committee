import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import {
  AgendaStatus,
  AgendaType,
  normalizeUserRole,
  UserRole,
} from '../common/enums';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { MeetingEntity } from '../database/entities/meeting.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CreateAgendaItemDto } from './dto/create-agenda-item.dto';
import {
  ListAgendaItemsQueryDto,
  PaginatedAgendaItemResponseDto,
} from './dto/list-agenda-items.dto';
import { AgendaItemResponseDto } from './dto/agenda-item-response.dto';
import { UpdateAgendaItemDto } from './dto/update-agenda-item.dto';
import { ReviewAgendaDto } from './dto/review-agenda.dto';
import { VoteResultDto } from './dto/vote-result.dto';
import { PdfService } from '../pdf/pdf.service';
import { CreateAmendmentDto } from './dto/create-amendment.dto';
import {
  batchResolveHandlingDepartmentEntities,
  departmentsToHandlingSummaries,
} from '../common/utils/agenda-handling-departments.util';

const AGENDA_FIND_ONE_RELATIONS = [
  'meeting',
  'minute',
  'submittingDepartment',
  'createdBy',
  'reviewRequests',
  'amendmentOf',
  'amendmentOf.createdBy',
] as const;

const AGENDA_RELOAD_RELATIONS = [
  'meeting',
  'minute',
  'submittingDepartment',
  'createdBy',
  'amendmentOf',
  'amendmentOf.createdBy',
] as const;

@Injectable()
export class AgendaItemsService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'agendas');

  constructor(
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepository: Repository<AgendaItemEntity>,
    @InjectRepository(MeetingEntity)
    private readonly meetingRepository: Repository<MeetingEntity>,
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly pdfService: PdfService,
  ) {
    // 업로드 디렉토리 생성
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async findAll(
    query: ListAgendaItemsQueryDto,
  ): Promise<PaginatedAgendaItemResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const qb = this.agendaRepository
      .createQueryBuilder('agenda')
      .leftJoinAndSelect('agenda.meeting', 'meeting')
      .leftJoinAndSelect('agenda.minute', 'minute')
      .leftJoinAndSelect('agenda.submittingDepartment', 'department')
      .leftJoinAndSelect('agenda.createdBy', 'createdBy')
      .leftJoinAndSelect('agenda.amendmentOf', 'amendmentOf')
      .leftJoinAndSelect('amendmentOf.createdBy', 'amendmentOfAuthor');

    if (query.meetingId) {
      qb.andWhere('meeting.id = :meetingId', { meetingId: query.meetingId });
    }

    if (query.minuteId) {
      qb.andWhere('minute.id = :minuteId', { minuteId: query.minuteId });
    }

    if (query.submittingDepartmentId) {
      qb.andWhere('department.id = :deptId', {
        deptId: query.submittingDepartmentId,
      });
    }

    if (query.keyword) {
      qb.andWhere('agenda.title LIKE :keyword', {
        keyword: `%${query.keyword}%`,
      });
    }

    if (query.pageFrom) {
      qb.andWhere('agenda.pageFrom >= :pageFrom', { pageFrom: query.pageFrom });
    }

    if (query.pageTo) {
      qb.andWhere('agenda.pageTo <= :pageTo', { pageTo: query.pageTo });
    }

    qb.orderBy('agenda.orderNum', 'ASC')
      .addOrderBy('agenda.pageFrom', 'ASC')
      .addOrderBy('agenda.createdAt', 'ASC')
      .skip(skip)
      .take(take);

    const [rows, total] = await qb.getManyAndCount();

    const deptMap = await batchResolveHandlingDepartmentEntities(
      this.departmentRepository,
      rows,
    );
    const response = new PaginatedAgendaItemResponseDto();
    response.data = rows.map(
      (row) =>
        new AgendaItemResponseDto(
          row,
          departmentsToHandlingSummaries(deptMap.get(row.id) ?? []),
        ),
    );
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  private async agendaItemToDto(
    entity: AgendaItemEntity,
  ): Promise<AgendaItemResponseDto> {
    const map = await batchResolveHandlingDepartmentEntities(
      this.departmentRepository,
      [entity],
    );
    return new AgendaItemResponseDto(
      entity,
      departmentsToHandlingSummaries(map.get(entity.id) ?? []),
    );
  }

  async findOne(id: number): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: [...AGENDA_FIND_ONE_RELATIONS],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    return this.agendaItemToDto(agendaItem);
  }

  async create(dto: CreateAgendaItemDto, userId: number): Promise<AgendaItemResponseDto> {
    // 회의 확인
    const meeting = await this.getMeeting(dto.meetingId);
    
    if (
      meeting.agendaDeadline != null &&
      new Date() > new Date(meeting.agendaDeadline)
    ) {
      throw new BadRequestException('안건 제출 마감일이 지났습니다.');
    }

    // 회의록 (선택)
    const minute = dto.minuteId ? await this.getMinute(dto.minuteId) : undefined;
    
    const submittingDepartment = dto.submittingDepartmentId
      ? await this.getDepartment(dto.submittingDepartmentId)
      : undefined;
    
    const createdBy = await this.userRepository.findOne({ where: { id: userId } });
    if (!createdBy) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    const entity = this.agendaRepository.create({
      title: dto.title,
      pageFrom: dto.pageFrom,
      pageTo: dto.pageTo,
      meeting,
      minute,
      submittingDepartment,
      createdBy,
      type: dto.type ?? AgendaType.DIRECT,
      status: dto.status ?? AgendaStatus.DRAFT,
      contentJson: dto.contentJson,
      orderNum: dto.orderNum ?? 0,
    });

    if (dto.handlingDepartmentIds !== undefined) {
      await this.assertValidHandlingDepartmentIds(dto.handlingDepartmentIds);
      entity.handlingDepartmentIds =
        dto.handlingDepartmentIds.length > 0
          ? [...dto.handlingDepartmentIds]
          : null;
    }

    const saved = await this.agendaRepository.save(entity);
    const reloaded = await this.agendaRepository.findOne({
      where: { id: saved.id },
      relations: ['meeting', 'minute', 'submittingDepartment', 'createdBy'],
    });

    return this.agendaItemToDto(reloaded ?? saved);
  }

  async update(
    id: number,
    dto: UpdateAgendaItemDto,
    actorUserId: number,
    role: UserRole,
    actorEmail?: string | null,
  ): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: [
        'meeting',
        'minute',
        'submittingDepartment',
        'createdBy',
        'amendmentOf',
        'amendmentOf.createdBy',
      ],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    const isAdmin = normalizeUserRole(role) === UserRole.ADMIN;
    if (!isAdmin) {
      const ok = await this.isActingAuthor(
        agendaItem,
        actorUserId,
        actorEmail,
      );
      if (!ok) {
        throw new ForbiddenException('본인이 작성한 안건만 수정할 수 있습니다.');
      }
    }

    const isApprovedOriginal =
      agendaItem.status === AgendaStatus.APPROVED && !agendaItem.amendmentOfId;

    const touchesBody =
      dto.title !== undefined ||
      dto.contentJson !== undefined ||
      dto.type !== undefined;

    if (isApprovedOriginal && touchesBody && !isAdmin) {
      throw new ForbiddenException(
        '승인된 원안건 본문은 작성자도 직접 수정할 수 없습니다. 「수정결의」로 제출하거나 관리자에게 요청하세요.',
      );
    }

    if (dto.amendmentReason !== undefined) {
      if (!agendaItem.amendmentOfId) {
        throw new BadRequestException(
          '수정 사유는 수정결의안에서만 변경할 수 있습니다.',
        );
      }
      agendaItem.amendmentReason = dto.amendmentReason || null;
    }

    if (dto.minuteId !== undefined) {
      agendaItem.minute = dto.minuteId ? await this.getMinute(dto.minuteId) : undefined;
    }

    if (dto.submittingDepartmentId !== undefined) {
      agendaItem.submittingDepartment = dto.submittingDepartmentId
        ? await this.getDepartment(dto.submittingDepartmentId)
        : undefined;
    }

    if (dto.title !== undefined && !isApprovedOriginal) {
      agendaItem.title = dto.title;
    }

    if (dto.pageFrom !== undefined) {
      agendaItem.pageFrom = dto.pageFrom;
    }

    if (dto.pageTo !== undefined) {
      agendaItem.pageTo = dto.pageTo;
    }

    if (dto.type !== undefined && !isApprovedOriginal) {
      agendaItem.type = dto.type;
    }

    if (dto.status !== undefined) {
      agendaItem.status = dto.status;
    }

    if (dto.contentJson !== undefined && !isApprovedOriginal) {
      agendaItem.contentJson = dto.contentJson;
    }

    if (dto.orderNum !== undefined) {
      agendaItem.orderNum = dto.orderNum;
    }

    if (dto.handlingDepartmentIds !== undefined) {
      await this.assertValidHandlingDepartmentIds(dto.handlingDepartmentIds);
      agendaItem.handlingDepartmentIds =
        dto.handlingDepartmentIds.length > 0
          ? [...dto.handlingDepartmentIds]
          : null;
    }

    const saved = await this.agendaRepository.save(agendaItem);
    const reloaded = await this.agendaRepository.findOne({
      where: { id: saved.id },
      relations: [...AGENDA_RELOAD_RELATIONS],
    });
    return this.agendaItemToDto(reloaded ?? saved);
  }

  async remove(
    id: number,
    userId: number,
    role: UserRole,
    actorEmail?: string | null,
  ): Promise<void> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['createdBy'],
      relationLoadStrategy: 'query',
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    if (agendaItem.status === AgendaStatus.APPROVED) {
      throw new BadRequestException('승인된 안건은 삭제할 수 없습니다.');
    }

    const uid = Number(userId);
    const isAdmin = normalizeUserRole(role) === UserRole.ADMIN;
    const isOwner = await this.isActingAuthor(agendaItem, uid, actorEmail);

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('본인이 작성한 안건만 삭제할 수 있습니다.');
    }

    if (!isAdmin) {
      const allowed = new Set<AgendaStatus>([
        AgendaStatus.DRAFT,
        AgendaStatus.CHANGES_REQUESTED,
        AgendaStatus.REJECTED,
      ]);
      if (!allowed.has(agendaItem.status)) {
        throw new BadRequestException('이 상태의 안건은 삭제할 수 없습니다.');
      }
    }

    if (agendaItem.pdfPath) {
      const filePath = path.join(process.cwd(), agendaItem.pdfPath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await this.agendaRepository.remove(agendaItem);
  }

  // 안건 상태 변경
  async updateStatus(id: number, status: AgendaStatus): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['minute', 'submittingDepartment', 'createdBy'],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    agendaItem.status = status;
    const saved = await this.agendaRepository.save(agendaItem);
    return this.agendaItemToDto(saved);
  }

  // 안건 PDF 경로 저장
  async savePdfPath(id: number, pdfPath: string): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['minute', 'submittingDepartment', 'createdBy'],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    agendaItem.pdfPath = pdfPath;
    const saved = await this.agendaRepository.save(agendaItem);
    return this.agendaItemToDto(saved);
  }

  private async getMinute(id: number): Promise<MinuteEntity> {
    const minute = await this.minuteRepository.findOne({
      where: { id },
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    return minute;
  }

  private async getDepartment(id: number): Promise<DepartmentEntity> {
    const department = await this.departmentRepository.findOne({
      where: { id },
    });

    if (!department) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    return department;
  }

  private async getMeeting(id: number): Promise<MeetingEntity> {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    return meeting;
  }

  private async assertValidHandlingDepartmentIds(ids: number[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const departments = await this.departmentRepository.findBy({
      id: In(ids),
    });
    if (departments.length !== ids.length) {
      throw new BadRequestException(
        '존재하지 않는 담당 부서가 포함되어 있습니다.',
      );
    }
  }

  /** createdBy 조인 누락·캐시 이슈 대비: FK 컬럼으로 작성자 id 확정 */
  private normEmail(e: string | null | undefined): string | null {
    if (e == null || typeof e !== 'string') return null;
    const t = e.trim().toLowerCase();
    return t.length ? t : null;
  }

  /** JWT userId와 DB createdById 불일치 시 작성자 이메일로 동일인 여부 확인 */
  private async isActingAuthor(
    agendaItem: AgendaItemEntity,
    actorUserId: number,
    actorEmail?: string | null,
  ): Promise<boolean> {
    const uid = Number(actorUserId);
    const ownerId = await this.resolveCreatedByUserId(agendaItem);
    if (ownerId != null && ownerId === uid) {
      return true;
    }

    const actorMails = new Set<string>();
    const fromJwt = this.normEmail(actorEmail);
    if (fromJwt) actorMails.add(fromJwt);
    if (Number.isFinite(uid) && uid >= 1) {
      const actorRow = await this.userRepository.findOne({
        where: { id: uid },
        select: ['id', 'email'],
      });
      const fromDb = this.normEmail(actorRow?.email);
      if (fromDb) actorMails.add(fromDb);
    }
    if (actorMails.size === 0) {
      return false;
    }

    const ownerFromRel = this.normEmail(agendaItem.createdBy?.email);
    if (ownerFromRel && actorMails.has(ownerFromRel)) {
      return true;
    }

    if (ownerId != null) {
      const owner = await this.userRepository.findOne({
        where: { id: ownerId },
        select: ['id', 'email'],
      });
      const ownerMail = this.normEmail(owner?.email);
      if (ownerMail && actorMails.has(ownerMail)) {
        return true;
      }
    }
    return false;
  }

  private async resolveCreatedByUserId(agendaItem: AgendaItemEntity): Promise<number | null> {
    if (agendaItem.createdBy?.id != null) {
      return Number(agendaItem.createdBy.id);
    }
    const rel = this.agendaRepository.metadata.relations.find(
      (r) => r.propertyName === 'createdBy',
    );
    const col = rel?.joinColumns[0]?.databaseName ?? 'createdById';
    const raw = await this.agendaRepository
      .createQueryBuilder('a')
      .select(`a.${col}`, 'cbid')
      .where('a.id = :id', { id: agendaItem.id })
      .getRawOne<Record<string, unknown>>();
    if (raw) {
      const v = raw.cbid ?? raw[`a_${col}`] ?? Object.values(raw)[0];
      if (v != null && v !== '') {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 1) return n;
      }
    }

    try {
      const rows = await this.agendaRepository.manager.query<
        { createdById?: number | string }[]
      >(
        'SELECT `createdById` AS `createdById` FROM `agenda_items` WHERE `id` = ? LIMIT 1',
        [agendaItem.id],
      );
      const row = Array.isArray(rows) ? rows[0] : null;
      if (row?.createdById != null && row.createdById !== '') {
        const n = Number(row.createdById);
        return Number.isFinite(n) && n >= 1 ? n : null;
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  // 안건 제출
  async submit(
    id: number,
    userId: number,
    role: UserRole,
    actorEmail?: string | null,
  ): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['meeting', 'minute', 'submittingDepartment', 'createdBy'],
      relationLoadStrategy: 'query',
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    const uid = Number(userId);
    if (!Number.isFinite(uid) || uid < 1) {
      throw new ForbiddenException('로그인 사용자 정보를 확인할 수 없습니다.');
    }

    const isAdmin = normalizeUserRole(role) === UserRole.ADMIN;
    const isAuthor = await this.isActingAuthor(agendaItem, uid, actorEmail);

    if (!isAuthor && !isAdmin) {
      throw new ForbiddenException('본인이 작성한 안건만 제출할 수 있습니다.');
    }

    // DRAFT 상태만 제출 가능
    if (agendaItem.status !== AgendaStatus.DRAFT) {
      throw new BadRequestException('임시저장 상태의 안건만 제출할 수 있습니다.');
    }

    // 수정결의안은 마감 후에도 제출 허용 (원안건은 이미 승인됨)
    if (!agendaItem.amendmentOfId) {
      const deadline = agendaItem.meeting.agendaDeadline;
      if (deadline != null && new Date() > new Date(deadline)) {
        throw new BadRequestException('안건 제출 마감일이 지났습니다.');
      }
    }

    agendaItem.status = AgendaStatus.SUBMITTED;
    agendaItem.submittedAt = new Date();
    const saved = await this.agendaRepository.save(agendaItem);
    return this.agendaItemToDto(saved);
  }

  // 관리자 검토 (승인/반려/수정요청)
  async review(id: number, dto: ReviewAgendaDto): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['meeting', 'minute', 'submittingDepartment', 'createdBy'],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    // SUBMITTED 상태만 검토 가능
    if (agendaItem.status !== AgendaStatus.SUBMITTED) {
      throw new BadRequestException('제출된 안건만 검토할 수 있습니다.');
    }

    agendaItem.status = dto.status;
    agendaItem.rejectionReason = dto.rejectionReason;
    
    if (dto.status === AgendaStatus.APPROVED) {
      agendaItem.approvedAt = new Date();
    }

    const saved = await this.agendaRepository.save(agendaItem);
    return this.agendaItemToDto(saved);
  }

  // 안건 의결 결과 기록
  async recordVote(id: number, dto: VoteResultDto): Promise<AgendaItemResponseDto> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['meeting', 'minute', 'submittingDepartment', 'createdBy'],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    // 승인된 안건만 의결 가능
    if (agendaItem.status !== AgendaStatus.APPROVED) {
      throw new BadRequestException('승인된 안건만 의결할 수 있습니다.');
    }

    // 회의가 진행 중인지 확인
    if (agendaItem.meeting.status !== 'in_progress') {
      throw new BadRequestException('진행 중인 회의의 안건만 의결할 수 있습니다.');
    }

    // 의결 결과 저장
    agendaItem.voteApproved = dto.approved;
    agendaItem.voteRejected = dto.rejected;
    agendaItem.voteAbstained = dto.abstained;
    agendaItem.voteNote = dto.note;
    agendaItem.votedAt = new Date();

    const saved = await this.agendaRepository.save(agendaItem);
    return this.agendaItemToDto(saved);
  }

  // PDF 생성
  async generatePdf(id: number): Promise<{ buffer: Buffer; filename: string }> {
    const agendaItem = await this.agendaRepository.findOne({
      where: { id },
      relations: ['meeting'],
    });

    if (!agendaItem) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    if (!agendaItem.contentJson) {
      throw new BadRequestException('안건 내용이 없습니다.');
    }

    const buffer = await this.pdfService.generateAgendaPdf(
      agendaItem.title,
      agendaItem.contentJson,
    );

    const filename = `${agendaItem.title.replace(/[^a-zA-Z0-9가-힣]/g, '_')}.pdf`;

    return { buffer, filename };
  }

  async findMyDraftAmendment(
    originalAgendaId: number,
    userId: number,
  ): Promise<{ id: number | null }> {
    const draft = await this.agendaRepository.findOne({
      where: {
        amendmentOfId: originalAgendaId,
        createdBy: { id: userId },
        status: AgendaStatus.DRAFT,
      },
      order: { id: 'DESC' },
    });
    return { id: draft?.id ?? null };
  }

  async createOrResumeAmendment(
    originalAgendaId: number,
    userId: number,
    role: UserRole,
    dto?: CreateAmendmentDto,
    actorEmail?: string | null,
  ): Promise<AgendaItemResponseDto> {
    const original = await this.agendaRepository.findOne({
      where: { id: originalAgendaId },
      relations: [
        'meeting',
        'minute',
        'submittingDepartment',
        'createdBy',
      ],
    });

    if (!original) {
      throw new NotFoundException('원안건을 찾을 수 없습니다.');
    }

    if (original.amendmentOfId) {
      throw new BadRequestException('수정결의안을 다시 원안으로 삼을 수 없습니다.');
    }

    if (original.status !== AgendaStatus.APPROVED) {
      throw new BadRequestException('승인된 안건에만 수정결의를 작성할 수 있습니다.');
    }

    if (original.type !== AgendaType.DIRECT || !original.contentJson) {
      throw new BadRequestException('직접작성 안건만 수정결의를 작성할 수 있습니다.');
    }

    const isAdmin = normalizeUserRole(role) === UserRole.ADMIN;
    const isAuthor = await this.isActingAuthor(
      original,
      userId,
      actorEmail,
    );
    if (!isAdmin && !isAuthor) {
      throw new ForbiddenException('작성자 또는 관리자만 수정결의를 작성할 수 있습니다.');
    }

    const existingDraft = await this.agendaRepository.findOne({
      where: {
        amendmentOfId: originalAgendaId,
        createdBy: { id: userId },
        status: AgendaStatus.DRAFT,
      },
      order: { id: 'DESC' },
      relations: [
        'meeting',
        'minute',
        'submittingDepartment',
        'createdBy',
        'amendmentOf',
      ],
    });

    if (existingDraft) {
      return this.agendaItemToDto(existingDraft);
    }

    const raw = await this.agendaRepository
      .createQueryBuilder('a')
      .select('MAX(a.amendmentSequence)', 'max')
      .where('a.amendmentOfId = :id', { id: originalAgendaId })
      .getRawOne();
    const nextSeq = (raw?.max != null ? Number(raw.max) : 0) + 1;

    const author = await this.userRepository.findOne({ where: { id: userId } });
    if (!author) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    const contentJson = original.contentJson
      ? (JSON.parse(JSON.stringify(original.contentJson)) as typeof original.contentJson)
      : undefined;

    const entity = this.agendaRepository.create({
      meeting: original.meeting,
      minute: original.minute,
      submittingDepartment: original.submittingDepartment,
      handlingDepartmentIds: original.handlingDepartmentIds?.length
        ? [...original.handlingDepartmentIds]
        : null,
      createdBy: author,
      title: `수정결의(${original.title})`,
      pageFrom: original.pageFrom,
      pageTo: original.pageTo,
      type: AgendaType.DIRECT,
      status: AgendaStatus.DRAFT,
      contentJson,
      orderNum: original.orderNum,
      amendmentOf: original,
      amendmentSequence: nextSeq,
      amendmentReason: dto?.amendmentReason ?? null,
    });

    const saved = await this.agendaRepository.save(entity);
    const reloaded = await this.agendaRepository.findOne({
      where: { id: saved.id },
      relations: [...AGENDA_RELOAD_RELATIONS],
    });
    return this.agendaItemToDto(reloaded ?? saved);
  }

  async generateAmendmentPdf(
    amendmentId: number,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const amendment = await this.agendaRepository.findOne({
      where: { id: amendmentId },
      relations: ['meeting', 'amendmentOf'],
    });

    if (!amendment) {
      throw new NotFoundException('안건을 찾을 수 없습니다.');
    }

    if (!amendment.amendmentOfId || !amendment.amendmentOf) {
      throw new BadRequestException('수정결의안만 이 형식의 PDF를 생성할 수 있습니다.');
    }

    const original = await this.agendaRepository.findOne({
      where: { id: amendment.amendmentOfId },
    });

    if (!original?.contentJson || !amendment.contentJson) {
      throw new BadRequestException('원안 또는 수정안 내용이 없습니다.');
    }

    const buffer = await this.pdfService.generateAmendmentResolutionPdf({
      amendmentTitle: amendment.title,
      originalTitle: original.title,
      originalId: original.id,
      amendmentId: amendment.id,
      amendmentSequence: amendment.amendmentSequence,
      reason: amendment.amendmentReason,
      updatedAt: amendment.updatedAt,
      originalContent: original.contentJson,
      revisedContent: amendment.contentJson,
    });

    const safe = amendment.title.replace(/[^a-zA-Z0-9가-힣]/g, '_');
    const filename = `${safe}_수정결의.pdf`;

    return { buffer, filename };
  }
}

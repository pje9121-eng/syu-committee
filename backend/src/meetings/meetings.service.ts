import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { 
  MeetingEntity, 
  MeetingParticipantEntity, 
  UserEntity, 
  CommitteeEntity,
  MinuteEntity,
  AgendaItemEntity,
} from '../database/entities';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { MeetingResponseDto, MeetingParticipantResponseDto } from './dto/meeting-response.dto';
import { plainToInstance } from 'class-transformer';
import { UserRole, MeetingStatus, MinuteStatus } from '../common/enums';
import { PdfService } from '../pdf/pdf.service';

@Injectable()
export class MeetingsService {
  constructor(
    @InjectRepository(MeetingEntity)
    private readonly meetingRepository: Repository<MeetingEntity>,
    @InjectRepository(MeetingParticipantEntity)
    private readonly participantRepository: Repository<MeetingParticipantEntity>,
    @InjectRepository(CommitteeEntity)
    private readonly committeeRepository: Repository<CommitteeEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepository: Repository<AgendaItemEntity>,
    private readonly pdfService: PdfService,
  ) {}

  async create(dto: CreateMeetingDto, creatorId: number): Promise<MeetingResponseDto> {
    const committee = await this.committeeRepository.findOne({
      where: { id: dto.committeeId },
    });
    if (!committee) {
      throw new NotFoundException(`위원회를 찾을 수 없습니다. (ID: ${dto.committeeId})`);
    }

    const wantsOpen = dto.initialStatus === 'open';
    if (wantsOpen && !committee.isActive) {
      throw new BadRequestException(
        '비활성 위원회는 회의를 개설할 수 없습니다. 초안 저장을 이용하거나 위원회를 활성화한 뒤 다시 시도해 주세요.',
      );
    }

    const status = wantsOpen ? MeetingStatus.OPEN : MeetingStatus.DRAFT;

    if (dto.participants?.length) {
      const userIds = dto.participants.map((p) => p.userId);
      const users = await this.userRepository.find({
        where: { id: In(userIds) },
      });
      if (users.length !== userIds.length) {
        throw new BadRequestException('일부 사용자를 찾을 수 없습니다.');
      }
    }

    const creator = await this.userRepository.findOne({ where: { id: creatorId } });
    if (!creator) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    const meeting = this.meetingRepository.create({
      title: dto.title,
      committee,
      scheduledAt: dto.scheduledAt ?? null,
      location: dto.location,
      zoomLink: dto.zoomLink,
      agendaDeadline: dto.agendaDeadline ?? null,
      description: dto.description,
      status,
      createdBy: creator,
    });

    await this.meetingRepository.save(meeting);

    if (dto.participants?.length) {
      const participants = dto.participants.map((p) =>
        this.participantRepository.create({
          meeting,
          user: { id: p.userId } as UserEntity,
          role: p.role,
        }),
      );
      await this.participantRepository.save(participants);
    }

    return this.findOne(meeting.id);
  }

  async findAll(userId: number, userRole: UserRole): Promise<MeetingResponseDto[]> {
    let meetings: MeetingEntity[];

    if (userRole === UserRole.ADMIN) {
      // 관리자: 모든 회의 조회
      meetings = await this.meetingRepository.find({
        relations: ['committee', 'createdBy', 'participants', 'participants.user'],
        order: { scheduledAt: 'DESC' },
      });
    } else if (userRole === UserRole.COMMITTEE_MEMBER) {
      // 위원: 참석자로 등록된 회의 조회
      const participations = await this.participantRepository.find({
        where: { user: { id: userId } },
        relations: ['meeting', 'meeting.committee', 'meeting.createdBy', 'meeting.participants', 'meeting.participants.user'],
      });
      meetings = participations.map((p) => p.meeting);
    } else {
      // USER: 안건 제출 가능한 회의 (open, draft) + 본인이 생성한 회의
      // 사용자가 안건을 제출할 수 있도록 관련 회의를 모두 표시
      const qb = this.meetingRepository.createQueryBuilder('meeting')
        .leftJoinAndSelect('meeting.committee', 'committee')
        .leftJoinAndSelect('meeting.createdBy', 'createdBy')
        .leftJoinAndSelect('meeting.participants', 'participants')
        .leftJoinAndSelect('participants.user', 'participantUser')
        .where('meeting.createdById = :userId', { userId })
        .orWhere('meeting.status IN (:...openStatuses)', { 
          openStatuses: [MeetingStatus.OPEN, MeetingStatus.DRAFT] 
        })
        .orderBy('meeting.scheduledAt', 'DESC');
      
      meetings = await qb.getMany();
    }

    return meetings.map((m) => this.toResponseDto(m));
  }

  async findOne(id: number): Promise<MeetingResponseDto> {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
      relations: ['committee', 'createdBy', 'participants', 'participants.user'],
    });

    if (!meeting) {
      throw new NotFoundException(`회의를 찾을 수 없습니다. (ID: ${id})`);
    }

    return this.toResponseDto(meeting);
  }

  async update(id: number, dto: UpdateMeetingDto, userId: number, userRole: UserRole): Promise<MeetingResponseDto> {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
      relations: ['createdBy', 'participants'],
    });

    if (!meeting) {
      throw new NotFoundException(`회의를 찾을 수 없습니다. (ID: ${id})`);
    }

    // 권한 확인: 관리자 또는 생성자만 수정 가능
    if (userRole !== UserRole.ADMIN && meeting.createdBy.id !== userId) {
      throw new ForbiddenException('회의를 수정할 권한이 없습니다.');
    }

    // 기본 정보 업데이트
    if (dto.title !== undefined) meeting.title = dto.title;
    if (dto.scheduledAt !== undefined) meeting.scheduledAt = dto.scheduledAt;
    if (dto.location !== undefined) meeting.location = dto.location;
    if (dto.zoomLink !== undefined) meeting.zoomLink = dto.zoomLink;
    if (dto.agendaDeadline !== undefined) meeting.agendaDeadline = dto.agendaDeadline;
    if (dto.description !== undefined) meeting.description = dto.description;
    if (dto.status !== undefined) meeting.status = dto.status;

    await this.meetingRepository.save(meeting);

    // 참석자 업데이트 (전체 교체)
    if (dto.participants) {
      // 기존 참석자 삭제
      await this.participantRepository.delete({ meeting: { id } });

      // 새 참석자 추가
      const newParticipants = dto.participants.map((p) =>
        this.participantRepository.create({
          meeting: { id } as MeetingEntity,
          user: { id: p.userId } as UserEntity,
          role: p.role,
        }),
      );
      await this.participantRepository.save(newParticipants);
    }

    return this.findOne(id);
  }

  async remove(id: number, userId: number, userRole: UserRole): Promise<void> {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
      relations: ['createdBy'],
    });

    if (!meeting) {
      throw new NotFoundException(`회의를 찾을 수 없습니다. (ID: ${id})`);
    }

    // 권한 확인: 관리자 또는 생성자만 삭제 가능
    if (userRole !== UserRole.ADMIN && meeting.createdBy.id !== userId) {
      throw new ForbiddenException('회의를 삭제할 권한이 없습니다.');
    }

    // 회의 삭제 (참석자는 CASCADE로 자동 삭제)
    await this.meetingRepository.remove(meeting);
  }

  async removeAllMeetings(userRole: UserRole): Promise<{ message: string; deleted: number }> {
    if (userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('관리자만 전체 삭제를 수행할 수 있습니다.');
    }

    const result = await this.meetingRepository
      .createQueryBuilder()
      .delete()
      .from(MeetingEntity)
      .execute();

    const deleted = result.affected ?? 0;
    return { message: '모든 회의가 삭제되었습니다.', deleted };
  }

  private toResponseDto(meeting: MeetingEntity): MeetingResponseDto {
    const participants = meeting.participants?.map((p) =>
      plainToInstance(MeetingParticipantResponseDto, {
        id: p.id,
        userId: p.user.id,
        userName: p.user.name,
        userEmail: p.user.email,
        role: p.role,
        attendanceStatus: p.attendanceStatus,
        comment: p.comment,
      }, { excludeExtraneousValues: true }),
    );

    return plainToInstance(MeetingResponseDto, {
      id: meeting.id,
      title: meeting.title,
      committeeId: meeting.committee.id,
      committeeName: meeting.committee.name,
      scheduledAt: meeting.scheduledAt,
      location: meeting.location,
      zoomLink: meeting.zoomLink,
      agendaDeadline: meeting.agendaDeadline,
      status: meeting.status,
      createdById: meeting.createdBy.id,
      createdByName: meeting.createdBy.name,
      description: meeting.description,
      participants,
      createdAt: meeting.createdAt,
      updatedAt: meeting.updatedAt,
    }, { excludeExtraneousValues: true });
  }

  // 참석 응답 업데이트
  async updateAttendance(
    meetingId: number,
    userId: number,
    dto: UpdateAttendanceDto,
  ): Promise<MeetingResponseDto> {
    // 참석자 레코드 확인
    const participation = await this.participantRepository.findOne({
      where: {
        meeting: { id: meetingId },
        user: { id: userId },
      },
      relations: ['meeting', 'user'],
    });

    if (!participation) {
      throw new NotFoundException('해당 회의의 참석자가 아닙니다.');
    }

    // 응답 업데이트
    participation.attendanceStatus = dto.attendanceStatus;
    participation.comment = dto.comment;
    await this.participantRepository.save(participation);

    return this.findOne(meetingId);
  }

  // 회의 시작
  async startMeeting(
    meetingId: number,
    userId: number,
    userRole: UserRole,
  ): Promise<MeetingResponseDto> {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      relations: ['createdBy', 'committee'],
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    // 권한 확인: ADMIN이거나 회의 생성자
    if (userRole !== UserRole.ADMIN && meeting.createdBy.id !== userId) {
      throw new ForbiddenException('회의를 시작할 권한이 없습니다.');
    }

    // 상태 확인
    if (meeting.status !== MeetingStatus.OPEN && meeting.status !== MeetingStatus.DRAFT) {
      throw new BadRequestException(
        `회의를 시작할 수 없는 상태입니다. 현재 상태: ${meeting.status}`,
      );
    }

    // 회의 시작
    meeting.status = MeetingStatus.IN_PROGRESS;
    await this.meetingRepository.save(meeting);

    return this.findOne(meetingId);
  }

  // 회의 종료
  async closeMeeting(
    meetingId: number,
    userId: number,
    userRole: UserRole,
  ): Promise<MeetingResponseDto> {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      relations: ['createdBy', 'committee'],
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    // 권한 확인: ADMIN이거나 회의 생성자
    if (userRole !== UserRole.ADMIN && meeting.createdBy.id !== userId) {
      throw new ForbiddenException('회의를 종료할 권한이 없습니다.');
    }

    // 상태 확인
    if (meeting.status !== MeetingStatus.IN_PROGRESS) {
      throw new BadRequestException(
        `진행 중인 회의만 종료할 수 있습니다. 현재 상태: ${meeting.status}`,
      );
    }

    // 회의 종료
    meeting.status = MeetingStatus.COMPLETED;
    await this.meetingRepository.save(meeting);

    return this.findOne(meetingId);
  }

  // 회의록 자동 생성
  async generateMinutes(
    meetingId: number,
    userId: number,
  ): Promise<{ message: string; minuteId: number }> {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      relations: ['committee', 'createdBy'],
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    // 회의가 완료되었는지 확인
    if (meeting.status !== MeetingStatus.COMPLETED) {
      throw new BadRequestException('완료된 회의만 회의록을 생성할 수 있습니다.');
    }

    // 이미 회의록이 있는지 확인
    const existingMinute = await this.minuteRepository.findOne({
      where: { meeting: { id: meetingId } },
    });

    if (existingMinute) {
      throw new BadRequestException('이미 회의록이 생성되었습니다.');
    }

    // 회의 안건 조회 (승인된 안건만)
    const agendas = await this.agendaRepository.find({
      where: { meeting: { id: meetingId } },
      relations: ['createdBy'],
      order: { orderNum: 'ASC' },
    });

    // 사용자 조회
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    const meetingDate = meeting.scheduledAt
      ? new Date(meeting.scheduledAt)
      : new Date(meeting.createdAt);
    const title = `${meeting.committee.name} 회의록 - ${meetingDate.toLocaleDateString('ko-KR')}`;
    const meetingDateStr = meetingDate.toISOString().split('T')[0]; // YYYY-MM-DD 형식

    // 회의록 생성 (PDF는 나중에 생성하도록 임시 경로 지정)
    const minute = this.minuteRepository.create({
      title,
      meeting,
      committee: meeting.committee,
      meetingDate: meetingDateStr,
      pdfPath: `/minutes/generated-${meetingId}.pdf`, // 임시 경로
      uploadedBy: user,
      status: MinuteStatus.UPLOADED,
    });

    const savedMinute: MinuteEntity = await this.minuteRepository.save(minute);

    // 안건을 회의록에 연결
    for (const agenda of agendas) {
      agenda.minute = savedMinute;
      await this.agendaRepository.save(agenda);
    }

    return {
      message: '회의록이 생성되었습니다.',
      minuteId: savedMinute.id,
    };
  }

  // 안건 통합 PDF 생성
  async generateCombinedAgendaPdf(meetingId: number): Promise<{ buffer: Buffer; filename: string }> {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      relations: ['committee'],
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    // 안건 조회
    const agendas = await this.agendaRepository.find({
      where: { meeting: { id: meetingId } },
      relations: ['createdBy', 'submittingDepartment'],
      order: { orderNum: 'ASC' },
    });

    if (agendas.length === 0) {
      throw new NotFoundException('이 회의에 등록된 안건이 없습니다.');
    }

    const meetingDate = meeting.scheduledAt
      ? new Date(meeting.scheduledAt)
      : new Date(meeting.createdAt);
    const agendasData = agendas.map((agenda) => ({
      title: agenda.title,
      content: agenda.contentJson || { blocks: [] },
      department: agenda.submittingDepartment?.name || undefined,
      submittedBy: agenda.createdBy?.name || undefined,
      voteResult: agenda.votedAt
        ? {
            approved: agenda.voteApproved,
            rejected: agenda.voteRejected,
            abstained: agenda.voteAbstained,
            note: agenda.voteNote || undefined,
          }
        : undefined,
    }));

    const buffer = await this.pdfService.generateCombinedAgendaPdf({
      committeeName: meeting.committee?.name || '위원회',
      meetingTitle: meeting.title,
      meetingDate: meetingDate.toLocaleDateString('ko-KR'),
      location: meeting.location || '미정',
      agendas: agendasData,
    });

    const filename = `${meeting.committee?.name || '회의'}_안건자료_${meetingDate.toISOString().split('T')[0]}.pdf`;

    return { buffer, filename };
  }

  // 회의록 PDF 생성
  async generateMinutesPdf(meetingId: number): Promise<{ buffer: Buffer; filename: string }> {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      relations: ['committee', 'participants', 'participants.user'],
    });

    if (!meeting) {
      throw new NotFoundException('회의를 찾을 수 없습니다.');
    }

    // 안건 조회
    const agendas = await this.agendaRepository.find({
      where: { meeting: { id: meetingId } },
      relations: ['createdBy', 'submittingDepartment'],
      order: { orderNum: 'ASC' },
    });

    const meetingDate = meeting.scheduledAt
      ? new Date(meeting.scheduledAt)
      : new Date(meeting.createdAt);
    const title = meeting.title || `${meeting.committee.name} 회의록`;

    const roleMap: Record<string, string> = {
      chair: '의장',
      member: '위원',
      observer: '참관',
    };

    const participants = (meeting.participants || []).map((p) => ({
      name: p.user?.name || '알 수 없음',
      role: roleMap[p.role] || p.role,
      department: p.user?.department?.name || undefined,
    }));

    const agendasData = agendas.map((agenda) => ({
      title: agenda.title,
      content: agenda.contentJson || { blocks: [] },
      department: agenda.submittingDepartment?.name || undefined,
      submittedBy: agenda.createdBy?.name || undefined,
      voteResult: agenda.votedAt
        ? {
            approved: agenda.voteApproved,
            rejected: agenda.voteRejected,
            abstained: agenda.voteAbstained,
            note: agenda.voteNote || undefined,
          }
        : undefined,
    }));

    const buffer = await this.pdfService.generateMinutesPdf({
      title,
      committeeName: meeting.committee?.name || '위원회',
      meetingDate: meetingDate.toLocaleDateString('ko-KR'),
      location: meeting.location || '미정',
      participants,
      agendas: agendasData,
    });

    const filename = `${meeting.committee?.name || '위원회'}_회의록_${meetingDate.toISOString().split('T')[0]}.pdf`;

    return { buffer, filename };
  }
}

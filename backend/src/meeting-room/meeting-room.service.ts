import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { batchResolveHandlingDepartmentEntities } from '../common/utils/agenda-handling-departments.util';
import {
  MeetingEntity,
  MeetingParticipantEntity,
  AgendaItemEntity,
  AgendaVoteEntity,
  MeetingChatMessageEntity,
  UserEntity,
  DepartmentEntity,
} from '../database/entities';
import { MeetingStatus, AgendaStatus, VoteChoice, UserRole } from '../common/enums';
import { CastVoteDto } from './dto/cast-vote.dto';
import { SendChatDto } from './dto/send-chat.dto';

@Injectable()
export class MeetingRoomService {
  constructor(
    @InjectRepository(MeetingEntity)
    private readonly meetingRepo: Repository<MeetingEntity>,
    @InjectRepository(MeetingParticipantEntity)
    private readonly participantRepo: Repository<MeetingParticipantEntity>,
    @InjectRepository(AgendaItemEntity)
    private readonly agendaRepo: Repository<AgendaItemEntity>,
    @InjectRepository(AgendaVoteEntity)
    private readonly voteRepo: Repository<AgendaVoteEntity>,
    @InjectRepository(MeetingChatMessageEntity)
    private readonly chatRepo: Repository<MeetingChatMessageEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepo: Repository<DepartmentEntity>,
  ) {}

  // ─── 회의방 데이터 조회 ────────────────────
  async getRoomData(meetingId: number, userId: number) {
    const meeting = await this.meetingRepo.findOne({
      where: { id: meetingId },
      relations: ['committee', 'createdBy', 'participants', 'participants.user'],
    });
    if (!meeting) throw new NotFoundException('회의를 찾을 수 없습니다.');

    // 안건 목록 (제출완료/승인된 안건)
    const agendas = await this.agendaRepo.find({
      where: { meeting: { id: meetingId } },
      relations: ['createdBy', 'submittingDepartment'],
      order: { orderNum: 'ASC' },
    });

    const handlingDeptMap = await batchResolveHandlingDepartmentEntities(
      this.departmentRepo,
      agendas,
    );

    // 본인 투표 현황
    const myVotes = await this.voteRepo.find({
      where: { meeting: { id: meetingId }, user: { id: userId } },
      relations: ['agenda'],
    });

    // 안건별 투표 집계
    const voteSummaries = await this.getVoteSummaries(meetingId);

    // 최근 채팅 (최신 100개)
    const chatMessages = await this.chatRepo.find({
      where: { meeting: { id: meetingId } },
      relations: ['user'],
      order: { createdAt: 'ASC' },
      take: 100,
    });

    return {
      meeting: {
        id: meeting.id,
        title: meeting.title,
        committeeName: meeting.committee?.name,
        committeeId: meeting.committee?.id,
        scheduledAt: meeting.scheduledAt,
        location: meeting.location,
        zoomLink: meeting.zoomLink,
        agendaDeadline: meeting.agendaDeadline,
        status: meeting.status,
        description: meeting.description,
        createdById: meeting.createdBy?.id,
        createdByName: meeting.createdBy?.name,
      },
      participants: meeting.participants?.map((p) => ({
        id: p.id,
        userId: p.user?.id,
        userName: p.user?.name,
        userEmail: p.user?.email,
        role: p.role,
        attendanceStatus: p.attendanceStatus,
        comment: p.comment,
      })) || [],
      agendas: agendas.map((a) => ({
        id: a.id,
        title: a.title,
        handlingDepartments: (handlingDeptMap.get(a.id) ?? []).map((d) => ({
          id: d.id,
          name: d.name,
          code: d.code ?? null,
        })),
        status: a.status,
        orderNum: a.orderNum,
        type: a.type,
        pdfPath: a.pdfPath,
        contentJson: a.contentJson,
        voteApproved: a.voteApproved,
        voteRejected: a.voteRejected,
        voteAbstained: a.voteAbstained,
        voteNote: a.voteNote,
        votedAt: a.votedAt,
        departmentName: a.submittingDepartment?.name,
        createdByName: a.createdBy?.name,
      })),
      myVotes: myVotes.map((v) => ({
        agendaId: v.agenda?.id,
        choice: v.choice,
        votedAt: v.votedAt,
      })),
      voteSummaries,
      chatMessages: chatMessages.map((c) => ({
        id: c.id,
        userId: c.user?.id,
        userName: c.user?.name,
        message: c.isDeleted ? '[삭제된 메시지]' : c.message,
        isDeleted: c.isDeleted,
        createdAt: c.createdAt,
      })),
    };
  }

  // ─── 투표 집계 ────────────────────
  private async getVoteSummaries(meetingId: number) {
    const votes = await this.voteRepo.find({
      where: { meeting: { id: meetingId } },
      relations: ['agenda'],
    });

    const summaries: Record<number, { approve: number; reject: number; abstain: number; total: number }> = {};
    for (const v of votes) {
      const aid = v.agenda?.id;
      if (!aid) continue;
      if (!summaries[aid]) summaries[aid] = { approve: 0, reject: 0, abstain: 0, total: 0 };
      summaries[aid][v.choice]++;
      summaries[aid].total++;
    }
    return summaries;
  }

  // ─── 개별 투표 ────────────────────
  async castVote(meetingId: number, userId: number, dto: CastVoteDto) {
    const meeting = await this.meetingRepo.findOne({ where: { id: meetingId } });
    if (!meeting) throw new NotFoundException('회의를 찾을 수 없습니다.');

    if (meeting.status !== MeetingStatus.IN_PROGRESS) {
      throw new BadRequestException('진행 중인 회의에서만 투표할 수 있습니다.');
    }

    const agenda = await this.agendaRepo.findOne({
      where: { id: dto.agendaId, meeting: { id: meetingId } },
    });
    if (!agenda) throw new NotFoundException('해당 안건을 찾을 수 없습니다.');

    // 이미 투표했는지 확인 → upsert
    let vote = await this.voteRepo.findOne({
      where: { agenda: { id: dto.agendaId }, user: { id: userId } },
    });

    if (vote) {
      vote.choice = dto.choice;
      vote.votedAt = new Date();
    } else {
      vote = this.voteRepo.create({
        meeting: { id: meetingId } as MeetingEntity,
        agenda: { id: dto.agendaId } as AgendaItemEntity,
        user: { id: userId } as UserEntity,
        choice: dto.choice,
        votedAt: new Date(),
      });
    }

    await this.voteRepo.save(vote);

    // 집계 업데이트 (AgendaItemEntity에도 반영)
    await this.syncAgendaVoteCounts(dto.agendaId);

    return { message: '투표가 기록되었습니다.', choice: dto.choice };
  }

  // AgendaItem의 집계 필드 동기화
  private async syncAgendaVoteCounts(agendaId: number) {
    const counts = await this.voteRepo
      .createQueryBuilder('v')
      .select('v.choice', 'choice')
      .addSelect('COUNT(*)', 'cnt')
      .where('v.agendaId = :agendaId', { agendaId })
      .groupBy('v.choice')
      .getRawMany();

    const agenda = await this.agendaRepo.findOne({ where: { id: agendaId } });
    if (!agenda) return;

    agenda.voteApproved = 0;
    agenda.voteRejected = 0;
    agenda.voteAbstained = 0;

    for (const c of counts) {
      if (c.choice === VoteChoice.APPROVE) agenda.voteApproved = parseInt(c.cnt, 10);
      if (c.choice === VoteChoice.REJECT) agenda.voteRejected = parseInt(c.cnt, 10);
      if (c.choice === VoteChoice.ABSTAIN) agenda.voteAbstained = parseInt(c.cnt, 10);
    }

    const total = agenda.voteApproved + agenda.voteRejected + agenda.voteAbstained;
    if (total > 0 && !agenda.votedAt) {
      agenda.votedAt = new Date();
    }

    await this.agendaRepo.save(agenda);
  }

  // ─── 투표 마감/재개 (관리자) ────────────────────
  async toggleVoteLock(meetingId: number, agendaId: number, lock: boolean) {
    const agenda = await this.agendaRepo.findOne({
      where: { id: agendaId, meeting: { id: meetingId } },
    });
    if (!agenda) throw new NotFoundException('안건을 찾을 수 없습니다.');

    agenda.voteNote = lock
      ? (agenda.voteNote || '') + ' [투표 마감]'
      : (agenda.voteNote || '').replace(' [투표 마감]', '');
    if (lock) agenda.votedAt = new Date();

    await this.agendaRepo.save(agenda);
    return { message: lock ? '투표가 마감되었습니다.' : '투표가 재개되었습니다.' };
  }

  // ─── 안건별 투표 상세 (관리자용: 기명) ────────────────────
  async getVoteDetails(meetingId: number, agendaId: number) {
    const votes = await this.voteRepo.find({
      where: { agenda: { id: agendaId }, meeting: { id: meetingId } },
      relations: ['user'],
      order: { votedAt: 'ASC' },
    });

    return votes.map((v) => ({
      userId: v.user?.id,
      userName: v.user?.name,
      choice: v.choice,
      votedAt: v.votedAt,
    }));
  }

  // ─── 채팅 메시지 전송 ────────────────────
  async sendChat(meetingId: number, userId: number, dto: SendChatDto) {
    const meeting = await this.meetingRepo.findOne({ where: { id: meetingId } });
    if (!meeting) throw new NotFoundException('회의를 찾을 수 없습니다.');

    // 종료된 회의에서는 채팅 불가
    if (meeting.status === MeetingStatus.COMPLETED || meeting.status === MeetingStatus.CANCELLED) {
      throw new BadRequestException('종료된 회의에서는 채팅할 수 없습니다.');
    }

    const msg = this.chatRepo.create({
      meeting: { id: meetingId } as MeetingEntity,
      user: { id: userId } as UserEntity,
      message: dto.message,
    });

    const saved = await this.chatRepo.save(msg);

    // 저장 후 user 정보 포함해서 리턴
    const full = await this.chatRepo.findOne({
      where: { id: saved.id },
      relations: ['user'],
    });

    return {
      id: full!.id,
      userId: full!.user?.id,
      userName: full!.user?.name,
      message: full!.message,
      isDeleted: false,
      createdAt: full!.createdAt,
    };
  }

  // ─── 채팅 메시지 조회 (폴링용) ────────────────────
  async getChatMessages(meetingId: number, afterId?: number) {
    const qb = this.chatRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.user', 'user')
      .where('c.meetingId = :meetingId', { meetingId })
      .orderBy('c.createdAt', 'ASC');

    if (afterId) {
      qb.andWhere('c.id > :afterId', { afterId });
    } else {
      qb.take(100);
    }

    const messages = await qb.getMany();

    return messages.map((c) => ({
      id: c.id,
      userId: c.user?.id,
      userName: c.user?.name,
      message: c.isDeleted ? '[삭제된 메시지]' : c.message,
      isDeleted: c.isDeleted,
      createdAt: c.createdAt,
    }));
  }

  // ─── 채팅 메시지 삭제 (관리자 모더레이션) ────────────────────
  async deleteChat(meetingId: number, messageId: number) {
    const msg = await this.chatRepo.findOne({
      where: { id: messageId, meeting: { id: meetingId } },
    });
    if (!msg) throw new NotFoundException('메시지를 찾을 수 없습니다.');

    msg.isDeleted = true;
    msg.deletedAt = new Date();
    await this.chatRepo.save(msg);

    return { message: '메시지가 삭제되었습니다.' };
  }

  // ─── 참석 응답 업데이트 ────────────────────
  async updateAttendance(meetingId: number, userId: number, status: string, comment?: string) {
    const participant = await this.participantRepo.findOne({
      where: { meeting: { id: meetingId }, user: { id: userId } },
    });

    if (!participant) {
      throw new NotFoundException('참석자 목록에 등록되어 있지 않습니다.');
    }

    participant.attendanceStatus = status as any;
    if (comment !== undefined) participant.comment = comment;
    await this.participantRepo.save(participant);

    return { message: '참석 응답이 업데이트되었습니다.' };
  }

  // ─── 참석자 상태 일괄 관리 (관리자) ────────────────────
  async updateParticipantStatus(
    meetingId: number,
    participantId: number,
    status: string,
  ) {
    const participant = await this.participantRepo.findOne({
      where: { id: participantId, meeting: { id: meetingId } },
    });
    if (!participant) throw new NotFoundException('참석자를 찾을 수 없습니다.');

    participant.attendanceStatus = status as any;
    await this.participantRepo.save(participant);

    return { message: '참석 상태가 업데이트되었습니다.' };
  }
}

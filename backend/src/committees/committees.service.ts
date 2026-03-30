import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { CommitteeEntity } from '../database/entities/committee.entity';
import {
  CommitteeMemberEntity,
  CommitteeMemberRole,
} from '../database/entities/committee-member.entity';
import { CommitteeTermEntity } from '../database/entities/committee-term.entity';
import { CommitteeTermMemberEntity } from '../database/entities/committee-term-member.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CreateCommitteeDto } from './dto/create-committee.dto';
import { CommitteeResponseDto } from './dto/committee-response.dto';
import {
  ListCommitteesQueryDto,
  PaginatedCommitteeResponseDto,
} from './dto/list-committees.dto';
import { UpdateCommitteeDto } from './dto/update-committee.dto';
import { CreateCommitteeTermDto } from './dto/create-committee-term.dto';
import { AddCommitteeTermMemberDto } from './dto/add-committee-term-member.dto';

@Injectable()
export class CommitteesService {
  constructor(
    @InjectRepository(CommitteeEntity)
    private readonly committeeRepository: Repository<CommitteeEntity>,
    @InjectRepository(CommitteeMemberEntity)
    private readonly memberRepository: Repository<CommitteeMemberEntity>,
    @InjectRepository(CommitteeTermEntity)
    private readonly termRepository: Repository<CommitteeTermEntity>,
    @InjectRepository(CommitteeTermMemberEntity)
    private readonly termMemberRepository: Repository<CommitteeTermMemberEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async findAll(
    query: ListCommitteesQueryDto,
  ): Promise<PaginatedCommitteeResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const where: FindOptionsWhere<CommitteeEntity> = {};
    if (typeof query.isActive === 'boolean') {
      where.isActive = query.isActive;
    }

    const [rows, total] = await this.committeeRepository.findAndCount({
      where,
      order: {
        name: 'ASC',
      },
      skip,
      take,
    });

    const response = new PaginatedCommitteeResponseDto();
    response.data = rows.map((row) => new CommitteeResponseDto(row));
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  async findOne(id: number): Promise<CommitteeResponseDto> {
    const committee = await this.committeeRepository.findOne({
      where: { id },
    });

    if (!committee) {
      throw new NotFoundException('위원회를 찾을 수 없습니다.');
    }

    return new CommitteeResponseDto(committee);
  }

  async create(
    dto: CreateCommitteeDto,
  ): Promise<CommitteeResponseDto> {
    const entity = this.committeeRepository.create(dto);
    const saved = await this.committeeRepository.save(entity);
    return new CommitteeResponseDto(saved);
  }

  async update(
    id: number,
    dto: UpdateCommitteeDto,
  ): Promise<CommitteeResponseDto> {
    const entity = await this.committeeRepository.preload({
      id,
      ...dto,
    });

    if (!entity) {
      throw new NotFoundException('위원회를 찾을 수 없습니다.');
    }

    const saved = await this.committeeRepository.save(entity);
    return new CommitteeResponseDto(saved);
  }

  async remove(id: number): Promise<void> {
    const entity = await this.committeeRepository.findOne({
      where: { id },
    });

    if (!entity) {
      throw new NotFoundException('위원회를 찾을 수 없습니다.');
    }

    await this.committeeRepository.remove(entity);
  }

  // ─── 위원 배정 관리 ────────────────────

  async getMembers(committeeId: number, semester?: string) {
    const where: any = { committee: { id: committeeId } };
    if (semester) where.semester = semester;

    const members = await this.memberRepository.find({
      where,
      relations: ['user', 'committee'],
      order: { role: 'ASC', createdAt: 'ASC' },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.user?.id,
      userName: m.user?.name,
      userEmail: m.user?.email,
      role: m.role,
      semester: m.semester,
      isActive: m.isActive,
    }));
  }

  async addMember(committeeId: number, userId: number, role: string, semester?: string) {
    // 위원회 존재 확인
    const committee = await this.committeeRepository.findOne({ where: { id: committeeId } });
    if (!committee) throw new NotFoundException('위원회를 찾을 수 없습니다.');

    // 사용자 존재 확인
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');

    // 중복 체크
    const existing = await this.memberRepository.findOne({
      where: { committee: { id: committeeId }, user: { id: userId }, semester: semester || undefined },
    });
    if (existing) throw new BadRequestException('이미 해당 학기에 배정된 위원입니다.');

    const member = this.memberRepository.create({
      committee: { id: committeeId } as CommitteeEntity,
      user: { id: userId } as UserEntity,
      role: role as any,
      semester,
      isActive: true,
    });

    await this.memberRepository.save(member);
    return { message: '위원이 배정되었습니다.' };
  }

  async getTerms(committeeId: number) {
    return this.termRepository.find({
      where: { committee: { id: committeeId } },
      order: { termKey: 'DESC' },
    });
  }

  async createTerm(committeeId: number, dto: CreateCommitteeTermDto) {
    const committee = await this.committeeRepository.findOne({
      where: { id: committeeId },
    });
    if (!committee) throw new NotFoundException('위원회를 찾을 수 없습니다.');

    const term = this.termRepository.create({
      committee: { id: committeeId } as CommitteeEntity,
      termKey: dto.termKey,
      startDate: dto.startDate ? new Date(dto.startDate) : undefined,
      endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      isActive: dto.isActive ?? false,
    });

    return this.termRepository.save(term);
  }

  async addTermMember(
    committeeId: number,
    termId: number,
    dto: AddCommitteeTermMemberDto,
  ) {
    const term = await this.termRepository.findOne({
      where: { id: termId },
      relations: ['committee'],
    });
    if (!term || term.committee?.id !== committeeId) {
      throw new NotFoundException('위원회 학기 정보를 찾을 수 없습니다.');
    }

    const user = await this.userRepository.findOne({
      where: { id: dto.userId },
    });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');

    const existing = await this.termMemberRepository.findOne({
      where: { committeeTerm: { id: termId }, user: { id: dto.userId } },
    });
    if (existing) {
      throw new BadRequestException('이미 이 학기에 등록된 위원입니다.');
    }

    const member = this.termMemberRepository.create({
      committeeTerm: { id: termId } as CommitteeTermEntity,
      user: { id: dto.userId } as UserEntity,
      role: dto.role ?? CommitteeMemberRole.MEMBER,
      isActive: dto.status !== 'inactive',
      ssoIdentifier: dto.ssoIdentifier,
    });

    return this.termMemberRepository.save(member);
  }

  async removeMember(committeeId: number, memberId: number) {
    const member = await this.memberRepository.findOne({
      where: { id: memberId, committee: { id: committeeId } },
    });
    if (!member) throw new NotFoundException('위원 배정 정보를 찾을 수 없습니다.');

    await this.memberRepository.remove(member);
    return { message: '위원 배정이 해제되었습니다.' };
  }

  async updateMemberRole(committeeId: number, memberId: number, role: string) {
    const member = await this.memberRepository.findOne({
      where: { id: memberId, committee: { id: committeeId } },
    });
    if (!member) throw new NotFoundException('위원 배정 정보를 찾을 수 없습니다.');

    member.role = role as any;
    await this.memberRepository.save(member);
    return { message: '위원 역할이 변경되었습니다.' };
  }

  async getSemesters(committeeId: number) {
    const result = await this.memberRepository
      .createQueryBuilder('m')
      .select('DISTINCT m.semester', 'semester')
      .where('m.committeeId = :committeeId', { committeeId })
      .orderBy('m.semester', 'DESC')
      .getRawMany();
    return result.map((r) => r.semester).filter(Boolean);
  }
}


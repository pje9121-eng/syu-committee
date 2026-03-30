import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MinuteReviewEntity } from '../database/entities/review.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { MinuteReviewResponseDto } from '../minutes/dto/minute-review-response.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(MinuteReviewEntity)
    private readonly reviewRepository: Repository<MinuteReviewEntity>,
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
  ) {}

  async findAll(query: ListReviewsQueryDto): Promise<MinuteReviewResponseDto[]> {
    const qb = this.reviewRepository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.reviewerDepartment', 'reviewerDepartment')
      .leftJoin('review.minute', 'minute');

    if (query.minuteId) {
      qb.andWhere('minute.id = :minuteId', { minuteId: query.minuteId });
    }

    if (query.reviewerDepartmentId) {
      qb.andWhere('reviewerDepartment.id = :deptId', {
        deptId: query.reviewerDepartmentId,
      });
    }

    qb.orderBy('review.createdAt', 'DESC');

    const entities = await qb.getMany();
    return entities.map((entity) => new MinuteReviewResponseDto(entity));
  }

  async create(
    dto: CreateReviewDto,
    defaultReviewerDepartmentId?: number | null,
  ): Promise<MinuteReviewResponseDto> {
    const minute = await this.minuteRepository.findOne({
      where: { id: dto.minuteId },
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    let reviewerDepartment: DepartmentEntity | undefined;

    const departmentIdToUse =
      dto.reviewerDepartmentId ?? defaultReviewerDepartmentId ?? undefined;

    if (departmentIdToUse) {
      const foundDepartment = await this.departmentRepository.findOne({
        where: { id: departmentIdToUse },
      });

      if (!foundDepartment) {
        throw new NotFoundException('검토 부서를 찾을 수 없습니다.');
      }
      reviewerDepartment = foundDepartment;
    }

    const entity = this.reviewRepository.create({
      minute,
      decision: dto.decision,
      comment: dto.comment,
      reviewerDepartment,
    });

    const saved = await this.reviewRepository.save(entity);

    const reloaded = await this.reviewRepository.findOne({
      where: { id: saved.id },
      relations: ['reviewerDepartment'],
    });

    return new MinuteReviewResponseDto(reloaded ?? saved);
  }
}



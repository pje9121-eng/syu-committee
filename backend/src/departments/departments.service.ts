import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { DepartmentEntity } from '../database/entities/department.entity';
import { CreateDepartmentDto } from './dto/create-department.dto';
import {
  ListDepartmentsQueryDto,
  PaginatedDepartmentResponseDto,
} from './dto/list-departments.dto';
import { DepartmentResponseDto } from './dto/department-response.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
  ) {}

  async findAll(
    query: ListDepartmentsQueryDto,
  ): Promise<PaginatedDepartmentResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const where: FindOptionsWhere<DepartmentEntity> = {};
    if (typeof query.isActive === 'boolean') {
      where.isActive = query.isActive;
    }

    const [rows, total] = await this.departmentRepository.findAndCount({
      where,
      order: {
        name: 'ASC',
      },
      skip,
      take,
    });

    const response = new PaginatedDepartmentResponseDto();
    response.data = rows.map((row) => new DepartmentResponseDto(row));
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  async findOne(id: number): Promise<DepartmentResponseDto> {
    const department = await this.departmentRepository.findOne({
      where: { id },
    });

    if (!department) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    return new DepartmentResponseDto(department);
  }

  async create(
    dto: CreateDepartmentDto,
  ): Promise<DepartmentResponseDto> {
    const entity = this.departmentRepository.create(dto);
    const saved = await this.departmentRepository.save(entity);
    return new DepartmentResponseDto(saved);
  }

  async update(
    id: number,
    dto: UpdateDepartmentDto,
  ): Promise<DepartmentResponseDto> {
    const entity = await this.departmentRepository.preload({
      id,
      ...dto,
    });

    if (!entity) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    const saved = await this.departmentRepository.save(entity);
    return new DepartmentResponseDto(saved);
  }

  async remove(id: number): Promise<void> {
    const entity = await this.departmentRepository.findOne({
      where: { id },
    });

    if (!entity) {
      throw new NotFoundException('부서를 찾을 수 없습니다.');
    }

    await this.departmentRepository.remove(entity);
  }
}


import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { DepartmentEntity } from '../database/entities/department.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AuthService } from '../auth/auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import {
  ListUsersQueryDto,
  PaginatedUserResponseDto,
} from './dto/list-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
    private readonly authService: AuthService,
  ) {}

  async findAll(
    query: ListUsersQueryDto,
  ): Promise<PaginatedUserResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.department', 'department');

    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }

    if (query.departmentId) {
      qb.andWhere('department.id = :departmentId', {
        departmentId: query.departmentId,
      });
    }

    qb.orderBy('user.createdAt', 'DESC').skip(skip).take(take);

    const [rows, total] = await qb.getManyAndCount();

    const response = new PaginatedUserResponseDto();
    response.data = rows.map((row) => new UserResponseDto(row));
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  async findOne(id: number): Promise<UserResponseDto> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['department'],
    });

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    return new UserResponseDto(user);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.userRepository.findOne({
      where: { email },
      relations: ['department'],
    });
  }

  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    const existing = await this.findByEmail(dto.email);
    if (existing) {
      throw new BadRequestException('이미 사용 중인 이메일입니다.');
    }

    const department = dto.departmentId
      ? await this.getDepartment(dto.departmentId)
      : undefined;

    const passwordHash = await this.authService.hashPassword(dto.password);

    const entity = this.userRepository.create({
      email: dto.email,
      name: dto.name,
      role: dto.role,
      passwordHash,
      department,
    });

    const saved = await this.userRepository.save(entity);
    const reloaded = await this.userRepository.findOne({
      where: { id: saved.id },
      relations: ['department'],
    });

    return new UserResponseDto(reloaded ?? saved);
  }

  async update(id: number, dto: UpdateUserDto): Promise<UserResponseDto> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['department'],
    });

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    if (dto.email && dto.email !== user.email) {
      const existing = await this.findByEmail(dto.email);
      if (existing) {
        throw new BadRequestException('이미 사용 중인 이메일입니다.');
      }
      user.email = dto.email;
    }

    if (dto.name !== undefined) {
      user.name = dto.name;
    }

    if (dto.role !== undefined) {
      user.role = dto.role;
    }

    if (dto.departmentId !== undefined) {
      user.department = dto.departmentId
        ? await this.getDepartment(dto.departmentId)
        : undefined;
    }

    if (dto.password) {
      user.passwordHash = await this.authService.hashPassword(dto.password);
    }

    const saved = await this.userRepository.save(user);
    return new UserResponseDto(saved);
  }

  async remove(id: number): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    await this.userRepository.remove(user);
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
}




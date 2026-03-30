import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AuthConfig } from '../config/configuration';
import { UserEntity } from '../database/entities/user.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { UserRole } from '../common/enums';
import { LoginRequestDto } from './dto/login-request.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterRequestDto } from './dto/register-request.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departmentRepository: Repository<DepartmentEntity>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<UserEntity> {
    // passwordHash는 select: false이므로 명시적으로 선택
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.department', 'department')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('잘못된 이메일 또는 비밀번호입니다.');
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException('잘못된 이메일 또는 비밀번호입니다.');
    }

    return user;
  }

  async login(dto: LoginRequestDto): Promise<LoginResponseDto> {
    const user = await this.validateUser(dto.email, dto.password);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      departmentId: user.department?.id ?? null,
    };

    const authConfig = this.configService.get<AuthConfig>('auth');

    if (!authConfig) {
      throw new UnauthorizedException('인증 설정이 올바르지 않습니다.');
    }

    const expiresIn =
      (authConfig.jwtExpiresIn ?? '1h') as StringValue | number | undefined;
    const signOptions: JwtSignOptions = {
      expiresIn,
    };

    const accessToken = await this.jwtService.signAsync(payload, signOptions);

    return {
      accessToken,
      expiresIn: authConfig.jwtExpiresIn,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        departmentId: user.department?.id ?? null,
      },
    };
  }

  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  async register(dto: RegisterRequestDto): Promise<RegisterResponseDto> {
    // 이메일 중복 확인
    const existingUser = await this.userRepository.findOne({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('이미 등록된 이메일입니다.');
    }

    // 부서 확인 (선택적)
    let department: DepartmentEntity | null = null;
    if (dto.departmentId) {
      department = await this.departmentRepository.findOne({
        where: { id: dto.departmentId },
      });
      if (!department) {
        throw new NotFoundException('존재하지 않는 부서입니다.');
      }
    }

    // 비밀번호 해시
    const passwordHash = await this.hashPassword(dto.password);

    // 사용자 생성
    const user = this.userRepository.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: UserRole.USER, // 기본 역할은 USER
      department: department || undefined,
    });

    const savedUser = await this.userRepository.save(user);

    return {
      id: savedUser.id,
      email: savedUser.email,
      name: savedUser.name,
      role: savedUser.role,
      createdAt: savedUser.createdAt,
    };
  }
}


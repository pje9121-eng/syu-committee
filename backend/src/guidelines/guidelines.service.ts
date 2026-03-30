import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import {
  buildPaginationMeta,
  resolvePaginationParams,
} from '../common/utils/pagination.util';
import { GuidelineEntity } from '../database/entities/guideline.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CreateGuidelineDto } from './dto/create-guideline.dto';
import { GuidelineResponseDto } from './dto/guideline-response.dto';
import {
  ListGuidelinesQueryDto,
  PaginatedGuidelineResponseDto,
} from './dto/list-guidelines.dto';
import { UpdateGuidelineDto } from './dto/update-guideline.dto';

@Injectable()
export class GuidelinesService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'guidelines');

  constructor(
    @InjectRepository(GuidelineEntity)
    private readonly guidelineRepository: Repository<GuidelineEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {
    // 업로드 디렉토리 생성
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async findAll(
    query: ListGuidelinesQueryDto,
  ): Promise<PaginatedGuidelineResponseDto> {
    const { skip, take, page, limit } = resolvePaginationParams(query);

    const qb = this.guidelineRepository
      .createQueryBuilder('guideline')
      .leftJoinAndSelect('guideline.updatedBy', 'updatedBy');

    if (query.keyword) {
      qb.andWhere('guideline.title LIKE :keyword', {
        keyword: `%${query.keyword}%`,
      });
    }

    qb.orderBy('guideline.updatedAt', 'DESC').skip(skip).take(take);

    const [rows, total] = await qb.getManyAndCount();

    const response = new PaginatedGuidelineResponseDto();
    response.data = rows.map((row) => new GuidelineResponseDto(row));
    response.meta = buildPaginationMeta(total, page, limit);
    return response;
  }

  async findOne(id: number): Promise<GuidelineResponseDto> {
    const guideline = await this.guidelineRepository.findOne({
      where: { id },
      relations: ['updatedBy'],
    });

    if (!guideline) {
      throw new NotFoundException('가이드를 찾을 수 없습니다.');
    }

    return new GuidelineResponseDto(guideline);
  }

  async create(
    dto: CreateGuidelineDto,
    userId: number,
    file?: Express.Multer.File,
  ): Promise<GuidelineResponseDto> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    let filePath: string | undefined;
    let fileName: string | undefined;

    if (file) {
      const uniqueFileName = `${Date.now()}-${file.originalname}`;
      filePath = `/uploads/guidelines/${uniqueFileName}`;
      fileName = file.originalname;
      
      const fullPath = path.join(this.uploadDir, uniqueFileName);
      fs.writeFileSync(fullPath, file.buffer);
    }

    const entity = this.guidelineRepository.create({
      title: dto.title,
      contentMd: dto.content,
      filePath,
      fileName,
      updatedBy: user ?? undefined,
    });

    const saved = await this.guidelineRepository.save(entity);
    const reloaded = await this.guidelineRepository.findOne({
      where: { id: saved.id },
      relations: ['updatedBy'],
    });

    return new GuidelineResponseDto(reloaded ?? saved);
  }

  async update(
    id: number,
    dto: UpdateGuidelineDto,
    userId: number,
    file?: Express.Multer.File,
  ): Promise<GuidelineResponseDto> {
    const guideline = await this.guidelineRepository.findOne({
      where: { id },
      relations: ['updatedBy'],
    });

    if (!guideline) {
      throw new NotFoundException('가이드를 찾을 수 없습니다.');
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });

    if (dto.title !== undefined) {
      guideline.title = dto.title;
    }

    if (dto.content !== undefined) {
      guideline.contentMd = dto.content;
    }

    // 새 파일이 업로드된 경우
    if (file) {
      // 기존 파일 삭제
      if (guideline.filePath) {
        const oldFilePath = path.join(process.cwd(), guideline.filePath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }

      const uniqueFileName = `${Date.now()}-${file.originalname}`;
      guideline.filePath = `/uploads/guidelines/${uniqueFileName}`;
      guideline.fileName = file.originalname;
      
      const fullPath = path.join(this.uploadDir, uniqueFileName);
      fs.writeFileSync(fullPath, file.buffer);
    }

    guideline.updatedBy = user ?? undefined;

    const saved = await this.guidelineRepository.save(guideline);
    return new GuidelineResponseDto(saved);
  }

  async remove(id: number): Promise<void> {
    const guideline = await this.guidelineRepository.findOne({ where: { id } });

    if (!guideline) {
      throw new NotFoundException('가이드를 찾을 수 없습니다.');
    }

    // 파일 삭제
    if (guideline.filePath) {
      const filePath = path.join(process.cwd(), guideline.filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await this.guidelineRepository.remove(guideline);
  }

  async removeFile(id: number, userId: number): Promise<GuidelineResponseDto> {
    const guideline = await this.guidelineRepository.findOne({
      where: { id },
      relations: ['updatedBy'],
    });

    if (!guideline) {
      throw new NotFoundException('가이드를 찾을 수 없습니다.');
    }

    if (guideline.filePath) {
      const filePath = path.join(process.cwd(), guideline.filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      guideline.filePath = undefined;
      guideline.fileName = undefined;
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    guideline.updatedBy = user ?? undefined;

    const saved = await this.guidelineRepository.save(guideline);
    return new GuidelineResponseDto(saved);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '../common/enums';
import { AddReviewersDto } from './dto/add-reviewer.dto';
import { CreateMinuteDto } from './dto/create-minute.dto';
import {
  ListMinutesQueryDto,
  PaginatedMinuteResponseDto,
} from './dto/list-minutes.dto';
import { MinuteResponseDto } from './dto/minute-response.dto';
import { ReviewerResponseDto } from './dto/reviewer-response.dto';
import { UpdateMinuteDto } from './dto/update-minute.dto';
import { MinutesService } from './minutes.service';

@ApiTags('Minutes')
@Controller('minutes')
export class MinutesController {
  constructor(private readonly minutesService: MinutesService) {}

  @Get()
  @ApiOperation({ summary: '회의록 목록 조회' })
  @ApiBearerAuth()
  @ApiOkResponse({ type: PaginatedMinuteResponseDto })
  @UseGuards(JwtAuthGuard) // 로그인 필수
  findAll(
    @Query() query: ListMinutesQueryDto,
  ): Promise<PaginatedMinuteResponseDto> {
    return this.minutesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '회의록 상세 조회' })
  @ApiBearerAuth()
  @ApiOkResponse({ type: MinuteResponseDto })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard) // 로그인 필수
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MinuteResponseDto> {
    return this.minutesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '회의록 생성' })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiCreatedResponse({ type: MinuteResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  @UseInterceptors(
    FileInterceptor('pdf', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
      fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
    }),
  )
  create(
    @Body() dto: CreateMinuteDto,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<MinuteResponseDto> {
    return this.minutesService.createWithFile(dto, user.sub, file);
  }

  @Patch(':id')
  @ApiOperation({ summary: '회의록 수정' })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOkResponse({ type: MinuteResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  @UseInterceptors(
    FileInterceptor('pdf', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
      fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
    }),
  )
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMinuteDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<MinuteResponseDto> {
    return this.minutesService.updateWithFile(id, dto, file);
  }

  @Delete(':id')
  @ApiOperation({ summary: '회의록 삭제' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.minutesService.remove(id);
  }

  // ========== 열람 부서 관리 ==========

  @Get(':id/reviewers')
  @ApiOperation({ summary: '회의록 열람 부서 목록 조회' })
  @ApiOkResponse({ type: [ReviewerResponseDto] })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  async getReviewers(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ReviewerResponseDto[]> {
    const reviewers = await this.minutesService.getReviewers(id);
    return reviewers.map((r) => new ReviewerResponseDto(r));
  }

  @Post(':id/reviewers')
  @ApiOperation({ summary: '회의록 열람 부서 추가' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: [ReviewerResponseDto] })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  async addReviewers(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddReviewersDto,
  ): Promise<ReviewerResponseDto[]> {
    const reviewers = await this.minutesService.addReviewers(id, dto.reviewers);
    return reviewers.map((r) => new ReviewerResponseDto(r));
  }

  @Post(':id/reviewers/auto')
  @ApiOperation({ summary: '안건 부서 기준 열람 부서 자동 추가' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: [ReviewerResponseDto] })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  async autoAddReviewers(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ReviewerResponseDto[]> {
    const reviewers = await this.minutesService.autoAddReviewersFromAgendas(id);
    return reviewers.map((r) => new ReviewerResponseDto(r));
  }

  @Delete(':id/reviewers/:reviewerId')
  @ApiOperation({ summary: '회의록 열람 부서 삭제' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '열람 부서를 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async removeReviewer(
    @Param('id', ParseIntPipe) id: number,
    @Param('reviewerId', ParseIntPipe) reviewerId: number,
  ): Promise<void> {
    await this.minutesService.removeReviewer(id, reviewerId);
  }

  @Post(':id/reviewers/notify')
  @ApiOperation({ summary: '열람 부서에 검토 알림 발송' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '알림 발송 완료' })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  async notifyReviewers(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ notifiedCount: number }> {
    return this.minutesService.notifyReviewers(id);
  }

  @Patch(':id/reviewers/:reviewerId/complete')
  @ApiOperation({ summary: '열람 부서 검토 완료 처리' })
  @ApiBearerAuth()
  @ApiOkResponse({ type: ReviewerResponseDto })
  @ApiNotFoundResponse({ description: '열람 부서를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  async completeReview(
    @Param('id', ParseIntPipe) id: number,
    @Param('reviewerId', ParseIntPipe) reviewerId: number,
    @Body('comment') comment?: string,
  ): Promise<ReviewerResponseDto> {
    const reviewer = await this.minutesService.completeReview(id, reviewerId, comment);
    return new ReviewerResponseDto(reviewer);
  }
}

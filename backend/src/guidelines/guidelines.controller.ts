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
import { CreateGuidelineDto } from './dto/create-guideline.dto';
import { GuidelineResponseDto } from './dto/guideline-response.dto';
import {
  ListGuidelinesQueryDto,
  PaginatedGuidelineResponseDto,
} from './dto/list-guidelines.dto';
import { UpdateGuidelineDto } from './dto/update-guideline.dto';
import { GuidelinesService } from './guidelines.service';

@ApiTags('Guidelines')
@Controller('guidelines')
export class GuidelinesController {
  constructor(private readonly guidelinesService: GuidelinesService) {}

  @Get()
  @ApiOperation({ summary: '가이드 목록 조회' })
  @ApiOkResponse({ type: PaginatedGuidelineResponseDto })
  findAll(
    @Query() query: ListGuidelinesQueryDto,
  ): Promise<PaginatedGuidelineResponseDto> {
    return this.guidelinesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '가이드 상세 조회' })
  @ApiOkResponse({ type: GuidelineResponseDto })
  @ApiNotFoundResponse({ description: '가이드를 찾을 수 없습니다.' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GuidelineResponseDto> {
    return this.guidelinesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '가이드 생성' })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiCreatedResponse({ type: GuidelineResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf' || 
            file.mimetype.includes('document') ||
            file.mimetype === 'text/plain') {
          cb(null, true);
        } else {
          cb(null, true); // 모든 파일 허용
        }
      },
    }),
  )
  create(
    @Body() dto: CreateGuidelineDto,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<GuidelineResponseDto> {
    return this.guidelinesService.create(dto, user.sub, file);
  }

  @Patch(':id')
  @ApiOperation({ summary: '가이드 수정' })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOkResponse({ type: GuidelineResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiNotFoundResponse({ description: '가이드를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    }),
  )
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGuidelineDto,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<GuidelineResponseDto> {
    return this.guidelinesService.update(id, dto, user.sub, file);
  }

  @Delete(':id')
  @ApiOperation({ summary: '가이드 삭제' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '가이드를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.guidelinesService.remove(id);
  }

  @Delete(':id/file')
  @ApiOperation({ summary: '가이드 파일 삭제' })
  @ApiBearerAuth()
  @ApiOkResponse({ type: GuidelineResponseDto })
  @ApiNotFoundResponse({ description: '가이드를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  removeFile(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<GuidelineResponseDto> {
    return this.guidelinesService.removeFile(id, user.sub);
  }
}

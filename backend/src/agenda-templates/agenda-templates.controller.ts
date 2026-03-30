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
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '../common/enums';
import { AgendaTemplatesService } from './agenda-templates.service';
import { CreateAgendaTemplateDto } from './dto/create-agenda-template.dto';
import { UpdateAgendaTemplateDto } from './dto/update-agenda-template.dto';

@ApiTags('Agenda Templates')
@Controller('agenda-templates')
export class AgendaTemplatesController {
  constructor(private readonly templatesService: AgendaTemplatesService) {}

  @Get()
  @ApiOperation({ summary: '안건 템플릿 목록 조회' })
  @ApiQuery({ name: 'activeOnly', required: false, type: Boolean })
  @ApiOkResponse({ description: '템플릿 목록' })
  findAll(@Query('activeOnly') activeOnly?: string) {
    return this.templatesService.findAll(activeOnly === 'true');
  }

  @Get(':id')
  @ApiOperation({ summary: '안건 템플릿 상세 조회' })
  @ApiOkResponse({ description: '템플릿 상세' })
  @ApiNotFoundResponse({ description: '템플릿을 찾을 수 없습니다.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.templatesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '안건 템플릿 생성' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '템플릿 생성 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(
    @Body() dto: CreateAgendaTemplateDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.templatesService.create(dto, user.sub);
  }

  @Patch('reorder')
  @ApiOperation({ summary: '안건 템플릿 순서 변경' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '순서 변경 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  reorder(@Body() body: { orderedIds: number[] }) {
    return this.templatesService.reorder(body.orderedIds);
  }

  @Delete(':id/hard')
  @ApiOperation({ summary: '안건 템플릿 완전 삭제' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '템플릿을 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  hardRemove(@Param('id', ParseIntPipe) id: number) {
    return this.templatesService.hardRemove(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: '안건 템플릿 수정' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '템플릿 수정 완료' })
  @ApiNotFoundResponse({ description: '템플릿을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAgendaTemplateDto,
  ) {
    return this.templatesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '안건 템플릿 비활성화' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '템플릿을 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.templatesService.remove(id);
  }

  @Get(':id/example-xlsx')
  @ApiOperation({ summary: '템플릿 기반 예시 엑셀 다운로드' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '엑셀 파일 다운로드' })
  @ApiNotFoundResponse({ description: '템플릿을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard)
  async downloadExampleXlsx(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.templatesService.generateExampleXlsx(id);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    // RFC 5987 인코딩으로 한글 파일명 지원
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="agenda-template.xlsx"; filename*=UTF-8''${encodedFilename}`,
    );
    res.send(buffer);
  }

  @Post('seed')
  @ApiOperation({ summary: '기본 템플릿 시드' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '기본 템플릿 생성 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  seed(@CurrentUser() user: JwtPayload) {
    return this.templatesService.seedDefaultTemplates(user.sub);
  }
}


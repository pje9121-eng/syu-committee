import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AgendaItemsService } from './agenda-items.service';
import { AgendaItemResponseDto } from './dto/agenda-item-response.dto';
import { CreateAgendaItemDto } from './dto/create-agenda-item.dto';
import {
  ListAgendaItemsQueryDto,
  PaginatedAgendaItemResponseDto,
} from './dto/list-agenda-items.dto';
import { UpdateAgendaItemDto } from './dto/update-agenda-item.dto';
import { ReviewAgendaDto } from './dto/review-agenda.dto';
import { VoteResultDto } from './dto/vote-result.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permission, UserRole } from '../common/enums';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateAmendmentDto } from './dto/create-amendment.dto';

@ApiTags('Agenda Items')
@Controller('agenda-items')
export class AgendaItemsController {
  constructor(private readonly agendaItemsService: AgendaItemsService) {}

  @Get()
  @ApiOperation({ summary: '안건 목록 조회' })
  @ApiOkResponse({ type: PaginatedAgendaItemResponseDto })
  findAll(
    @Query() query: ListAgendaItemsQueryDto,
  ): Promise<PaginatedAgendaItemResponseDto> {
    return this.agendaItemsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '안건 상세 조회' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<AgendaItemResponseDto> {
    return this.agendaItemsService.findOne(id);
  }

  @Get(':id/amendment-draft')
  @ApiOperation({ summary: '원안건에 대한 내 수정결의 초안 ID 조회' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getAmendmentDraft(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload },
  ): Promise<{ id: number | null }> {
    return this.agendaItemsService.findMyDraftAmendment(id, req.user.sub);
  }

  @Get(':id/amendment-pdf')
  @ApiOperation({ summary: '수정결의 PDF (수정결의안 ID)' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Header('Content-Type', 'application/pdf')
  async downloadAmendmentPdf(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } =
      await this.agendaItemsService.generateAmendmentPdf(id);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(filename)}"`,
    );
    res.send(buffer);
  }

  @Post()
  @ApiOperation({ summary: '안건 생성' })
  @ApiCreatedResponse({ type: AgendaItemResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.AGENDA_CREATE)
  create(
    @Body() dto: CreateAgendaItemDto,
    @Req() req: { user: JwtPayload & { id?: number } },
  ): Promise<AgendaItemResponseDto> {
    const userId = Number(req.user.sub ?? req.user.id);
    return this.agendaItemsService.create(dto, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: '안건 정보 수정' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER, UserRole.COMMITTEE_MEMBER)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAgendaItemDto,
    @Req() req: { user: JwtPayload & { id?: number } },
  ): Promise<AgendaItemResponseDto> {
    const userId = Number(req.user.sub ?? req.user.id);
    return this.agendaItemsService.update(
      id,
      dto,
      userId,
      req.user.role,
      req.user.email,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: '안건 삭제' })
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.AGENDA_DELETE_OWN, Permission.AGENDA_DELETE_ALL)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload & { id?: number } },
  ): Promise<void> {
    const userId = Number(req.user.sub ?? req.user.id);
    await this.agendaItemsService.remove(
      id,
      userId,
      req.user.role,
      req.user.email,
    );
  }

  @Post(':id/submit')
  @ApiOperation({ summary: '안건 제출' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiBadRequestResponse({ description: '제출할 수 없는 상태입니다.' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.AGENDA_SUBMIT)
  submit(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user: JwtPayload & { id?: number } },
  ): Promise<AgendaItemResponseDto> {
    const userId = Number(req.user.sub ?? req.user.id);
    return this.agendaItemsService.submit(
      id,
      userId,
      req.user.role,
      req.user.email,
    );
  }

  @Post(':id/amendment')
  @ApiOperation({ summary: '승인 원안건에 대한 수정결의 초안 생성 또는 이어쓰기' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.AGENDA_CREATE)
  createAmendment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateAmendmentDto,
    @Req() req: { user: JwtPayload },
  ): Promise<AgendaItemResponseDto> {
    return this.agendaItemsService.createOrResumeAmendment(
      id,
      req.user.sub,
      req.user.role,
      dto,
      req.user.email,
    );
  }

  @Post(':id/review')
  @ApiOperation({ summary: '안건 검토 (승인/반려/수정요청)' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiBadRequestResponse({ description: '검토할 수 없는 상태입니다.' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.AGENDA_APPROVE)
  review(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewAgendaDto,
  ): Promise<AgendaItemResponseDto> {
    return this.agendaItemsService.review(id, dto);
  }

  @Post(':id/vote')
  @ApiOperation({ summary: '안건 의결 결과 기록' })
  @ApiOkResponse({ type: AgendaItemResponseDto })
  @ApiBadRequestResponse({ description: '의결할 수 없는 상태입니다.' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.VOTE_MANAGE)
  recordVote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoteResultDto,
  ): Promise<AgendaItemResponseDto> {
    return this.agendaItemsService.recordVote(id, dto);
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: '안건 PDF 다운로드' })
  @ApiOkResponse({ description: 'PDF 파일 다운로드' })
  @ApiNotFoundResponse({ description: '안건을 찾을 수 없습니다.' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async downloadPdf(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.agendaItemsService.generatePdf(id);
    const asciiName = filename.replace(/[^\x20-\x7E]/g, '_') || 'agenda.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    res.end(buffer);
  }
}


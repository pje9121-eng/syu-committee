import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Res,
  ParseIntPipe,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import { MeetingsService } from './meetings.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { MeetingResponseDto } from './dto/meeting-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission, UserRole } from '../common/enums';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';

@ApiTags('Meetings')
@Controller('meetings')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Post()
  @Permissions(Permission.MEETING_CREATE)
  @ApiOperation({ summary: '새 회의 생성' })
  @ApiResponse({ status: 201, type: MeetingResponseDto })
  async create(@Body() dto: CreateMeetingDto, @Req() req): Promise<MeetingResponseDto> {
    return this.meetingsService.create(dto, req.user.id);
  }

  @Get()
  @Permissions(Permission.MEETING_VIEW_ALL, Permission.MEETING_VIEW_ASSIGNED)
  @ApiOperation({ summary: '회의 목록 조회' })
  @ApiResponse({ status: 200, type: [MeetingResponseDto] })
  async findAll(@Req() req): Promise<MeetingResponseDto[]> {
    return this.meetingsService.findAll(req.user.id, req.user.role);
  }

  @Delete('admin/all')
  @Permissions(Permission.MEETING_DELETE)
  @ApiOperation({ summary: '관리자: 회의 전체 삭제' })
  @ApiResponse({ status: 200, description: '모든 회의가 삭제되었습니다.' })
  async removeAllAdmin(
    @Req() req,
  ): Promise<{ message: string; deleted: number }> {
    if (req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('관리자만 이용할 수 있습니다.');
    }
    return this.meetingsService.removeAllMeetings(req.user.role);
  }

  @Get(':id')
  @Permissions(Permission.MEETING_VIEW_ALL, Permission.MEETING_VIEW_ASSIGNED)
  @ApiOperation({ summary: '회의 상세 조회' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, type: MeetingResponseDto })
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<MeetingResponseDto> {
    return this.meetingsService.findOne(id);
  }

  @Patch(':id')
  @Permissions(Permission.MEETING_EDIT)
  @ApiOperation({ summary: '회의 정보 수정' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, type: MeetingResponseDto })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMeetingDto,
    @Req() req,
  ): Promise<MeetingResponseDto> {
    return this.meetingsService.update(id, dto, req.user.id, req.user.role);
  }

  @Delete(':id')
  @Permissions(Permission.MEETING_DELETE)
  @ApiOperation({ summary: '회의 삭제' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, description: '회의가 성공적으로 삭제되었습니다.' })
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req): Promise<{ message: string }> {
    await this.meetingsService.remove(id, req.user.id, req.user.role);
    return { message: '회의가 성공적으로 삭제되었습니다.' };
  }

  @Patch(':id/attendance')
  @Permissions(Permission.MEETING_SCHEDULE_RESPOND)
  @ApiOperation({ summary: '참석 응답 업데이트' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, type: MeetingResponseDto })
  async updateAttendance(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttendanceDto,
    @Req() req,
  ): Promise<MeetingResponseDto> {
    return this.meetingsService.updateAttendance(id, req.user.id, dto);
  }

  @Post(':id/start')
  @Permissions(Permission.MEETING_EDIT)
  @ApiOperation({ summary: '회의 시작' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, type: MeetingResponseDto })
  async startMeeting(
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
  ): Promise<MeetingResponseDto> {
    return this.meetingsService.startMeeting(id, req.user.id, req.user.role);
  }

  @Post(':id/close')
  @Permissions(Permission.MEETING_CLOSE)
  @ApiOperation({ summary: '회의 종료 및 회의록 생성' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, type: MeetingResponseDto })
  async closeMeeting(
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
  ): Promise<MeetingResponseDto> {
    return this.meetingsService.closeMeeting(id, req.user.id, req.user.role);
  }

  @Post(':id/generate-minutes')
  @Permissions(Permission.MINUTES_GENERATE)
  @ApiOperation({ summary: '회의록 자동 생성' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, description: '회의록이 생성되었습니다.' })
  async generateMinutes(
    @Param('id', ParseIntPipe) id: number,
    @Req() req,
  ): Promise<{ message: string; minuteId: number }> {
    return this.meetingsService.generateMinutes(id, req.user.id);
  }

  @Get(':id/agendas-pdf')
  @Permissions(Permission.MEETING_VIEW_ALL, Permission.MEETING_VIEW_ASSIGNED)
  @ApiOperation({ summary: '안건 통합 PDF 다운로드' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, description: '안건 통합 PDF 파일 다운로드' })
  async downloadAgendasPdf(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.meetingsService.generateCombinedAgendaPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(buffer);
  }

  @Get(':id/minutes-pdf')
  @Permissions(Permission.MINUTES_VIEW_MEETING)
  @ApiOperation({ summary: '회의록 PDF 다운로드' })
  @ApiParam({ name: 'id', description: '회의 ID' })
  @ApiResponse({ status: 200, description: '회의록 PDF 파일 다운로드' })
  async downloadMinutesPdf(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.meetingsService.generateMinutesPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(buffer);
  }
}

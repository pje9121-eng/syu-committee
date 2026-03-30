import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Patch,
  UseGuards,
  Req,
  ParseIntPipe,
} from '@nestjs/common';
import { MeetingRoomService } from './meeting-room.service';
import { CastVoteDto } from './dto/cast-vote.dto';
import { SendChatDto } from './dto/send-chat.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../common/enums';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';

@ApiTags('Meeting Room (온라인 회의방)')
@Controller('meeting-room')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class MeetingRoomController {
  constructor(private readonly roomService: MeetingRoomService) {}

  // ─── 회의방 전체 데이터 조회 ────────────────────
  @Get(':meetingId')
  @Permissions(Permission.SESSION_JOIN, Permission.MEETING_VIEW_ALL)
  @ApiOperation({ summary: '회의방 데이터 조회' })
  @ApiParam({ name: 'meetingId', description: '회의 ID' })
  async getRoomData(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Req() req,
  ) {
    return this.roomService.getRoomData(meetingId, req.user.id);
  }

  // ─── 투표 ────────────────────
  @Post(':meetingId/vote')
  @Permissions(Permission.VOTE_CAST)
  @ApiOperation({ summary: '안건 투표 (찬성/반대/기권)' })
  async castVote(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Body() dto: CastVoteDto,
    @Req() req,
  ) {
    return this.roomService.castVote(meetingId, req.user.id, dto);
  }

  @Get(':meetingId/votes/:agendaId')
  @Permissions(Permission.VOTE_MANAGE)
  @ApiOperation({ summary: '안건별 투표 상세 (관리자 - 기명)' })
  async getVoteDetails(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Param('agendaId', ParseIntPipe) agendaId: number,
  ) {
    return this.roomService.getVoteDetails(meetingId, agendaId);
  }

  @Post(':meetingId/votes/:agendaId/lock')
  @Permissions(Permission.VOTE_MANAGE)
  @ApiOperation({ summary: '투표 마감' })
  async lockVote(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Param('agendaId', ParseIntPipe) agendaId: number,
  ) {
    return this.roomService.toggleVoteLock(meetingId, agendaId, true);
  }

  @Post(':meetingId/votes/:agendaId/unlock')
  @Permissions(Permission.VOTE_MANAGE)
  @ApiOperation({ summary: '투표 재개' })
  async unlockVote(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Param('agendaId', ParseIntPipe) agendaId: number,
  ) {
    return this.roomService.toggleVoteLock(meetingId, agendaId, false);
  }

  // ─── 채팅 ────────────────────
  @Get(':meetingId/chat')
  @Permissions(Permission.CHAT_USE, Permission.CHAT_MODERATE)
  @ApiOperation({ summary: '채팅 메시지 조회 (폴링)' })
  @ApiQuery({ name: 'afterId', required: false, description: '이 ID 이후 메시지만 반환' })
  async getChatMessages(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Query('afterId') afterId?: string,
  ) {
    return this.roomService.getChatMessages(meetingId, afterId ? parseInt(afterId, 10) : undefined);
  }

  @Post(':meetingId/chat')
  @Permissions(Permission.CHAT_USE)
  @ApiOperation({ summary: '채팅 메시지 전송' })
  async sendChat(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Body() dto: SendChatDto,
    @Req() req,
  ) {
    return this.roomService.sendChat(meetingId, req.user.id, dto);
  }

  @Delete(':meetingId/chat/:messageId')
  @Permissions(Permission.CHAT_MODERATE)
  @ApiOperation({ summary: '채팅 메시지 삭제 (관리자 모더레이션)' })
  async deleteChat(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Param('messageId', ParseIntPipe) messageId: number,
  ) {
    return this.roomService.deleteChat(meetingId, messageId);
  }

  // ─── 참석 관리 ────────────────────
  @Patch(':meetingId/attendance')
  @Permissions(Permission.SIGN_ATTENDANCE)
  @ApiOperation({ summary: '본인 참석 응답 (위원)' })
  async updateAttendance(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Body() body: { status: string; comment?: string },
    @Req() req,
  ) {
    return this.roomService.updateAttendance(meetingId, req.user.id, body.status, body.comment);
  }

  @Patch(':meetingId/participants/:participantId/status')
  @Permissions(Permission.SESSION_CONTROL)
  @ApiOperation({ summary: '참석자 상태 관리 (관리자)' })
  async updateParticipantStatus(
    @Param('meetingId', ParseIntPipe) meetingId: number,
    @Param('participantId', ParseIntPipe) participantId: number,
    @Body() body: { status: string },
  ) {
    return this.roomService.updateParticipantStatus(meetingId, participantId, body.status);
  }
}

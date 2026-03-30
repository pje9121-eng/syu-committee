import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '../common/enums';
import { FinalMinutesService } from './final-minutes.service';
import { CreateFinalMinutesDto, AttendeeDto } from './dto/create-final-minutes.dto';
import { UpdateFinalMinutesDto } from './dto/update-final-minutes.dto';
import { AddAgendaToFinalDto } from './dto/add-agenda.dto';

@ApiTags('Final Minutes')
@Controller('final-minutes')
export class FinalMinutesController {
  constructor(private readonly finalMinutesService: FinalMinutesService) {}

  @Get('by-minute/:minuteId')
  @ApiOperation({ summary: '회의록별 최종회의록 조회' })
  @ApiOkResponse({ description: '최종회의록' })
  findByMinute(@Param('minuteId', ParseIntPipe) minuteId: number) {
    return this.finalMinutesService.findByMinute(minuteId);
  }

  @Get(':id')
  @ApiOperation({ summary: '최종회의록 상세 조회' })
  @ApiOkResponse({ description: '최종회의록 상세' })
  @ApiNotFoundResponse({ description: '최종회의록을 찾을 수 없습니다.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.finalMinutesService.findOne(id);
  }

  @Get('available-agendas/:minuteId')
  @ApiOperation({ summary: '최종회의록에 추가 가능한 안건 목록' })
  @ApiOkResponse({ description: '안건 목록' })
  getAvailableAgendas(@Param('minuteId', ParseIntPipe) minuteId: number) {
    return this.finalMinutesService.getAvailableAgendas(minuteId);
  }

  @Post()
  @ApiOperation({ summary: '최종회의록 생성' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '최종회의록 생성 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  create(
    @Body() dto: CreateFinalMinutesDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.finalMinutesService.create(dto, user.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: '최종회의록 수정' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '수정 완료' })
  @ApiNotFoundResponse({ description: '최종회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFinalMinutesDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.finalMinutesService.update(id, dto, user.sub);
  }

  @Post(':id/agendas')
  @ApiOperation({ summary: '최종회의록에 안건 추가' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '안건 추가 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  addAgenda(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddAgendaToFinalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.finalMinutesService.addAgenda(id, dto, user.sub);
  }

  @Post(':id/attendees')
  @ApiOperation({ summary: '참석자 추가' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '참석자 추가 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  addAttendee(
    @Param('id', ParseIntPipe) id: number,
    @Body() attendee: AttendeeDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.finalMinutesService.addAttendee(id, attendee, user.sub);
  }

  @Post(':id/finalize')
  @ApiOperation({ summary: '최종회의록 확정' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '확정 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  finalize(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.finalMinutesService.finalize(id, user.sub);
  }
}

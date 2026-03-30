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
import { AgendaReviewRequestsService } from './agenda-review-requests.service';
import { CreateReviewRequestDto } from './dto/create-review-request.dto';
import { RespondReviewRequestDto } from './dto/respond-review-request.dto';

@ApiTags('Agenda Review Requests')
@Controller('agenda-review-requests')
export class AgendaReviewRequestsController {
  constructor(
    private readonly reviewRequestsService: AgendaReviewRequestsService,
  ) {}

  @Get('by-agenda/:agendaId')
  @ApiOperation({ summary: '안건별 검토 요청 목록' })
  @ApiOkResponse({ description: '검토 요청 목록' })
  findByAgenda(@Param('agendaId', ParseIntPipe) agendaId: number) {
    return this.reviewRequestsService.findByAgenda(agendaId);
  }

  @Get('by-department/:departmentId')
  @ApiOperation({ summary: '부서별 검토 요청 목록' })
  @ApiOkResponse({ description: '검토 요청 목록' })
  findByDepartment(@Param('departmentId', ParseIntPipe) departmentId: number) {
    return this.reviewRequestsService.findByDepartment(departmentId);
  }

  @Get('pending/:departmentId')
  @ApiOperation({ summary: '부서별 대기 중인 검토 요청' })
  @ApiOkResponse({ description: '대기 중인 검토 요청 목록' })
  findPendingByDepartment(
    @Param('departmentId', ParseIntPipe) departmentId: number,
  ) {
    return this.reviewRequestsService.findPendingByDepartment(departmentId);
  }

  @Get('status/:agendaId')
  @ApiOperation({ summary: '안건 검토 상태 조회' })
  @ApiOkResponse({ description: '검토 상태' })
  getStatus(@Param('agendaId', ParseIntPipe) agendaId: number) {
    return this.reviewRequestsService.getAgendaReviewStatus(agendaId);
  }

  @Post()
  @ApiOperation({ summary: '검토 요청 생성' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '검토 요청 생성 완료' })
  @ApiNotFoundResponse({ description: '안건 또는 부서를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  create(
    @Body() dto: CreateReviewRequestDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.reviewRequestsService.create(dto, user.sub);
  }

  @Patch(':id/respond')
  @ApiOperation({ summary: '검토 요청 응답 (확인/반려)' })
  @ApiBearerAuth()
  @ApiOkResponse({ description: '응답 완료' })
  @ApiNotFoundResponse({ description: '검토 요청을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  respond(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondReviewRequestDto,
  ) {
    return this.reviewRequestsService.respond(id, dto);
  }
}

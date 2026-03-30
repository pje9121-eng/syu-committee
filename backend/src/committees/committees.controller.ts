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
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CommitteesService } from './committees.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../common/enums';
import { CreateCommitteeDto } from './dto/create-committee.dto';
import { CommitteeResponseDto } from './dto/committee-response.dto';
import {
  ListCommitteesQueryDto,
  PaginatedCommitteeResponseDto,
} from './dto/list-committees.dto';
import { UpdateCommitteeDto } from './dto/update-committee.dto';
import { CreateCommitteeTermDto } from './dto/create-committee-term.dto';
import { AddCommitteeTermMemberDto } from './dto/add-committee-term-member.dto';

@ApiTags('Committees')
@Controller('committees')
export class CommitteesController {
  constructor(private readonly committeesService: CommitteesService) {}

  @Get()
  @ApiOperation({ summary: '위원회 목록 조회' })
  @ApiOkResponse({ type: PaginatedCommitteeResponseDto })
  findAll(
    @Query() query: ListCommitteesQueryDto,
  ): Promise<PaginatedCommitteeResponseDto> {
    return this.committeesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '위원회 상세 조회' })
  @ApiOkResponse({ type: CommitteeResponseDto })
  @ApiNotFoundResponse({ description: '위원회를 찾을 수 없습니다.' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<CommitteeResponseDto> {
    return this.committeesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '위원회 생성' })
  @ApiCreatedResponse({ type: CommitteeResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(
    @Body() dto: CreateCommitteeDto,
  ): Promise<CommitteeResponseDto> {
    return this.committeesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: '위원회 정보 수정' })
  @ApiOkResponse({ type: CommitteeResponseDto })
  @ApiBadRequestResponse({ description: '입력값이 유효하지 않습니다.' })
  @ApiNotFoundResponse({ description: '위원회를 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCommitteeDto,
  ): Promise<CommitteeResponseDto> {
    return this.committeesService.update(id, dto);
  }

  @Post(':id/terms')
  @ApiOperation({ summary: '위원회 학기 생성' })
  @ApiCreatedResponse({ description: '학기 생성 완료' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  createTerm(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCommitteeTermDto,
  ) {
    return this.committeesService.createTerm(id, dto);
  }

  @Get(':id/terms')
  @ApiOperation({ summary: '위원회 학기 목록 조회' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getTerms(@Param('id', ParseIntPipe) id: number) {
    return this.committeesService.getTerms(id);
  }

  @Post(':id/terms/:termId/members')
  @ApiOperation({ summary: '학기별 위원 등록' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  addTermMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('termId', ParseIntPipe) termId: number,
    @Body() dto: AddCommitteeTermMemberDto,
  ) {
    return this.committeesService.addTermMember(id, termId, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '위원회 삭제' })
  @ApiNoContentResponse({ description: '삭제 완료' })
  @ApiNotFoundResponse({ description: '위원회를 찾을 수 없습니다.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.committeesService.remove(id);
  }

  // ─── 위원 배정 관리 ────────────────────

  @Get(':id/members')
  @ApiOperation({ summary: '위원회 멤버 목록 조회' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getMembers(
    @Param('id', ParseIntPipe) id: number,
    @Query('semester') semester?: string,
  ) {
    return this.committeesService.getMembers(id, semester);
  }

  @Get(':id/semesters')
  @ApiOperation({ summary: '위원회의 학기 목록 조회' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getSemesters(@Param('id', ParseIntPipe) id: number) {
    return this.committeesService.getSemesters(id);
  }

  @Post(':id/members')
  @ApiOperation({ summary: '위원회에 위원 배정' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { userId: number; role?: string; semester?: string },
  ) {
    return this.committeesService.addMember(id, body.userId, body.role || 'member', body.semester);
  }

  @Delete(':id/members/:memberId')
  @ApiOperation({ summary: '위원회에서 위원 해제' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
  ) {
    return this.committeesService.removeMember(id, memberId);
  }

  @Patch(':id/members/:memberId/role')
  @ApiOperation({ summary: '위원 역할 변경' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateMemberRole(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Body() body: { role: string },
  ) {
    return this.committeesService.updateMemberRole(id, memberId, body.role);
  }
}


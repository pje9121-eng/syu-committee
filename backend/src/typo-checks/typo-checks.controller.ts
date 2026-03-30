import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../common/enums';
import { TypoChecksService } from './typo-checks.service';

/**
 * 텍스트 직접 검사용 컨트롤러 (안건 작성 페이지에서 사용)
 */
@ApiTags('Spell Check')
@Controller('spell-check')
export class SpellCheckController {
  constructor(private readonly typoChecksService: TypoChecksService) {}

  @Post()
  @ApiOperation({ summary: '텍스트 맞춤법 검사 (안건 작성용)' })
  @ApiOkResponse({ description: '맞춤법 검사 결과' })
  async checkText(
    @Body() body: { texts: { key: string; label: string; text: string }[] },
  ) {
    const results: {
      key: string;
      label: string;
      corrections: { wrong: string; correct: string; context: string; info: string }[];
    }[] = [];

    for (const item of body.texts) {
      if (!item.text || !item.text.trim()) continue;
      const checkResult = await this.typoChecksService.checkText(item.text);
      if (checkResult.corrections.length > 0) {
        results.push({
          key: item.key,
          label: item.label,
          corrections: checkResult.corrections,
        });
      }
    }

    const totalCorrections = results.reduce((sum, r) => sum + r.corrections.length, 0);

    return {
      totalCorrections,
      results,
      provider: results.length > 0 ? 'checked' : 'none',
    };
  }
}

@ApiTags('Typo Checks')
@Controller('minutes/:minuteId/typo-checks')
export class TypoChecksController {
  constructor(private readonly typoChecksService: TypoChecksService) {}

  @Get()
  @ApiOperation({ summary: '회의록 오탈자 검증 결과 목록' })
  @ApiOkResponse({ description: '오탈자 검증 결과 목록' })
  async findByMinute(@Param('minuteId', ParseIntPipe) minuteId: number) {
    const checks = await this.typoChecksService.findByMinute(minuteId);
    return checks.map((check) => ({
      id: check.id,
      provider: check.provider,
      status: check.status,
      resultJson: check.resultJson ? JSON.parse(check.resultJson) : null,
      createdAt: check.createdAt,
      updatedAt: check.updatedAt,
    }));
  }

  @Post()
  @ApiOperation({ summary: '오탈자 검증 실행' })
  @ApiBearerAuth()
  @ApiCreatedResponse({ description: '오탈자 검증이 시작되었습니다.' })
  @ApiNotFoundResponse({ description: '회의록을 찾을 수 없습니다.' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  async runCheck(@Param('minuteId', ParseIntPipe) minuteId: number) {
    const check = await this.typoChecksService.runCheck(minuteId);
    return {
      id: check.id,
      provider: check.provider,
      status: check.status,
      message: '오탈자 검증이 시작되었습니다. 잠시 후 결과를 확인하세요.',
      createdAt: check.createdAt,
    };
  }

  @Get(':checkId')
  @ApiOperation({ summary: '오탈자 검증 결과 상세' })
  @ApiOkResponse({ description: '오탈자 검증 결과 상세' })
  @ApiNotFoundResponse({ description: '검증 결과를 찾을 수 없습니다.' })
  async getCheckResult(
    @Param('minuteId', ParseIntPipe) minuteId: number,
    @Param('checkId', ParseIntPipe) checkId: number,
  ) {
    const check = await this.typoChecksService.getCheckResult(checkId);
    return {
      id: check.id,
      provider: check.provider,
      status: check.status,
      resultJson: check.resultJson ? JSON.parse(check.resultJson) : null,
      createdAt: check.createdAt,
      updatedAt: check.updatedAt,
    };
  }
}



import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import { MinuteReviewResponseDto } from '../minutes/dto/minute-review-response.dto';
import { CreateReviewDto } from './dto/create-review.dto';
import { ListReviewsQueryDto } from './dto/list-reviews-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: '검토 내역 목록 조회' })
  @ApiOkResponse({ type: MinuteReviewResponseDto, isArray: true })
  findAll(
    @Query() query: ListReviewsQueryDto,
  ): Promise<MinuteReviewResponseDto[]> {
    return this.reviewsService.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: '검토 내역 등록' })
  @ApiCreatedResponse({ type: MinuteReviewResponseDto })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.USER)
  create(
    @Body() dto: CreateReviewDto,
  ): Promise<MinuteReviewResponseDto> {
    return this.reviewsService.create(dto);
  }
}



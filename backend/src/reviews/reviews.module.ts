import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import { MinuteReviewEntity } from '../database/entities/review.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { DepartmentEntity } from '../database/entities/department.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MinuteReviewEntity,
      MinuteEntity,
      DepartmentEntity,
    ]),
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}



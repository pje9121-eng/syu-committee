import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendaReviewRequestEntity } from '../database/entities/agenda-review-request.entity';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AgendaReviewRequestsController } from './agenda-review-requests.controller';
import { AgendaReviewRequestsService } from './agenda-review-requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AgendaReviewRequestEntity,
      AgendaItemEntity,
      DepartmentEntity,
      UserEntity,
    ]),
  ],
  controllers: [AgendaReviewRequestsController],
  providers: [AgendaReviewRequestsService],
  exports: [AgendaReviewRequestsService],
})
export class AgendaReviewRequestsModule {}


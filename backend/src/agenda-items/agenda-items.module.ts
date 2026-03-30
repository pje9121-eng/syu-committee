import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { MeetingEntity } from '../database/entities/meeting.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AgendaItemsController } from './agenda-items.controller';
import { AgendaItemsService } from './agenda-items.service';
import { PdfModule } from '../pdf/pdf.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AgendaItemEntity,
      MeetingEntity,
      MinuteEntity,
      DepartmentEntity,
      UserEntity,
    ]),
    PdfModule,
  ],
  controllers: [AgendaItemsController],
  providers: [AgendaItemsService],
  exports: [AgendaItemsService],
})
export class AgendaItemsModule {}





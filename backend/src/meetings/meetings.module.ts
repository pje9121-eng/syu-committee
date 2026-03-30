import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MeetingsService } from './meetings.service';
import { MeetingsController } from './meetings.controller';
import { 
  MeetingEntity, 
  MeetingParticipantEntity, 
  CommitteeEntity, 
  UserEntity,
  MinuteEntity,
  AgendaItemEntity,
} from '../database/entities';
import { PdfModule } from '../pdf/pdf.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MeetingEntity,
      MeetingParticipantEntity,
      CommitteeEntity,
      UserEntity,
      MinuteEntity,
      AgendaItemEntity,
    ]),
    PdfModule,
  ],
  controllers: [MeetingsController],
  providers: [MeetingsService],
  exports: [MeetingsService],
})
export class MeetingsModule {}

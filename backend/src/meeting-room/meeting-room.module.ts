import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MeetingRoomService } from './meeting-room.service';
import { MeetingRoomController } from './meeting-room.controller';
import {
  MeetingEntity,
  MeetingParticipantEntity,
  AgendaItemEntity,
  AgendaVoteEntity,
  MeetingChatMessageEntity,
  UserEntity,
  DepartmentEntity,
} from '../database/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MeetingEntity,
      MeetingParticipantEntity,
      AgendaItemEntity,
      AgendaVoteEntity,
      MeetingChatMessageEntity,
      UserEntity,
      DepartmentEntity,
    ]),
  ],
  controllers: [MeetingRoomController],
  providers: [MeetingRoomService],
  exports: [MeetingRoomService],
})
export class MeetingRoomModule {}

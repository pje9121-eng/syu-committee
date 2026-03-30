import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinalMinutesEntity } from '../database/entities/final-minutes.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { UserEntity } from '../database/entities/user.entity';
import { FinalMinutesController } from './final-minutes.controller';
import { FinalMinutesService } from './final-minutes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FinalMinutesEntity,
      MinuteEntity,
      AgendaItemEntity,
      UserEntity,
    ]),
  ],
  controllers: [FinalMinutesController],
  providers: [FinalMinutesService],
  exports: [FinalMinutesService],
})
export class FinalMinutesModule {}


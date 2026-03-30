import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MinuteEntity } from '../database/entities/minute.entity';
import { TypoCheckEntity } from '../database/entities/typo-check.entity';
import { SpellCheckController, TypoChecksController } from './typo-checks.controller';
import { TypoChecksService } from './typo-checks.service';

@Module({
  imports: [TypeOrmModule.forFeature([TypoCheckEntity, MinuteEntity])],
  controllers: [TypoChecksController, SpellCheckController],
  providers: [TypoChecksService],
  exports: [TypoChecksService],
})
export class TypoChecksModule {}



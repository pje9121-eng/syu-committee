import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GuidelineEntity } from '../database/entities/guideline.entity';
import { UserEntity } from '../database/entities/user.entity';
import { GuidelinesController } from './guidelines.controller';
import { GuidelinesService } from './guidelines.service';

@Module({
  imports: [TypeOrmModule.forFeature([GuidelineEntity, UserEntity])],
  controllers: [GuidelinesController],
  providers: [GuidelinesService],
  exports: [GuidelinesService],
})
export class GuidelinesModule {}




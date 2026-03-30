import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendaTemplateEntity } from '../database/entities/agenda-template.entity';
import { UserEntity } from '../database/entities/user.entity';
import { AgendaTemplatesController } from './agenda-templates.controller';
import { AgendaTemplatesService } from './agenda-templates.service';

@Module({
  imports: [TypeOrmModule.forFeature([AgendaTemplateEntity, UserEntity])],
  controllers: [AgendaTemplatesController],
  providers: [AgendaTemplatesService],
  exports: [AgendaTemplatesService],
})
export class AgendaTemplatesModule {}


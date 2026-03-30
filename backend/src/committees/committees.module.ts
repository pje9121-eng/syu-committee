import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommitteeEntity } from '../database/entities/committee.entity';
import { CommitteeMemberEntity } from '../database/entities/committee-member.entity';
import { CommitteeTermEntity } from '../database/entities/committee-term.entity';
import { CommitteeTermMemberEntity } from '../database/entities/committee-term-member.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CommitteesController } from './committees.controller';
import { CommitteesService } from './committees.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CommitteeEntity,
      CommitteeMemberEntity,
      CommitteeTermEntity,
      CommitteeTermMemberEntity,
      UserEntity,
    ]),
  ],
  controllers: [CommitteesController],
  providers: [CommitteesService],
  exports: [CommitteesService],
})
export class CommitteesModule {}





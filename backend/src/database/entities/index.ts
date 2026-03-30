import type { EntitySchema } from 'typeorm';
import { AgendaItemEntity } from './agenda-item.entity';
import { AgendaReviewRequestEntity } from './agenda-review-request.entity';
import { AgendaTemplateEntity } from './agenda-template.entity';
import { CommitteeEntity } from './committee.entity';
import { DepartmentEntity } from './department.entity';
import { EmailLogEntity } from './email-log.entity';
import { FinalMinutesEntity } from './final-minutes.entity';
import { GuidelineEntity } from './guideline.entity';
import { LawArticleEntity } from './law-article.entity';
import { MeetingEntity } from './meeting.entity';
import { MeetingParticipantEntity } from './meeting-participant.entity';
import { MinuteEntity } from './minute.entity';
import { MinuteReviewEntity } from './review.entity';
import { MinuteReviewerEntity } from './minute-reviewer.entity';
import { PdfTextChunkEntity } from './pdf-text-chunk.entity';
import { SearchIndexEntity } from './search-index.entity';
import { TypoCheckEntity } from './typo-check.entity';
import { UserEntity } from './user.entity';
import { AgendaVoteEntity } from './agenda-vote.entity';
import { CommitteeMemberEntity } from './committee-member.entity';
import { MeetingChatMessageEntity } from './meeting-chat-message.entity';
import { CommitteeTermEntity } from './committee-term.entity';
import { CommitteeTermMemberEntity } from './committee-term-member.entity';

export const ENTITIES = [
  AgendaItemEntity,
  AgendaReviewRequestEntity,
  AgendaTemplateEntity,
  AgendaVoteEntity,
  CommitteeEntity,
  CommitteeTermEntity,
  CommitteeTermMemberEntity,
  CommitteeMemberEntity,
  DepartmentEntity,
  EmailLogEntity,
  FinalMinutesEntity,
  GuidelineEntity,
  LawArticleEntity,
  MeetingChatMessageEntity,
  MeetingEntity,
  MeetingParticipantEntity,
  MinuteEntity,
  MinuteReviewEntity,
  MinuteReviewerEntity,
  PdfTextChunkEntity,
  SearchIndexEntity,
  TypoCheckEntity,
  UserEntity,
] satisfies (Function | string | EntitySchema<any>)[];

export {
  AgendaItemEntity,
  AgendaReviewRequestEntity,
  AgendaTemplateEntity,
  AgendaVoteEntity,
  CommitteeEntity,
  CommitteeTermEntity,
  CommitteeTermMemberEntity,
  CommitteeMemberEntity,
  DepartmentEntity,
  EmailLogEntity,
  FinalMinutesEntity,
  GuidelineEntity,
  LawArticleEntity,
  MeetingChatMessageEntity,
  MeetingEntity,
  MeetingParticipantEntity,
  MinuteEntity,
  MinuteReviewEntity,
  MinuteReviewerEntity,
  PdfTextChunkEntity,
  SearchIndexEntity,
  TypoCheckEntity,
  UserEntity,
};

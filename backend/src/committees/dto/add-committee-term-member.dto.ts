import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { CommitteeMemberRole } from '../../database/entities/committee-member.entity';

export class AddCommitteeTermMemberDto {
  @ApiProperty({ description: '위원 ID' })
  @IsInt()
  userId: number;

  @ApiPropertyOptional({
    description: '위원 역할',
    enum: CommitteeMemberRole,
    default: CommitteeMemberRole.MEMBER,
  })
  @IsOptional()
  @IsEnum(CommitteeMemberRole)
  role?: CommitteeMemberRole;

  @ApiPropertyOptional({ description: 'SSO 식별자(사번/이메일 등)' })
  @IsOptional()
  @IsString()
  ssoIdentifier?: string;

  @ApiPropertyOptional({ description: '활성 상태', default: true })
  @IsOptional()
  @IsEnum(['active', 'inactive'])
  status?: 'active' | 'inactive';
}

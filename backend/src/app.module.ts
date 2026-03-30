import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { join } from 'path';
import { IpWhitelistGuard } from './common/guards/ip-whitelist.guard';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AgendaItemsModule } from './agenda-items/agenda-items.module';
import { AgendaReviewRequestsModule } from './agenda-review-requests/agenda-review-requests.module';
import { AgendaTemplatesModule } from './agenda-templates/agenda-templates.module';
import { AuthModule } from './auth/auth.module';
import { CommitteesModule } from './committees/committees.module';
import configuration from './config/configuration';
import { validationSchema } from './config/validation.schema';
import { DatabaseModule } from './database/database.module';
import { DepartmentsModule } from './departments/departments.module';
import { FinalMinutesModule } from './final-minutes/final-minutes.module';
import { GuidelinesModule } from './guidelines/guidelines.module';
import { HealthModule } from './health/health.module';
import { MeetingRoomModule } from './meeting-room/meeting-room.module';
import { MeetingsModule } from './meetings/meetings.module';
import { MinutesModule } from './minutes/minutes.module';
import { TypoChecksModule } from './typo-checks/typo-checks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      validationOptions: {
        abortEarly: false,
      },
      envFilePath: ['.env'],
    }),
    // Rate Limiting 설정 (60초당 500개 요청)
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60초
        limit: 500, // 60초당 500개 요청
      },
    ]),
    // 정적 파일 서빙 (PDF 등)
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: {
        index: false,
      },
    }),
    DatabaseModule,
    DepartmentsModule,
    CommitteesModule,
    MeetingRoomModule,
    MeetingsModule,
    MinutesModule,
    AgendaItemsModule,
    AgendaReviewRequestsModule,
    AgendaTemplatesModule,
    AuthModule,
    UsersModule,
    FinalMinutesModule,
    GuidelinesModule,
    TypoChecksModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // 전역 IP 제한 Guard (교내 네트워크만 허용)
    {
      provide: APP_GUARD,
      useClass: IpWhitelistGuard,
    },
    // 전역 Rate Limiting Guard
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

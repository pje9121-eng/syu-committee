import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DatabaseConfig } from '../config/configuration';
import { StartupSchemaEnsureService } from './startup-schema-ensure.service';
import { ENTITIES } from './entities';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (
        configService: ConfigService,
      ): Promise<TypeOrmModuleOptions> => {
        const db = configService.get<DatabaseConfig>('database');

        if (!db) {
          throw new Error('Database configuration is not defined');
        }

        return {
          type: 'mysql',
          host: db.host,
          port: db.port,
          username: db.username,
          password: db.password,
          database: db.name,
          synchronize: false, // 수동 마이그레이션 사용
          logging: db.logging,
          autoLoadEntities: true,
          entities: ENTITIES,
          timezone: 'Z',
          charset: 'utf8mb4_unicode_ci',
        } satisfies TypeOrmModuleOptions;
      },
    }),
  ],
  providers: [StartupSchemaEnsureService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}


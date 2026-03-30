import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UserEntity } from '../database/entities/user.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { AuthConfig } from '../config/configuration';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([UserEntity, DepartmentEntity]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const authConfig = configService.get<AuthConfig>('auth');
        const expiresIn =
          (authConfig?.jwtExpiresIn ?? '1h') as StringValue | number | undefined;
        const signOptions: JwtSignOptions = {
          expiresIn,
        };
        return {
          secret: authConfig?.jwtSecret,
          signOptions,
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}


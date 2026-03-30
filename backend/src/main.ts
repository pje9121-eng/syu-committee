import { ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppSettingsConfig } from './config/configuration';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger:
      process.env.NODE_ENV === 'production'
        ? ['error', 'warn', 'log']
        : ['error', 'warn', 'log', 'debug', 'verbose'],
  });
  const configService = app.get(ConfigService);
  const appConfig = configService.get<AppSettingsConfig>('app');

  if (!appConfig) {
    throw new Error('Application configuration is not defined');
  }

  const corsOrigins = appConfig.corsOrigins
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const extraCorsOrigins = [
    'http://162.120.184.40:4022',
    'http://162.120.184.40:3022',
    'http://1.231.27.35:4022',
    'http://1.231.27.35:3022',
  ];
  const allowedCorsOrigins =
    corsOrigins && corsOrigins.length > 0
      ? Array.from(new Set([...corsOrigins, ...extraCorsOrigins]))
      : undefined;

  app.enableCors({
    origin: allowedCorsOrigins ?? true,
    credentials: true,
  });

  const globalPrefix = appConfig.globalPrefix ?? 'api';
  app.setGlobalPrefix(globalPrefix);

  // 전역 Exception Filter 적용
  app.useGlobalFilters(new AllExceptionsFilter());

  // 전역 Validation Pipe 적용 (보안 강화)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // DTO에 없는 속성 제거
      forbidNonWhitelisted: true, // DTO에 없는 속성 있으면 에러
      transform: true, // 자동 타입 변환
      disableErrorMessages: process.env.NODE_ENV === 'production', // 프로덕션에서 상세 에러 숨김
      transformOptions: {
        enableImplicitConversion: true,
      },
      validationError: {
        target: false, // 에러 응답에서 target 제거
        value: false, // 에러 응답에서 value 제거
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('SYU 행정위원회 API')
    .setDescription('삼육대학교 행정위원회 회의록 포털 백엔드 API 문서')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addServer(`http://localhost:${appConfig.port}/${globalPrefix}`)
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
    useGlobalPrefix: true,
  });

  await app.listen(appConfig.port ?? 3022);
}
bootstrap();

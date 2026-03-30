/**
 * 일회성 유지보수: meetings 테이블 전체 삭제 (FK CASCADE는 DB 스키마 따름)
 * 실행: cd backend && npx ts-node --transpile-only scripts/clear-all-meetings.ts
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import { MeetingEntity } from '../src/database/entities/meeting.entity';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const ds = app.get(DataSource);
    const result = await ds
      .createQueryBuilder()
      .delete()
      .from(MeetingEntity)
      .execute();
    const n = result.affected ?? 0;
    console.log(`meetings deleted: ${n}`);
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

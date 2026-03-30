/**
 * 모든 agenda_items(수정결의 포함) 및 agenda_votes 정리.
 * 실행: npm run build && node dist/src/cli/purge-all-agenda-items.js
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DataSource } from 'typeorm';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const ds = app.get(DataSource);

    try {
      await ds.query('DELETE FROM `agenda_votes`');
    } catch {
      /* 테이블 없을 수 있음 */
    }

    await ds.query(
      'DELETE FROM `agenda_items` WHERE `amendment_of_id` IS NOT NULL',
    );
    const del = await ds.query('DELETE FROM `agenda_items`');
    const n2 =
      typeof del === 'object' &&
      del !== null &&
      'affectedRows' in del &&
      typeof (del as { affectedRows: unknown }).affectedRows === 'number'
        ? (del as { affectedRows: number }).affectedRows
        : 0;
    console.log(
      `purge-all-agenda-items: amendment rows removed first, then all; last DELETE affectedRows=${n2}`,
    );
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

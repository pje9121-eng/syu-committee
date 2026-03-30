/**
 * agenda_items 테이블에 수정결의(Amendment) 컬럼이 없을 때 추가합니다.
 * 실행: cd backend && npx ts-node --transpile-only scripts/ensure-agenda-amendment-columns.ts
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

async function columnExists(
  ds: DataSource,
  table: string,
  column: string,
): Promise<boolean> {
  const rows = await ds.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column],
  );
  return rows.length > 0;
}

async function fkExists(ds: DataSource, name: string): Promise<boolean> {
  const rows = await ds.query(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'agenda_items'
       AND CONSTRAINT_TYPE = 'FOREIGN KEY' AND CONSTRAINT_NAME = ?`,
    [name],
  );
  return rows.length > 0;
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const ds = app.get(DataSource);
    const table = 'agenda_items';

    if (!(await columnExists(ds, table, 'amendment_of_id'))) {
      await ds.query(
        `ALTER TABLE \`${table}\` ADD COLUMN \`amendment_of_id\` int NULL`,
      );
      console.log('added amendment_of_id');
    }

    if (!(await columnExists(ds, table, 'amendment_sequence'))) {
      await ds.query(
        `ALTER TABLE \`${table}\` ADD COLUMN \`amendment_sequence\` int NOT NULL DEFAULT 1`,
      );
      console.log('added amendment_sequence');
    }

    if (!(await columnExists(ds, table, 'amendment_reason'))) {
      await ds.query(
        `ALTER TABLE \`${table}\` ADD COLUMN \`amendment_reason\` text NULL`,
      );
      console.log('added amendment_reason');
    }

    const fkName = 'FK_agenda_items_amendment_of';
    if (!(await fkExists(ds, fkName))) {
      await ds.query(
        `ALTER TABLE \`${table}\`
         ADD CONSTRAINT \`${fkName}\` FOREIGN KEY (\`amendment_of_id\`) REFERENCES \`${table}\`(\`id\`) ON DELETE CASCADE`,
      );
      console.log(`added foreign key ${fkName}`);
    }

    console.log('agenda_items amendment columns OK');
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

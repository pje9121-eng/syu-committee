import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, QueryRunner } from 'typeorm';

/**
 * synchronize: false 환경에서 엔티티 대비 누락된 컬럼을 보정합니다.
 */
@Injectable()
export class StartupSchemaEnsureService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StartupSchemaEnsureService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    try {
      await this.ensureColumn(
        qr,
        'agenda_items',
        'handling_department_ids',
        `ALTER TABLE agenda_items
         ADD COLUMN handling_department_ids JSON NULL
           COMMENT '담당 부서 ID 배열'`,
      );
      await this.ensureColumn(
        qr,
        'departments',
        'code',
        `ALTER TABLE departments
         ADD COLUMN code VARCHAR(32) NULL
           COMMENT '행정 부서 코드'`,
      );
    } finally {
      await qr.release();
    }
  }

  private async ensureColumn(
    qr: QueryRunner,
    tableName: string,
    columnName: string,
    alterSql: string,
  ): Promise<void> {
    const rows = await qr.query(
      `SELECT 1 AS ok FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ?
         AND COLUMN_NAME = ?
       LIMIT 1`,
      [tableName, columnName],
    );
    if (Array.isArray(rows) && rows.length > 0) {
      return;
    }

    this.logger.warn(
      `${tableName}.${columnName} 컬럼이 없습니다. DDL을 적용합니다.`,
    );
    try {
      await qr.query(alterSql);
      this.logger.log(`${tableName}.${columnName} 추가 완료`);
    } catch (err: unknown) {
      const anyErr = err as { code?: string; errno?: number };
      if (
        anyErr?.code === 'ER_DUP_FIELDNAME' ||
        anyErr?.errno === 1060
      ) {
        this.logger.log(`${tableName}.${columnName} 는 이미 존재합니다.`);
        return;
      }
      this.logger.error(
        `${tableName}.${columnName} 스키마 보정 실패. DB 권한·상태를 확인하세요.`,
        err,
      );
      throw err;
    }
  }
}

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as ExcelJS from 'exceljs';
import { AgendaTemplateEntity } from '../database/entities/agenda-template.entity';
import { UserEntity } from '../database/entities/user.entity';
import { CreateAgendaTemplateDto } from './dto/create-agenda-template.dto';
import { UpdateAgendaTemplateDto } from './dto/update-agenda-template.dto';
import type { AgendaContent, AgendaTableBlock } from '../database/entities/agenda-item.entity';

@Injectable()
export class AgendaTemplatesService {
  constructor(
    @InjectRepository(AgendaTemplateEntity)
    private readonly templateRepository: Repository<AgendaTemplateEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async findAll(activeOnly = false): Promise<AgendaTemplateEntity[]> {
    const where = activeOnly ? { isActive: true } : {};
    return this.templateRepository.find({
      where,
      relations: ['createdBy'],
      order: { displayOrder: 'ASC', createdAt: 'DESC' },
    });
  }

  async findOne(id: number): Promise<AgendaTemplateEntity> {
    const template = await this.templateRepository.findOne({
      where: { id },
      relations: ['createdBy'],
    });

    if (!template) {
      throw new NotFoundException('템플릿을 찾을 수 없습니다.');
    }

    return template;
  }

  async create(
    dto: CreateAgendaTemplateDto,
    userId: number,
  ): Promise<AgendaTemplateEntity> {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    const maxOrder = await this.templateRepository
      .createQueryBuilder('t')
      .select('MAX(t.displayOrder)', 'max')
      .getRawOne();
    const nextOrder = (maxOrder?.max ?? -1) + 1;

    const template = this.templateRepository.create({
      ...dto,
      displayOrder: nextOrder,
      createdBy: user ?? undefined,
    });

    return this.templateRepository.save(template);
  }

  async update(
    id: number,
    dto: UpdateAgendaTemplateDto,
  ): Promise<AgendaTemplateEntity> {
    const template = await this.findOne(id);

    Object.assign(template, dto);

    return this.templateRepository.save(template);
  }

  async reorder(orderedIds: number[]): Promise<void> {
    const promises = orderedIds.map((id, index) =>
      this.templateRepository.update(id, { displayOrder: index }),
    );
    await Promise.all(promises);
  }

  async remove(id: number): Promise<void> {
    const template = await this.findOne(id);
    // Soft delete - isActive를 false로 설정
    template.isActive = false;
    await this.templateRepository.save(template);
  }

  async hardRemove(id: number): Promise<void> {
    const template = await this.findOne(id);
    await this.templateRepository.remove(template);
  }

  /**
   * 템플릿 기반 예시 엑셀(.xlsx) 생성
   * - 템플릿의 표 블록(table)을 시트로 변환
   * - 헤더 행 스타일, 샘플 데이터, 열 너비 자동 설정
   */
  async generateExampleXlsx(id: number): Promise<{ buffer: Buffer; filename: string }> {
    const template = await this.findOne(id);
    const content: AgendaContent = template.contentJson;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = '삼육대학교 행정위원회 포털';
    workbook.created = new Date();

    // 표 블록만 추출
    const tableBlocks = content.blocks.filter(
      (b): b is AgendaTableBlock => b.type === 'table',
    );

    if (tableBlocks.length === 0) {
      // 표가 없는 경우: 텍스트 블록으로 단순 시트 생성
      const ws = workbook.addWorksheet('안건');
      // 가이드 행
      ws.getCell('A1').value = `[${template.name}] 안건 작성 양식`;
      ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF1A365D' } };
      ws.mergeCells('A1:C1');
      if (template.description) {
        ws.getCell('A2').value = template.description;
        ws.getCell('A2').font = { size: 10, color: { argb: 'FF666666' } };
        ws.mergeCells('A2:C2');
      }
      // 기본 컬럼: 항목키, 내용, 순서
      const headerRow = ws.getRow(4);
      headerRow.values = ['항목키', '내용', '순서'];
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1A365D' },
      };
      headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
      headerRow.height = 28;

      // 텍스트 블록에서 샘플 추출
      const textBlocks = content.blocks.filter((b) => b.type === 'paragraph');
      textBlocks.forEach((block, idx) => {
        if (block.type === 'paragraph') {
          const firstLine = block.text.split('\n')[0].replace(/^\d+\.\s*/, '').trim();
          ws.getRow(5 + idx).values = [firstLine || `항목 ${idx + 1}`, '', idx + 1];
        }
      });

      ws.columns = [
        { width: 20 },
        { width: 50 },
        { width: 8 },
      ];
    } else {
      // 표가 있는 경우: 각 표 블록을 시트로 생성
      tableBlocks.forEach((tableBlock, tableIndex) => {
        const sheetName = (tableBlock.caption || `표${tableIndex + 1}`).substring(0, 31);
        const ws = workbook.addWorksheet(sheetName);

        // 가이드 행 (첫 번째 시트에만)
        if (tableIndex === 0) {
          ws.getCell('A1').value = `[${template.name}] - ${sheetName}`;
          ws.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF1A365D' } };
          ws.mergeCells(1, 1, 1, tableBlock.columns);
          if (template.description) {
            ws.getCell('A2').value = template.description;
            ws.getCell('A2').font = { size: 10, color: { argb: 'FF666666' }, italic: true };
            ws.mergeCells(2, 1, 2, tableBlock.columns);
          }
        } else {
          ws.getCell('A1').value = sheetName;
          ws.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF1A365D' } };
          ws.mergeCells(1, 1, 1, tableBlock.columns);
        }

        const startRow = tableIndex === 0 && template.description ? 4 : 3;

        // 표 데이터 작성
        tableBlock.rows.forEach((row, rowIdx) => {
          const excelRow = ws.getRow(startRow + rowIdx);

          row.forEach((cell, colIdx) => {
            const excelCell = excelRow.getCell(colIdx + 1);

            // 셀 내용 (샘플 데이터 생성)
            if (cell.text) {
              excelCell.value = cell.text;
            } else if (rowIdx > 0 && !cell.isHeader) {
              // 빈 데이터 셀에 샘플 추가
              const headerCell = tableBlock.rows[0]?.[colIdx];
              if (headerCell) {
                excelCell.value = this.getSampleValue(headerCell.text);
              }
            }

            // 셀 스타일
            if (cell.isHeader) {
              excelCell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
              excelCell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF1A365D' },
              };
              excelCell.alignment = {
                horizontal: 'center',
                vertical: 'middle',
                wrapText: true,
              };
            } else {
              excelCell.font = { size: 11 };
              excelCell.alignment = {
                horizontal: (cell.align as ExcelJS.Alignment['horizontal']) || 'left',
                vertical: 'middle',
                wrapText: true,
              };
            }

            // 테두리
            excelCell.border = {
              top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
              left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
              bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
              right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
            };

            // colspan/rowspan
            if (cell.colSpan && cell.colSpan > 1) {
              ws.mergeCells(
                startRow + rowIdx,
                colIdx + 1,
                startRow + rowIdx,
                colIdx + cell.colSpan,
              );
            }
            if (cell.rowSpan && cell.rowSpan > 1) {
              ws.mergeCells(
                startRow + rowIdx,
                colIdx + 1,
                startRow + rowIdx + cell.rowSpan - 1,
                colIdx + 1,
              );
            }
          });

          const isHeaderRow = row.some((c) => c.isHeader);
          excelRow.height = isHeaderRow ? 30 : 24;
        });

        // 열 너비 자동 설정
        for (let c = 1; c <= tableBlock.columns; c++) {
          const headerText = tableBlock.rows[0]?.[c - 1]?.text || '';
          const width = Math.max(12, Math.min(30, headerText.length * 2 + 4));
          ws.getColumn(c).width = width;
        }
      });
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const safeName = template.name.replace(/[^가-힣a-zA-Z0-9\s]/g, '').trim();
    const filename = `안건양식_${safeName}.xlsx`;

    return { buffer, filename };
  }

  /**
   * 헤더 텍스트 기반 샘플 값 생성
   */
  private getSampleValue(headerText: string): string {
    const lower = headerText.replace(/\s/g, '').toLowerCase();
    if (lower.includes('성명') || lower.includes('이름')) return '홍길동';
    if (lower.includes('소속')) return '컴퓨터공학과';
    if (lower.includes('직위')) return '조교';
    if (lower.includes('기간') || lower.includes('시작일') || lower.includes('종료일') || lower.includes('일자'))
      return '2026-03-01';
    if (lower.includes('장소')) return '삼육대학교 본관';
    if (lower.includes('목적')) return '학술대회 참석';
    if (lower.includes('인원')) return '30';
    if (lower.includes('금액') || lower.includes('단가') || lower.includes('사용료')) return '1,000,000';
    if (lower.includes('수량')) return '1';
    if (lower.includes('품목')) return '노트북';
    if (lower.includes('규격')) return '최신사양';
    if (lower.includes('사업명')) return '주요 사업명 예시';
    if (lower.includes('사업내용')) return '상세 사업내용 기재';
    if (lower.includes('업체') || lower.includes('계약')) return '(주)삼육테크';
    if (lower.includes('계정') || lower.includes('과목')) return '일반수용비';
    if (lower.includes('비고')) return '';
    return '';
  }

  // 기본 템플릿 시드
  async seedDefaultTemplates(userId: number): Promise<{ created: number; message: string }> {
    const existing = await this.templateRepository.count();
    if (existing > 0) {
      return { created: 0, message: `이미 ${existing}개의 템플릿이 존재합니다.` };
    }

    const templates = [
      {
        name: '계약 연장 요청',
        description: '주요 언론사 뉴스 저작물 사용 계약 연장 등 계약 관련 안건',
        contentJson: {
          blocks: [
            {
              type: 'paragraph' as const,
              text: '1. 사업 목적\n\n학교 홈페이지 등에 뉴스 콘텐츠를 제공하여 학생 및 교직원에게 유용한 정보를 제공하고자 함.',
            },
            {
              type: 'table' as const,
              caption: '사업 개요',
              columns: 4,
              rows: [
                [
                  { text: '구분', isHeader: true, align: 'center' as const },
                  { text: '사업내용', isHeader: true, align: 'center' as const },
                  { text: '견적업체', isHeader: true, align: 'center' as const },
                  { text: '금액(부가세 포함)', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '계약 연장', align: 'center' as const },
                  { text: '', align: 'left' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'right' as const },
                ],
                [
                  { text: '합계', isHeader: true, colSpan: 3, align: 'center' as const },
                  { text: '', align: 'right' as const },
                ],
              ],
            },
            {
              type: 'paragraph' as const,
              text: '2. 계약 기간: \n\n3. 계약 방법: 수의계약\n\n4. 예산 과목: ',
            },
          ],
        },
      },
      {
        name: '조교 인사 변경',
        description: '조교 퇴직, 임용, 연장 관련 인사 안건',
        contentJson: {
          blocks: [
            {
              type: 'paragraph' as const,
              text: '1. 안건 개요\n\n다음과 같이 조교 인사 변경을 심의 요청합니다.',
            },
            {
              type: 'table' as const,
              caption: '퇴직',
              columns: 5,
              rows: [
                [
                  { text: '성명', isHeader: true, align: 'center' as const },
                  { text: '소속', isHeader: true, align: 'center' as const },
                  { text: '직위', isHeader: true, align: 'center' as const },
                  { text: '퇴직일', isHeader: true, align: 'center' as const },
                  { text: '비고', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '조교', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                ],
              ],
            },
            {
              type: 'table' as const,
              caption: '임용',
              columns: 5,
              rows: [
                [
                  { text: '성명', isHeader: true, align: 'center' as const },
                  { text: '소속', isHeader: true, align: 'center' as const },
                  { text: '직위', isHeader: true, align: 'center' as const },
                  { text: '임용일', isHeader: true, align: 'center' as const },
                  { text: '비고', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '조교', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                ],
              ],
            },
            {
              type: 'table' as const,
              caption: '연장',
              columns: 6,
              rows: [
                [
                  { text: '성명', isHeader: true, align: 'center' as const },
                  { text: '소속', isHeader: true, align: 'center' as const },
                  { text: '직위', isHeader: true, align: 'center' as const },
                  { text: '연장시작일', isHeader: true, align: 'center' as const },
                  { text: '연장종료일', isHeader: true, align: 'center' as const },
                  { text: '비고', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '조교', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                ],
              ],
            },
          ],
        },
      },
      {
        name: '교원 해외 출장',
        description: '교원 해외 출장 승인 요청 안건',
        contentJson: {
          blocks: [
            {
              type: 'paragraph' as const,
              text: '1. 안건 개요\n\n다음과 같이 교원 해외 출장 승인을 심의 요청합니다.',
            },
            {
              type: 'table' as const,
              caption: '해외 출장 계획',
              columns: 6,
              rows: [
                [
                  { text: '성명', isHeader: true, align: 'center' as const },
                  { text: '소속', isHeader: true, align: 'center' as const },
                  { text: '출장목적', isHeader: true, align: 'center' as const },
                  { text: '기간', isHeader: true, align: 'center' as const },
                  { text: '장소', isHeader: true, align: 'center' as const },
                  { text: '비고', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                ],
              ],
            },
            {
              type: 'paragraph' as const,
              text: '2. 출장 경비\n\n- 항공료: \n- 숙박비: \n- 일비: \n- 합계: ',
            },
            {
              type: 'paragraph' as const,
              text: '3. 예산 출처: ',
            },
          ],
        },
      },
      {
        name: '물품 구매 요청',
        description: '각종 물품 및 장비 구매 관련 안건',
        contentJson: {
          blocks: [
            {
              type: 'paragraph' as const,
              text: '1. 사업 목적\n\n실습실 환경 개선 및 교육 품질 향상을 위한 장비 구매',
            },
            {
              type: 'table' as const,
              caption: '구매 물품 목록',
              columns: 5,
              rows: [
                [
                  { text: '품목', isHeader: true, align: 'center' as const },
                  { text: '규격', isHeader: true, align: 'center' as const },
                  { text: '수량', isHeader: true, align: 'center' as const },
                  { text: '단가', isHeader: true, align: 'center' as const },
                  { text: '금액', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'left' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'right' as const },
                  { text: '', align: 'right' as const },
                ],
                [
                  { text: '합계', isHeader: true, colSpan: 4, align: 'center' as const },
                  { text: '', align: 'right' as const },
                ],
              ],
            },
            {
              type: 'paragraph' as const,
              text: '2. 납품 희망일: \n\n3. 구매 방법: \n\n4. 예산 과목: ',
            },
          ],
        },
      },
      {
        name: '시설 사용 승인',
        description: '시설 사용 승인 안건용 템플릿',
        contentJson: {
          blocks: [
            {
              type: 'paragraph' as const,
              text: '1. 안건 개요\n\n다음과 같이 시설 사용을 승인 요청합니다.',
            },
            {
              type: 'table' as const,
              caption: '시설 사용 내역',
              columns: 6,
              rows: [
                [
                  { text: '사용자', isHeader: true, align: 'center' as const },
                  { text: '목적', isHeader: true, align: 'center' as const },
                  { text: '기간', isHeader: true, align: 'center' as const },
                  { text: '장소', isHeader: true, align: 'center' as const },
                  { text: '참가인원(명)', isHeader: true, align: 'center' as const },
                  { text: '사용료(원)', isHeader: true, align: 'center' as const },
                ],
                [
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'left' as const },
                  { text: '', align: 'center' as const },
                  { text: '', align: 'right' as const },
                ],
              ],
            },
            {
              type: 'paragraph' as const,
              text: '2. 특이사항: ',
            },
          ],
        },
      },
    ];

    let created = 0;
    for (const t of templates) {
      await this.create(t, userId);
      created++;
    }

    return { created, message: `${created}개의 기본 템플릿이 생성되었습니다.` };
  }
}


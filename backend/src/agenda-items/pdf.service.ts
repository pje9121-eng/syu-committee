import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import type { AgendaContent, AgendaCell } from '../database/entities/agenda-item.entity';

@Injectable()
export class PdfService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'agendas');

  constructor() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  /**
   * 안건 콘텐츠를 HTML로 변환
   */
  contentToHtml(
    content: AgendaContent,
    options?: {
      title?: string;
      documentNumber?: string;
      committeeName?: string;
      meetingDate?: string;
    },
  ): string {
    const blocks = content.blocks
      .map((block) => {
        if (block.type === 'paragraph') {
          return `<p style="margin: 12px 0; line-height: 1.6;">${this.escapeHtml(block.text)}</p>`;
        }

        if (block.type === 'table') {
          const tableHtml = block.rows
            .map((row) => {
              const cells = row
                .map((cell) => {
                  const tag = cell.isHeader ? 'th' : 'td';
                  const style = this.getCellStyle(cell);
                  const attrs: string[] = [];
                  if (cell.rowSpan && cell.rowSpan > 1)
                    attrs.push(`rowspan="${cell.rowSpan}"`);
                  if (cell.colSpan && cell.colSpan > 1)
                    attrs.push(`colspan="${cell.colSpan}"`);
                  return `<${tag} ${attrs.join(' ')} style="${style}">${this.escapeHtml(cell.text)}</${tag}>`;
                })
                .join('');
              return `<tr>${cells}</tr>`;
            })
            .join('');

          return `
            <div style="margin: 16px 0;">
              ${block.caption ? `<p style="font-weight: 600; margin-bottom: 8px;">${this.escapeHtml(block.caption)}</p>` : ''}
              <table style="width: 100%; border-collapse: collapse; border: 2px solid #003366;">
                <tbody>${tableHtml}</tbody>
              </table>
            </div>
          `;
        }

        return '';
      })
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          @font-face {
            font-family: 'Noto Sans KR';
            src: local('Noto Sans KR');
          }
          body {
            font-family: 'Noto Sans KR', 'Malgun Gothic', sans-serif;
            font-size: 12px;
            line-height: 1.5;
            padding: 40px;
            color: #333;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #003366;
            padding-bottom: 20px;
          }
          .doc-number {
            color: #003366;
            font-size: 18px;
            font-weight: bold;
            margin-bottom: 8px;
          }
          .title {
            font-size: 16px;
            font-weight: 600;
          }
          .meta {
            color: #666;
            font-size: 11px;
            margin-top: 8px;
          }
          table th, table td {
            border: 1px solid #ccc;
            padding: 8px 12px;
          }
          table th {
            background: #f0f7ff;
            color: #003366;
            font-weight: 600;
          }
        </style>
      </head>
      <body>
        ${
          options?.documentNumber || options?.title
            ? `
          <div class="header">
            ${options.documentNumber ? `<div class="doc-number">${this.escapeHtml(options.documentNumber)}</div>` : ''}
            ${options.title ? `<div class="title">${this.escapeHtml(options.title)}</div>` : ''}
            ${options.committeeName || options.meetingDate ? `<div class="meta">${[options.committeeName, options.meetingDate].filter(Boolean).join(' • ')}</div>` : ''}
          </div>
        `
            : ''
        }
        <div class="content">
          ${blocks}
        </div>
      </body>
      </html>
    `;
  }

  /**
   * HTML을 PDF로 변환 (puppeteer 사용)
   */
  async htmlToPdf(html: string): Promise<Buffer> {
    // puppeteer-core 동적 임포트
    const puppeteer = await import('puppeteer-core');
    
    // Chromium 실행 파일 경로 찾기
    const chromiumPath = this.findChromium();

    // 로컬 라이브러리 경로 설정
    const libsDir = path.join(process.cwd(), '.chrome', 'libs', 'usr', 'lib', 'x86_64-linux-gnu');
    const existingLdPath = process.env.LD_LIBRARY_PATH || '';
    const ldPath = existingLdPath ? `${libsDir}:${existingLdPath}` : libsDir;
    
    const browser = await puppeteer.default.launch({
      executablePath: chromiumPath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      env: {
        ...process.env,
        LD_LIBRARY_PATH: ldPath,
      },
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        margin: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm' },
        printBackground: true,
      });

      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  /**
   * PDF 파일 저장
   */
  async savePdf(pdfBuffer: Buffer, filename?: string): Promise<string> {
    const finalFilename = filename || `${randomUUID()}.pdf`;
    const filePath = path.join(this.uploadDir, finalFilename);
    fs.writeFileSync(filePath, pdfBuffer);
    return `/uploads/agendas/${finalFilename}`;
  }

  /**
   * Chromium 실행 파일 경로 찾기
   */
  private findChromium(): string {
    const possiblePaths: string[] = [];

    // @puppeteer/browsers로 설치된 Chrome 경로
    const chromeDir = path.join(process.cwd(), '.chrome');
    if (fs.existsSync(chromeDir)) {
      try {
        const entries = fs.readdirSync(path.join(chromeDir, 'chrome'), { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const chromePath = path.join(chromeDir, 'chrome', entry.name, 'chrome-linux64', 'chrome');
            possiblePaths.push(chromePath);
          }
        }
      } catch {
        // ignore
      }
    }

    // npm chromium 패키지 경로
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const chromium = require('chromium');
      if (chromium.path) possiblePaths.push(chromium.path);
    } catch {
      // ignore
    }

    possiblePaths.push(
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
    );

    if (process.env.CHROMIUM_PATH) {
      possiblePaths.push(process.env.CHROMIUM_PATH);
    }

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        return p;
      }
    }

    // 기본값
    return '/usr/bin/chromium-browser';
  }

  private getCellStyle(cell: AgendaCell): string {
    const styles: string[] = [];
    if (cell.align === 'center') styles.push('text-align: center');
    else if (cell.align === 'right') styles.push('text-align: right');
    else styles.push('text-align: left');

    if (cell.isHeader) {
      styles.push('background: #f0f7ff');
      styles.push('color: #003366');
      styles.push('font-weight: 600');
    }

    return styles.join('; ');
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
      .replace(/\n/g, '<br>');
  }
}


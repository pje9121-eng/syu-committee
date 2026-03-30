import { Injectable, Logger } from '@nestjs/common';
import * as puppeteer from 'puppeteer-core';
import type { AgendaContent, AgendaCell } from '../database/entities/agenda-item.entity';

/**
 * 안건 통합 PDF용 데이터 인터페이스
 */
export interface AgendaPdfData {
  title: string;
  content: AgendaContent;
  department?: string;
  submittedBy?: string;
  voteResult?: {
    approved: number;
    rejected: number;
    abstained: number;
    note?: string;
  };
}

/**
 * 회의록 PDF용 데이터 인터페이스
 */
export interface MinutesPdfData {
  title: string;
  meetingDate: string;
  location: string;
  committeeName: string;
  participants: Array<{
    name: string;
    role: string;
    department?: string;
  }>;
  agendas: AgendaPdfData[];
}

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  private getChromiumPath(): string {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path');

    const possiblePaths: string[] = [];

    // @puppeteer/browsers로 설치된 Chrome 경로 (glob 패턴)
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

    // npm chromium 패키지
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const chromium = require('chromium');
      if (chromium.path) possiblePaths.push(chromium.path);
    } catch {
      // ignore
    }

    // 시스템 경로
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
        this.logger.log(`Chrome/Chromium found at: ${p}`);
        return p;
      }
    }

    return '/usr/bin/chromium';
  }

  private async getBrowser() {
    const executablePath = this.getChromiumPath();

    // 로컬 라이브러리 경로 설정
    const path = require('path');
    const libsDir = path.join(process.cwd(), '.chrome', 'libs', 'usr', 'lib', 'x86_64-linux-gnu');
    const existingLdPath = process.env.LD_LIBRARY_PATH || '';
    const ldPath = existingLdPath ? `${libsDir}:${existingLdPath}` : libsDir;

    return await puppeteer.launch({
      executablePath,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      headless: true,
      env: {
        ...process.env,
        LD_LIBRARY_PATH: ldPath,
      },
    });
  }

  // ===== 공용 HTML 유틸리티 =====

  private escapeHtml(text: string): string {
    if (!text) return '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
      .replace(/\n/g, '<br>');
  }

  /** 화면·인쇄와 동일하게 금액 뒤 부가세 문구 */
  private appendVatIncludedForAmountDisplay(value: string): string {
    const v = (value || '').trim();
    if (!v || v === '—' || v === '-') return v;
    if (/VAT|vat|부가가치세|세액\s*포함|\(VAT\s*포함\)/.test(v)) return v;
    return `${v} (VAT 포함)`;
  }

  private getCellStyle(cell: AgendaCell): string {
    const pad =
      cell.isHeader && cell.headerSubtext ? '10px 12px' : '8px 12px';
    const styles: string[] = [`padding: ${pad}`, 'vertical-align: middle'];
    const ext = cell as AgendaCell & { columnKind?: string };
    const isMoneyCol =
      ext.columnKind === 'money' ||
      /^금액\s*\(\s*원\s*\)\s*:/.test(String(cell.text || ''));

    if (cell.isHeader) {
      styles.push('text-align: center');
    } else if (cell.align === 'center') {
      styles.push('text-align: center');
    } else if (cell.align === 'right') {
      styles.push('text-align: right');
    } else {
      styles.push('text-align: left');
    }

    if (cell.isHeader) {
      styles.push('background: #f1f5f9');
      styles.push('color: #334155');
      styles.push('font-weight: 600');
    } else {
      if (cell.rowTone === 'selected') {
        styles.push('background: #f8fafc');
      } else {
        styles.push('background: #ffffff');
      }
      if (isMoneyCol) {
        styles.push('font-weight: 500');
        styles.push('color: #334155');
      } else {
        styles.push('color: #334155');
      }
    }

    return styles.join('; ');
  }

  /** 헤더 2줄(메인 + 부가설명) 등 셀 내부 HTML */
  private formatTableCellInnerHtml(cell: AgendaCell): string {
    const sub = cell.headerSubtext?.trim();
    if (cell.isHeader && sub) {
      const main = this.escapeHtml(cell.text);
      const subEsc = this.escapeHtml(sub);
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;line-height:1.28;text-align:center;">
        <span style="font-weight:700;font-size:12px;letter-spacing:-0.02em;">${main}</span>
        <span style="font-size:10px;font-weight:600;color:#64748b;letter-spacing:0.02em;">${subEsc}</span>
      </div>`;
    }
    return this.escapeHtml(cell.text);
  }

  /** 화면 미리보기와 동일하게 구버전 견적 표 보정 */
  private upgradeEstimateTableRowsForPdf(rows: AgendaCell[][]): AgendaCell[][] {
    if (!rows.length || rows[0].length < 3) return rows;
    const h = rows[0];
    const h0 = (h[0]?.text || '').trim();
    const h1 = (h[1]?.text || '').trim();
    const h2raw = (h[2]?.text || '').replace(/\s/g, '');
    const looksEstimate =
      /선정/.test(h0) &&
      /업체/.test(h1) &&
      (/견적/.test(h2raw) || /VAT/.test(h2raw) || /금액/.test(h2raw));
    if (!looksEstimate) return rows;

    const fmtAmount = (raw: string, rowTone?: 'selected' | 'neutral'): AgendaCell => {
      const t = (raw || '').trim();
      if (/금액\s*\(\s*원\s*\)\s*:/.test(t)) {
        return {
          text: this.appendVatIncludedForAmountDisplay(t),
          align: 'center' as const,
          rowTone,
          columnKind: 'money',
        };
      }
      const n = Number(t.replace(/[^0-9]/g, '') || 0);
      const line =
        n > 0
          ? this.appendVatIncludedForAmountDisplay(
              `금액(원) : ${n.toLocaleString('ko-KR')}`,
            )
          : '금액(원) : —';
      return { text: line, align: 'center' as const, rowTone, columnKind: 'money' };
    };

    const head: AgendaCell[] = [
      { text: '선정', isHeader: true, align: 'center' as const },
      { text: '업체명', isHeader: true, align: 'center' as const },
      {
        text: '견적금액',
        headerSubtext: '원 · VAT 포함',
        isHeader: true,
        align: 'center' as const,
        columnKind: 'money',
      },
    ];

    const body: AgendaCell[][] = rows.slice(1).map((row) => {
      const r = [...row];
      while (r.length < 3) r.push({ text: '' });
      const sel = (r[0]?.text || '').includes('선정');
      const tone: 'selected' | 'neutral' | undefined = sel ? 'selected' : 'neutral';
      return [
        { ...r[0], text: r[0]?.text ?? '—', align: 'center' as const, rowTone: tone },
        { ...r[1], text: r[1]?.text ?? '—', align: 'center' as const, rowTone: tone },
        fmtAmount(r[2]?.text || '', tone),
      ];
    });

    return [head, ...body];
  }

  private splitBracketParagraph(text: string): { title: string; body: string } | null {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const m = /^\[(.+)]$/.exec((lines[0] || '').trim());
    if (!m || lines.length < 2) return null;
    return { title: m[1], body: lines.slice(1).join('\n') };
  }

  /** 미리보기 fieldRow 와 동일한 카드형 문단 */
  private formatAgendaParagraphBlock(text: string): string {
    const t = text.trim();
    if (/^금액\s*\(\s*원\s*\)\s*:/.test(t)) {
      const rest = t.replace(/^금액\s*\(\s*원\s*\)\s*:\s*/i, '').trim();
      const withVat = this.appendVatIncludedForAmountDisplay(rest);
      return `<div style="margin:0;padding:14px 18px;border:1px solid #e2e8f0;border-radius:10px;border-left:3px solid #1a365d;background:#fff;">
        <div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;">
          <span style="font-size:12px;font-weight:700;color:#1a365d;">금액(원)</span>
          <span style="color:#64748b;font-weight:600;">:</span>
          <span style="font-size:15px;font-weight:600;color:#334155;font-variant-numeric:tabular-nums;">${this.escapeHtml(withVat)}</span>
        </div>
      </div>`;
    }
    const split = this.splitBracketParagraph(t);
    if (split) {
      const label = this.escapeHtml(split.title);
      const bodyRaw = split.body.trim() || '—';
      const body = this.escapeHtml(bodyRaw);
      return `<div style="margin:0;padding:14px 18px;border:1px solid #e2e8f0;border-radius:10px;border-left:3px solid #1a365d;background:#fff;">
        <div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;">
          <span style="font-size:12px;font-weight:700;color:#1a365d;">${label}</span>
          <span style="color:#64748b;font-weight:600;">:</span>
          <span style="font-size:13px;color:#334155;line-height:1.65;">${body}</span>
        </div>
      </div>`;
    }
    return `<div style="margin:0;padding:14px 18px;border:1px solid #e5e7eb;border-radius:10px;background:#f8fafc;font-size:13px;line-height:1.75;color:#333;">${this.escapeHtml(text)}</div>`;
  }

  private renderTableRowsToHtml(rows: AgendaCell[][], useTh: boolean): string {
    return rows
      .map((row) => {
        const cells = row
          .map((cell) => {
            const tag = useTh && cell.isHeader ? 'th' : 'td';
            const style = this.getCellStyle(cell);
            const attrs: string[] = [];
            if (cell.rowSpan && cell.rowSpan > 1) attrs.push(`rowspan="${cell.rowSpan}"`);
            if (cell.colSpan && cell.colSpan > 1) attrs.push(`colspan="${cell.colSpan}"`);
            if (tag === 'th') attrs.push('scope="col"');
            return `<${tag} ${attrs.join(' ')} style="${style}">${this.formatTableCellInnerHtml(cell)}</${tag}>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');
  }

  private contentBlocksToHtml(content: AgendaContent): string {
    if (!content || !content.blocks || content.blocks.length === 0) {
      return '<p style="color: #888;">내용 없음</p>';
    }

    const inner = content.blocks
      .map((block) => {
        if (block.type === 'paragraph') {
          return this.formatAgendaParagraphBlock(block.text);
        }
        if (block.type === 'table') {
          let rows = (block.rows || []) as AgendaCell[][];
          rows = this.upgradeEstimateTableRowsForPdf(rows);
          const useThead = rows.length > 0 && rows[0].length > 0 && rows[0].every((c) => c.isHeader);
          const headHtml = useThead
            ? `<thead>${this.renderTableRowsToHtml([rows[0]], true)}</thead>`
            : '';
          const bodyRows = useThead ? rows.slice(1) : rows;
          const bodyHtml = `<tbody>${this.renderTableRowsToHtml(bodyRows, false)}</tbody>`;

          return `
            <section style="margin:0;">
              ${
                block.caption
                  ? `<div style="display:flex;align-items:center;gap:10px;margin:0 0 12px 0;">
                <span style="width:4px;min-height:20px;border-radius:2px;background:#1a365d;flex-shrink:0;"></span>
                <span style="font-size:15px;font-weight:700;color:#1f2937;letter-spacing:-0.02em;">${this.escapeHtml(String(block.caption))}</span>
              </div>`
                  : ''
              }
              <div style="border:1px solid #d1d5db;border-radius:10px;overflow:hidden;background:#fff;">
              <table style="width:100%;border-collapse:collapse;font-size:11px;">
                ${headHtml}
                ${bodyHtml}
              </table>
              </div>
            </section>
          `;
        }
        return '';
      })
      .join('');

    return `<div style="display:flex;flex-direction:column;gap:22px;">${inner}</div>`;
  }

  // ===== 공용 스타일 =====

  private getBaseStyles(): string {
    return `
      @page {
        size: A4;
        margin: 20mm 15mm 25mm 15mm;
      }
      body {
        font-family: 'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif;
        font-size: 11px;
        line-height: 1.6;
        color: #333;
        margin: 0;
        padding: 0;
      }
      h1, h2, h3, h4 { margin: 0; }
      table { border-collapse: collapse; }
      table th, table td {
        border: 1px solid #ccc;
        padding: 8px 12px;
        font-size: 11px;
      }
      table th {
        background: #e8f0fe;
        color: #1a365d;
        font-weight: 600;
      }
      .page-break { page-break-before: always; }
      .diff-del {
        color: #dc2626;
        text-decoration: line-through;
      }
      .diff-ins {
        color: #2563eb;
        font-weight: 700;
      }
    `;
  }

  // ===== 표지 HTML 생성 =====

  private generateCoverPageHtml(data: {
    title: string;
    subtitle?: string;
    committeeName?: string;
    date?: string;
    institution?: string;
  }): string {
    return `
      <div style="
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        min-height: 90vh;
        text-align: center;
        padding: 60px 40px;
      ">
        <div style="
          width: 100%;
          border-top: 4px solid #1a365d;
          border-bottom: 4px solid #1a365d;
          padding: 60px 20px;
          margin: auto 0;
        ">
          <div style="
            font-size: 14px;
            color: #666;
            margin-bottom: 20px;
            letter-spacing: 8px;
          ">${this.escapeHtml(data.institution || '삼육대학교')}</div>
          
          ${data.committeeName ? `
            <div style="
              font-size: 16px;
              color: #1a365d;
              margin-bottom: 30px;
              font-weight: 500;
            ">${this.escapeHtml(data.committeeName)}</div>
          ` : ''}

          <h1 style="
            font-size: 32px;
            font-weight: 700;
            color: #1a365d;
            margin: 20px 0;
            letter-spacing: 2px;
          ">${this.escapeHtml(data.title)}</h1>

          ${data.subtitle ? `
            <div style="
              font-size: 14px;
              color: #555;
              margin-top: 15px;
            ">${this.escapeHtml(data.subtitle)}</div>
          ` : ''}

          ${data.date ? `
            <div style="
              font-size: 14px;
              color: #888;
              margin-top: 40px;
            ">${this.escapeHtml(data.date)}</div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // ===== 목차 HTML 생성 =====

  private generateTocHtml(items: Array<{ num: number; title: string }>): string {
    const tocEntries = items
      .map(
        (item) => `
        <div style="
          display: flex;
          align-items: baseline;
          padding: 8px 0;
          border-bottom: 1px dotted #ccc;
        ">
          <span style="font-weight: 600; min-width: 40px; color: #1a365d;">
            ${item.num}.
          </span>
          <span style="flex: 1;">
            ${this.escapeHtml(item.title)}
          </span>
        </div>
      `,
      )
      .join('');

    return `
      <div class="page-break"></div>
      <div style="padding: 40px 20px;">
        <h2 style="
          font-size: 22px;
          font-weight: 700;
          color: #1a365d;
          text-align: center;
          margin-bottom: 40px;
          padding-bottom: 15px;
          border-bottom: 2px solid #1a365d;
        ">목 차</h2>
        <div style="max-width: 500px; margin: 0 auto;">
          ${tocEntries}
        </div>
      </div>
    `;
  }

  // ===== 의결 결과 HTML =====

  private voteResultToHtml(voteResult: {
    approved: number;
    rejected: number;
    abstained: number;
    note?: string;
  }): string {
    const total = voteResult.approved + voteResult.rejected + voteResult.abstained;
    const passed = total > 0 && voteResult.approved > total / 2;

    return `
      <div style="
        background: ${passed ? '#f0fdf4' : '#fef2f2'};
        border: 1px solid ${passed ? '#bbf7d0' : '#fecaca'};
        border-radius: 8px;
        padding: 16px 20px;
        margin: 16px 0;
      ">
        <div style="font-weight: 700; font-size: 13px; margin-bottom: 10px; color: ${passed ? '#166534' : '#991b1b'};">
          의결 결과: ${passed ? '가결' : '부결'}
        </div>
        <div style="display: flex; gap: 24px; font-size: 12px;">
          <span>찬성: <strong>${voteResult.approved}</strong>표</span>
          <span>반대: <strong>${voteResult.rejected}</strong>표</span>
          <span>기권: <strong>${voteResult.abstained}</strong>표</span>
          <span style="color: #888;">(총 ${total}표)</span>
        </div>
        ${voteResult.note ? `<div style="margin-top: 8px; font-size: 11px; color: #666;">비고: ${this.escapeHtml(voteResult.note)}</div>` : ''}
      </div>
    `;
  }

  // ===== HTML → PDF 변환 =====

  private async htmlToPdf(
    html: string,
    options?: {
      headerTemplate?: string;
      footerTemplate?: string;
      displayHeaderFooter?: boolean;
    },
  ): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();

    try {
      await page.setContent(html, { waitUntil: 'networkidle0' });

      const pdfOptions: puppeteer.PDFOptions = {
        format: 'A4',
        printBackground: true,
        margin: {
          top: options?.displayHeaderFooter ? '25mm' : '20mm',
          right: '15mm',
          bottom: options?.displayHeaderFooter ? '20mm' : '20mm',
          left: '15mm',
        },
      };

      if (options?.displayHeaderFooter) {
        pdfOptions.displayHeaderFooter = true;
        pdfOptions.headerTemplate =
          options.headerTemplate ||
          '<div style="width: 100%; text-align: center; font-size: 8px; color: #999;"></div>';
        pdfOptions.footerTemplate =
          options.footerTemplate ||
          `<div style="width: 100%; text-align: center; font-size: 9px; color: #999; padding: 0 15mm;">
            <span class="pageNumber"></span> / <span class="totalPages"></span>
          </div>`;
      }

      const pdfBuffer = await page.pdf(pdfOptions);
      return Buffer.from(pdfBuffer);
    } finally {
      await page.close();
      await browser.close();
    }
  }

  // ===== 1. 개별 안건 PDF 생성 =====

  async generateAgendaPdf(title: string, content: AgendaContent): Promise<Buffer> {
    const contentHtml = this.contentBlocksToHtml(content);

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>${this.getBaseStyles()}</style>
      </head>
      <body>
        <div style="padding: 20px;">
          <h1 style="
            font-size: 20px;
            font-weight: 700;
            color: #1a365d;
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 15px;
            border-bottom: 2px solid #1a365d;
          ">${this.escapeHtml(title)}</h1>
          <div class="content">
            ${contentHtml}
          </div>
        </div>
      </body>
      </html>
    `;

    return this.htmlToPdf(html, {
      displayHeaderFooter: true,
      footerTemplate: `
        <div style="width: 100%; text-align: center; font-size: 9px; color: #999; padding: 0 15mm;">
          <span class="pageNumber"></span> / <span class="totalPages"></span>
        </div>
      `,
    });
  }

  private normalizeAgendaSectionRows(
    content: AgendaContent,
  ): Array<{ title: string; body: string }> {
    const rawSections = (content as { sections?: unknown[] }).sections;
    if (Array.isArray(rawSections) && rawSections.length > 0) {
      return rawSections.map((s: Record<string, unknown>) => {
        const title = String(s.title ?? '');
        if (s.sectionType === 'table') {
          const td = s.tableData as { rows?: unknown } | undefined;
          return { title, body: JSON.stringify(td?.rows ?? []) };
        }
        const body =
          String(s.content ?? '') +
          (s.dateEndContent ? `\n${String(s.dateEndContent)}` : '');
        return { title, body };
      });
    }
    const blocks = content?.blocks ?? [];
    return blocks.map((block, i) => {
      if (block.type === 'table') {
        return {
          title: String((block as unknown as { caption?: string }).caption || '표'),
          body: JSON.stringify((block as unknown as { rows?: unknown }).rows ?? []),
        };
      }
      const text = String((block as unknown as { text?: string }).text ?? '');
      const lines = text.split('\n');
      const title =
        lines[0]?.replace(/^\d+\.\s*/, '').trim() || `항목 ${i + 1}`;
      const body = lines.slice(1).join('\n').trim();
      return { title, body };
    });
  }

  private buildAmendmentDiffTableRows(
    original: AgendaContent,
    revised: AgendaContent,
  ): string {
    const a = this.normalizeAgendaSectionRows(original);
    const b = this.normalizeAgendaSectionRows(revised);
    const n = Math.max(a.length, b.length);
    const parts: string[] = [];

    for (let i = 0; i < n; i++) {
      const o = a[i];
      const r = b[i];
      const label = (r?.title || o?.title || `항목 ${i + 1}`).trim();
      const oldText = o ? `${o.title}\n${o.body}`.trim() : '';
      const newText = r ? `${r.title}\n${r.body}`.trim() : '';

      let leftHtml: string;
      let rightHtml: string;

      if (oldText === newText) {
        const t = this.escapeHtml(oldText || '(없음)');
        leftHtml = `<span style="color:#333">${t}</span>`;
        rightHtml = `<span style="color:#333">${t}</span>`;
      } else {
        leftHtml = oldText
          ? `<span class="diff-del">${this.escapeHtml(oldText)}</span>`
          : '<span style="color:#9ca3af">—</span>';
        rightHtml = newText
          ? `<span class="diff-ins">${this.escapeHtml(newText)}</span>`
          : '<span style="color:#9ca3af">—</span>';
      }

      parts.push(`<tr>
        <td style="vertical-align:top;border:1px solid #ccc;padding:10px;width:22%;font-weight:600;">${this.escapeHtml(label)}</td>
        <td style="vertical-align:top;border:1px solid #ccc;padding:10px;width:39%;white-space:pre-wrap;">${leftHtml}</td>
        <td style="vertical-align:top;border:1px solid #ccc;padding:10px;width:39%;white-space:pre-wrap;">${rightHtml}</td>
      </tr>`);
    }

    return parts.join('');
  }

  async generateAmendmentResolutionPdf(opts: {
    amendmentTitle: string;
    originalTitle: string;
    originalId: number;
    amendmentId: number;
    amendmentSequence: number;
    reason?: string | null;
    updatedAt: Date;
    originalContent: AgendaContent;
    revisedContent: AgendaContent;
  }): Promise<Buffer> {
    const dateStr = opts.updatedAt.toISOString().slice(0, 10);
    const meta = `
      <div style="margin-bottom:20px;padding:14px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:11px;line-height:1.6;">
        <div><strong>원안건 번호:</strong> #${opts.originalId}</div>
        <div><strong>원안건 제목:</strong> ${this.escapeHtml(opts.originalTitle)}</div>
        <div><strong>수정결의 차수:</strong> ${opts.amendmentSequence}</div>
        <div><strong>수정일:</strong> ${dateStr}</div>
        ${opts.reason ? `<div style="margin-top:8px;"><strong>수정 사유:</strong> ${this.escapeHtml(opts.reason)}</div>` : ''}
      </div>
    `;

    const table = `
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr>
            <th style="border:1px solid #ccc;padding:10px;background:#e8f0fe;">구분</th>
            <th style="border:1px solid #ccc;padding:10px;background:#e8f0fe;">원안</th>
            <th style="border:1px solid #ccc;padding:10px;background:#e8f0fe;">수정안</th>
          </tr>
        </thead>
        <tbody>
          ${this.buildAmendmentDiffTableRows(opts.originalContent, opts.revisedContent)}
        </tbody>
      </table>
    `;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>${this.getBaseStyles()}</style>
      </head>
      <body>
        <div style="padding: 20px;">
          <h1 style="
            font-size: 18px;
            font-weight: 700;
            color: #1a365d;
            text-align: center;
            margin-bottom: 8px;
          ">${this.escapeHtml(opts.amendmentTitle)}</h1>
          <p style="text-align:center;font-size:12px;color:#475569;margin-bottom:20px;">
            수정결의(${this.escapeHtml(opts.originalTitle)})
          </p>
          ${meta}
          ${table}
        </div>
      </body>
      </html>
    `;

    return this.htmlToPdf(html, {
      displayHeaderFooter: true,
      footerTemplate: `
        <div style="width: 100%; text-align: center; font-size: 9px; color: #999; padding: 0 15mm;">
          <span class="pageNumber"></span> / <span class="totalPages"></span>
        </div>
      `,
    });
  }

  // ===== 2. 안건 통합 PDF 생성 (표지 + 목차 + 전체 안건) =====

  async generateCombinedAgendaPdf(data: {
    committeeName: string;
    meetingTitle: string;
    meetingDate: string;
    location: string;
    agendas: AgendaPdfData[];
  }): Promise<Buffer> {
    this.logger.log(`안건 통합 PDF 생성: ${data.meetingTitle} (${data.agendas.length}건)`);

    // 표지
    const coverHtml = this.generateCoverPageHtml({
      title: '안 건 자 료',
      subtitle: data.meetingTitle,
      committeeName: data.committeeName,
      date: data.meetingDate,
    });

    // 목차
    const tocItems = data.agendas.map((a, i) => ({
      num: i + 1,
      title: a.title,
    }));
    const tocHtml = this.generateTocHtml(tocItems);

    // 각 안건 페이지
    const agendasHtml = data.agendas
      .map((agenda, index) => {
        const contentHtml = this.contentBlocksToHtml(agenda.content);
        const voteHtml = agenda.voteResult ? this.voteResultToHtml(agenda.voteResult) : '';

        return `
          <div class="page-break"></div>
          <div style="padding: 20px;">
            <div style="
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 16px 20px;
              margin-bottom: 24px;
            ">
              <div style="
                display: flex;
                align-items: center;
                gap: 12px;
                margin-bottom: 8px;
              ">
                <span style="
                  background: #1a365d;
                  color: white;
                  padding: 4px 12px;
                  border-radius: 4px;
                  font-size: 12px;
                  font-weight: 700;
                ">안건 ${index + 1}</span>
              </div>
              <h2 style="
                font-size: 18px;
                font-weight: 700;
                color: #1a365d;
                margin: 8px 0 0 0;
              ">${this.escapeHtml(agenda.title)}</h2>
              ${agenda.department ? `<div style="font-size: 11px; color: #666; margin-top: 6px;">제출 부서: ${this.escapeHtml(agenda.department)}</div>` : ''}
              ${agenda.submittedBy ? `<div style="font-size: 11px; color: #666; margin-top: 2px;">제출자: ${this.escapeHtml(agenda.submittedBy)}</div>` : ''}
            </div>

            <div class="content">
              ${contentHtml}
            </div>

            ${voteHtml}
          </div>
        `;
      })
      .join('');

    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>${this.getBaseStyles()}</style>
      </head>
      <body>
        ${coverHtml}
        ${tocHtml}
        ${agendasHtml}
      </body>
      </html>
    `;

    return this.htmlToPdf(fullHtml, {
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width: 100%; text-align: right; font-size: 8px; color: #bbb; padding: 0 15mm;">
          ${this.escapeHtml(data.committeeName)} | ${this.escapeHtml(data.meetingDate)}
        </div>
      `,
      footerTemplate: `
        <div style="width: 100%; text-align: center; font-size: 9px; color: #999; padding: 0 15mm;">
          - <span class="pageNumber"></span> -
        </div>
      `,
    });
  }

  // ===== 3. 회의록 PDF 생성 (표지 + 회의정보 + 안건 + 서명란) =====

  async generateMinutesPdf(minutesData: MinutesPdfData): Promise<Buffer> {
    this.logger.log(`회의록 PDF 생성: ${minutesData.title}`);

    // 표지
    const coverHtml = this.generateCoverPageHtml({
      title: '회 의 록',
      subtitle: minutesData.title,
      committeeName: minutesData.committeeName,
      date: minutesData.meetingDate,
    });

    // 회의 개요 페이지
    const participantsRows = minutesData.participants
      .map(
        (p, i) => `
        <tr>
          <td style="text-align: center;">${i + 1}</td>
          <td>${this.escapeHtml(p.name)}</td>
          <td style="text-align: center;">${this.escapeHtml(p.role)}</td>
          <td>${this.escapeHtml(p.department || '-')}</td>
          <td style="text-align: center;"></td>
        </tr>
      `,
      )
      .join('');

    const infoPageHtml = `
      <div class="page-break"></div>
      <div style="padding: 20px;">
        <h2 style="
          font-size: 20px;
          font-weight: 700;
          color: #1a365d;
          text-align: center;
          margin-bottom: 30px;
          padding-bottom: 10px;
          border-bottom: 2px solid #1a365d;
        ">회의 개요</h2>

        <table style="width: 100%; margin-bottom: 30px;">
          <tbody>
            <tr>
              <th style="width: 120px;">회의명</th>
              <td>${this.escapeHtml(minutesData.title)}</td>
            </tr>
            <tr>
              <th>위원회</th>
              <td>${this.escapeHtml(minutesData.committeeName)}</td>
            </tr>
            <tr>
              <th>일시</th>
              <td>${this.escapeHtml(minutesData.meetingDate)}</td>
            </tr>
            <tr>
              <th>장소</th>
              <td>${this.escapeHtml(minutesData.location)}</td>
            </tr>
            <tr>
              <th>안건 수</th>
              <td>${minutesData.agendas.length}건</td>
            </tr>
          </tbody>
        </table>

        <h3 style="
          font-size: 16px;
          font-weight: 700;
          color: #1a365d;
          margin-bottom: 15px;
        ">참석자 명단</h3>

        <table style="width: 100%;">
          <thead>
            <tr>
              <th style="width: 40px;">번호</th>
              <th style="width: 100px;">이름</th>
              <th style="width: 80px;">역할</th>
              <th>소속</th>
              <th style="width: 80px;">서명</th>
            </tr>
          </thead>
          <tbody>
            ${participantsRows || '<tr><td colspan="5" style="text-align: center; color: #888;">참석자 정보 없음</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    // 안건 목차
    const tocItems = minutesData.agendas.map((a, i) => ({
      num: i + 1,
      title: a.title,
    }));
    const tocHtml = this.generateTocHtml(tocItems);

    // 각 안건 상세
    const agendasHtml = minutesData.agendas
      .map((agenda, index) => {
        const contentHtml = this.contentBlocksToHtml(agenda.content);
        const voteHtml = agenda.voteResult ? this.voteResultToHtml(agenda.voteResult) : '';

        return `
          <div class="page-break"></div>
          <div style="padding: 20px;">
            <div style="
              border-bottom: 2px solid #1a365d;
              padding-bottom: 12px;
              margin-bottom: 20px;
            ">
              <div style="
                display: flex;
                align-items: center;
                gap: 10px;
              ">
                <span style="
                  background: #1a365d;
                  color: white;
                  padding: 4px 12px;
                  border-radius: 4px;
                  font-size: 12px;
                  font-weight: 700;
                ">제${index + 1}호 안건</span>
              </div>
              <h2 style="
                font-size: 18px;
                font-weight: 700;
                color: #1a365d;
                margin: 10px 0 0 0;
              ">${this.escapeHtml(agenda.title)}</h2>
              ${agenda.department ? `<div style="font-size: 11px; color: #666; margin-top: 6px;">제출 부서: ${this.escapeHtml(agenda.department)}</div>` : ''}
            </div>

            <div class="content">
              ${contentHtml}
            </div>

            ${voteHtml}
          </div>
        `;
      })
      .join('');

    // 서명란 페이지
    const signatureHtml = `
      <div class="page-break"></div>
      <div style="padding: 40px 20px;">
        <h2 style="
          font-size: 20px;
          font-weight: 700;
          color: #1a365d;
          text-align: center;
          margin-bottom: 50px;
          padding-bottom: 10px;
          border-bottom: 2px solid #1a365d;
        ">확인 서명</h2>

        <p style="text-align: center; margin-bottom: 40px; color: #555; font-size: 12px;">
          위 회의록이 사실과 다름이 없음을 확인합니다.
        </p>

        <div style="
          display: flex;
          flex-direction: column;
          gap: 50px;
          max-width: 400px;
          margin: 0 auto;
        ">
          <div>
            <div style="font-weight: 600; margin-bottom: 20px;">의 장</div>
            <div style="display: flex; align-items: center; gap: 20px;">
              <span style="width: 60px;">성 명:</span>
              <span style="flex: 1; border-bottom: 1px solid #333; height: 20px;"></span>
              <span style="width: 40px;">(인)</span>
            </div>
          </div>
          <div>
            <div style="font-weight: 600; margin-bottom: 20px;">간 사</div>
            <div style="display: flex; align-items: center; gap: 20px;">
              <span style="width: 60px;">성 명:</span>
              <span style="flex: 1; border-bottom: 1px solid #333; height: 20px;"></span>
              <span style="width: 40px;">(인)</span>
            </div>
          </div>
        </div>

        <div style="text-align: center; margin-top: 80px; color: #666; font-size: 12px;">
          ${this.escapeHtml(minutesData.meetingDate)}
        </div>
      </div>
    `;

    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>${this.getBaseStyles()}</style>
      </head>
      <body>
        ${coverHtml}
        ${infoPageHtml}
        ${tocHtml}
        ${agendasHtml}
        ${signatureHtml}
      </body>
      </html>
    `;

    return this.htmlToPdf(fullHtml, {
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width: 100%; text-align: right; font-size: 8px; color: #bbb; padding: 0 15mm;">
          ${this.escapeHtml(minutesData.committeeName)} 회의록
        </div>
      `,
      footerTemplate: `
        <div style="width: 100%; text-align: center; font-size: 9px; color: #999; padding: 0 15mm;">
          - <span class="pageNumber"></span> -
        </div>
      `,
    });
  }
}

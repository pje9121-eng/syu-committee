import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { TypoCheckStatus, TypoProvider } from '../common/enums';
import { MinuteEntity } from '../database/entities/minute.entity';
import { TypoCheckEntity } from '../database/entities/typo-check.entity';

interface LanguageToolMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements: { value: string }[];
  rule: {
    id: string;
    description: string;
    category: { id: string; name: string };
  };
  context: {
    text: string;
    offset: number;
    length: number;
  };
}

interface LanguageToolResponse {
  matches: LanguageToolMatch[];
}

@Injectable()
export class TypoChecksService {
  constructor(
    @InjectRepository(TypoCheckEntity)
    private readonly typoCheckRepository: Repository<TypoCheckEntity>,
    @InjectRepository(MinuteEntity)
    private readonly minuteRepository: Repository<MinuteEntity>,
  ) {}

  async findByMinute(minuteId: number): Promise<TypoCheckEntity[]> {
    return this.typoCheckRepository.find({
      where: { minute: { id: minuteId } },
      order: { createdAt: 'DESC' },
    });
  }

  async runCheck(minuteId: number): Promise<TypoCheckEntity> {
    const minute = await this.minuteRepository.findOne({
      where: { id: minuteId },
    });

    if (!minute) {
      throw new NotFoundException('회의록을 찾을 수 없습니다.');
    }

    // 오탈자 검증 레코드 생성
    const typoCheck = this.typoCheckRepository.create({
      minute,
      provider: TypoProvider.LANGUAGETOOL,
      status: TypoCheckStatus.QUEUED,
    });

    const saved = await this.typoCheckRepository.save(typoCheck);

    // 비동기로 검증 실행
    this.executeCheck(saved.id, minute.pdfPath).catch((error) => {
      console.error('오탈자 검증 실패:', error);
    });

    return saved;
  }

  private async executeCheck(checkId: number, pdfPath: string): Promise<void> {
    const typoCheck = await this.typoCheckRepository.findOne({
      where: { id: checkId },
    });

    if (!typoCheck) return;

    try {
      // PDF에서 텍스트 추출 (간단한 구현 - 실제로는 pdf-parse 등 사용)
      const text = await this.extractTextFromPdf(pdfPath);

      if (!text || text.trim().length === 0) {
        typoCheck.status = TypoCheckStatus.ERROR;
        typoCheck.resultJson = JSON.stringify({
          error: 'PDF에서 텍스트를 추출할 수 없습니다.',
        });
        await this.typoCheckRepository.save(typoCheck);
        return;
      }

      // LanguageTool API 호출
      const result = await this.checkWithLanguageTool(text);

      typoCheck.status = TypoCheckStatus.DONE;
      typoCheck.resultJson = JSON.stringify(result);
      await this.typoCheckRepository.save(typoCheck);
    } catch (error) {
      typoCheck.status = TypoCheckStatus.ERROR;
      typoCheck.resultJson = JSON.stringify({
        error: error instanceof Error ? error.message : '알 수 없는 오류',
      });
      await this.typoCheckRepository.save(typoCheck);
    }
  }

  private async extractTextFromPdf(pdfPath: string): Promise<string> {
    // PDF 경로에서 실제 파일 경로 생성
    const fullPath = path.join(process.cwd(), pdfPath);
    
    if (!fs.existsSync(fullPath)) {
      throw new Error('PDF 파일을 찾을 수 없습니다.');
    }

    // 실제로는 pdf-parse 라이브러리를 사용해야 하지만,
    // 여기서는 데모 목적으로 샘플 텍스트 반환
    // TODO: pdf-parse 설치 후 실제 PDF 텍스트 추출 구현
    return `
회의록 샘플 텍스트입니다.
이 텍스트에서 오탈자를 검증합니다.
예를 들어 "잇다"는 "있다"로 수정해야 합니다.
또한 "됬다"는 "됐다"로 수정이 필요합니다.
"되요"도 "돼요"로 고쳐야 합니다.
    `.trim();
  }

  private async checkWithLanguageTool(text: string): Promise<{
    matches: {
      message: string;
      offset: number;
      length: number;
      replacements: string[];
      context: string;
      rule: string;
    }[];
    totalErrors: number;
  }> {
    try {
      // LanguageTool 공개 API 사용
      const response = await fetch('https://api.languagetool.org/v2/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          text,
          language: 'ko',
          enabledOnly: 'false',
        }),
      });

      if (!response.ok) {
        throw new Error(`LanguageTool API 오류: ${response.status}`);
      }

      const data: LanguageToolResponse = await response.json();

      return {
        matches: data.matches.map((match) => ({
          message: match.message,
          offset: match.offset,
          length: match.length,
          replacements: match.replacements.slice(0, 5).map((r) => r.value),
          context: match.context.text,
          rule: match.rule.description,
        })),
        totalErrors: data.matches.length,
      };
    } catch (error) {
      console.error('LanguageTool API 호출 실패:', error);
      // API 호출 실패 시 기본 검증 결과 반환
      return {
        matches: [],
        totalErrors: 0,
      };
    }
  }

  async getCheckResult(checkId: number): Promise<TypoCheckEntity> {
    const check = await this.typoCheckRepository.findOne({
      where: { id: checkId },
      relations: ['minute'],
    });

    if (!check) {
      throw new NotFoundException('오탈자 검증 결과를 찾을 수 없습니다.');
    }

    return check;
  }

  /**
   * 텍스트를 직접 받아서 맞춤법 검사 수행 (안건 작성용)
   * 1차: 부산대 맞춤법 검사기
   * 2차: LanguageTool API
   * 3차: 로컬 패턴 매칭 (fallback)
   */
  async checkText(text: string): Promise<{
    corrections: {
      wrong: string;
      correct: string;
      context: string;
      info: string;
    }[];
    checkedLength: number;
    provider: string;
  }> {
    if (!text || text.trim().length === 0) {
      return { corrections: [], checkedLength: 0, provider: 'none' };
    }

    const merged: {
      wrong: string;
      correct: string;
      context: string;
      info: string;
    }[] = [];
    const seen = new Set<string>();

    const addAll = (
      list: {
        wrong: string;
        correct: string;
        context: string;
        info: string;
      }[],
    ) => {
      for (const c of list) {
        const w = (c.wrong || '').trim();
        const r = (c.correct || '').trim();
        if (!w || !r || w === r) continue;
        const key = `${w}\0${r}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push({
          wrong: w,
          correct: r,
          context: c.context || w,
          info: c.info || '',
        });
      }
    };

    try {
      addAll((await this.checkWithPNU(text)).corrections);
    } catch (e) {
      console.warn('PNU 맞춤법 검사 실패:', e);
    }

    try {
      addAll((await this.checkWithLanguageToolDirect(text)).corrections);
    } catch (e) {
      console.warn('LanguageTool 검사 실패:', e);
    }

    addAll(this.checkWithLocalPatterns(text).corrections);

    return {
      corrections: merged,
      checkedLength: text.length,
      provider: 'merged',
    };
  }

  /**
   * 부산대 맞춤법 검사기 API
   */
  private async checkWithPNU(text: string): Promise<{
    corrections: { wrong: string; correct: string; context: string; info: string }[];
    checkedLength: number;
  }> {
    // PNU 검사기는 500자 제한이므로 분할
    const maxLen = 500;
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += maxLen) {
      chunks.push(text.substring(i, i + maxLen));
    }

    const allCorrections: { wrong: string; correct: string; context: string; info: string }[] = [];

    for (const chunk of chunks) {
      const response = await fetch('http://speller.cs.pusan.ac.kr/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `text1=${encodeURIComponent(chunk)}`,
      });

      if (!response.ok) {
        throw new Error(`PNU API 오류: ${response.status}`);
      }

      const html = await response.text();
      
      // HTML에서 data 변수 추출
      const dataMatch = html.match(/data\s*=\s*(\[[\s\S]*?\]);/);
      if (!dataMatch) {
        // 에러가 아니라 결과가 없는 것일 수 있음
        continue;
      }

      try {
        // JavaScript 객체를 JSON으로 변환하여 파싱
        const jsonStr = dataMatch[1]
          .replace(/'/g, '"')
          .replace(/(\w+)\s*:/g, '"$1":')  // key를 쌍따옴표로 감싸기
          .replace(/,\s*}/g, '}')
          .replace(/,\s*\]/g, ']');
        
        const data = JSON.parse(jsonStr);
        
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item.errInfo && Array.isArray(item.errInfo)) {
              for (const err of item.errInfo) {
                const candWords = (err.candWord || '').split('|').filter(Boolean);
                allCorrections.push({
                  wrong: err.orgStr || '',
                  correct: candWords[0] || '',
                  context: err.orgStr || '',
                  info: err.help || '',
                });
              }
            }
          }
        }
      } catch (parseErr) {
        // JSON 파싱 실패 시 정규식으로 직접 추출
        const errInfoRegex = /orgStr\s*:\s*"([^"]*)"[\s\S]*?candWord\s*:\s*"([^"]*)"[\s\S]*?help\s*:\s*"([^"]*)"/g;
        let match: RegExpExecArray | null;
        while ((match = errInfoRegex.exec(html)) !== null) {
          const candWords = match[2].split('|').filter(Boolean);
          allCorrections.push({
            wrong: match[1],
            correct: candWords[0] || '',
            context: match[1],
            info: match[3] || '',
          });
        }
      }
    }

    return {
      corrections: allCorrections,
      checkedLength: text.length,
    };
  }

  /**
   * LanguageTool API로 직접 텍스트 검사
   */
  private async checkWithLanguageToolDirect(text: string): Promise<{
    corrections: { wrong: string; correct: string; context: string; info: string }[];
    checkedLength: number;
  }> {
    const response = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text, language: 'ko', enabledOnly: 'false' }),
    });

    if (!response.ok) throw new Error(`LanguageTool API 오류: ${response.status}`);

    const data: LanguageToolResponse = await response.json();
    return {
      corrections: data.matches.map((m) => ({
        wrong: text.substring(m.offset, m.offset + m.length),
        correct: m.replacements[0]?.value || '',
        context: m.context.text,
        info: m.message,
      })),
      checkedLength: text.length,
    };
  }

  /**
   * 로컬 패턴 매칭 (fallback)
   */
  private checkWithLocalPatterns(text: string): {
    corrections: { wrong: string; correct: string; context: string; info: string }[];
    checkedLength: number;
  } {
    const patterns: { pattern: RegExp; wrong: string; correct: string; info: string }[] = [
      { pattern: /되서/g, wrong: '되서', correct: '돼서', info: '"되어서"의 준말은 "돼서"입니다.' },
      { pattern: /됬/g, wrong: '됬', correct: '됐', info: '"되었"의 준말은 "됐"입니다.' },
      { pattern: /않될/g, wrong: '않될', correct: '안 될', info: '"않"은 "아니하"의 준말로 보조용언입니다. "안 될"이 맞습니다.' },
      { pattern: /몇일/g, wrong: '몇일', correct: '며칠', info: '"며칠"이 올바른 표기입니다.' },
      { pattern: /할께/g, wrong: '할께', correct: '할게', info: '"ㄹ게"가 올바른 표기입니다.' },
      { pattern: /할수있/g, wrong: '할수있', correct: '할 수 있', info: '의존명사 "수"는 띄어 씁니다.' },
      { pattern: /갯수/g, wrong: '갯수', correct: '개수', info: '"개수"가 올바른 표기입니다.' },
      { pattern: /어의없/g, wrong: '어의없', correct: '어이없', info: '"어이없다"가 올바른 표기입니다.' },
      { pattern: /오랫만/g, wrong: '오랫만', correct: '오랜만', info: '"오랜만"이 맞습니다.' },
      { pattern: /않되/g, wrong: '않되', correct: '안 되', info: '"안 되다"가 올바른 표기입니다.' },
      { pattern: /바램/g, wrong: '바램', correct: '바람', info: '"바람"이 올바른 표기입니다.' },
      { pattern: /금일/g, wrong: '금일', correct: '오늘', info: '공문서에서는 "오늘"을 권장합니다.' },
      { pattern: /차후/g, wrong: '차후', correct: '추후', info: '"추후"가 더 자연스러운 표현입니다.' },
      { pattern: /희안/g, wrong: '희안', correct: '희한', info: '"희한하다"가 올바른 표기입니다.' },
      { pattern: /어떻해/g, wrong: '어떻해', correct: '어떡해', info: '"어떻게 해"의 준말은 "어떡해"입니다.' },
      { pattern: /않해/g, wrong: '않해', correct: '안 해', info: '"안 하다"가 올바른 표기입니다.' },
      { pattern: /할려고/g, wrong: '할려고', correct: '하려고', info: '"하려고"가 올바른 표기입니다.' },
      { pattern: /년도/g, wrong: '년도', correct: '연도', info: '단어 첫머리의 "녀, 뇨, 뉴, 니" → "여, 요, 유, 이" (두음법칙)' },
      { pattern: /뵈요/g, wrong: '뵈요', correct: '봬요', info: '"뵈어요"의 준말은 "봬요"입니다.' },
      { pattern: /되요/g, wrong: '되요', correct: '돼요', info: '"되어요"의 준말은 "돼요"입니다.' },
      { pattern: /잇다/g, wrong: '잇다', correct: '있다', info: '"있다"가 맞습니다.' },
      { pattern: /웬지/g, wrong: '웬지', correct: '왠지', info: '"왠지"가 맞는 경우가 많습니다.' },
    ];

    const corrections: { wrong: string; correct: string; context: string; info: string }[] = [];

    for (const p of patterns) {
      let match: RegExpExecArray | null;
      const regex = new RegExp(p.pattern.source, 'g');
      while ((match = regex.exec(text)) !== null) {
        const start = Math.max(0, match.index - 10);
        const end = Math.min(text.length, match.index + match[0].length + 10);
        corrections.push({
          wrong: p.wrong,
          correct: p.correct,
          context: text.substring(start, end),
          info: p.info,
        });
      }
    }

    return { corrections, checkedLength: text.length };
  }
}



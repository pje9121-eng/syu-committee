import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import * as fs from 'fs';
import * as path from 'path';

interface IpRange {
  name: string;
  start: string;
  end: string;
}

interface AllowedIp {
  ip: string;
  note: string;
}

interface IpWhitelistConfig {
  allowedRanges: IpRange[];
  allowedLocalIps: string[];
  additionalAllowedIps: AllowedIp[];
}

@Injectable()
export class IpWhitelistGuard implements CanActivate {
  private readonly logger = new Logger(IpWhitelistGuard.name);
  private config: IpWhitelistConfig;

  constructor() {
    this.loadConfig();
  }

  private loadConfig(): void {
    try {
      const configPath = path.join(process.cwd(), '..', 'shared', 'ip-whitelist.json');
      const configData = fs.readFileSync(configPath, 'utf-8');
      this.config = JSON.parse(configData);
      this.logger.log('IP whitelist config loaded from shared/ip-whitelist.json');
    } catch (error) {
      this.logger.warn('Failed to load IP whitelist config, using defaults');
      // 기본값 설정
      this.config = {
        allowedRanges: [{ name: 'default', start: '210.94.224.1', end: '210.94.229.254' }],
        allowedLocalIps: ['127.0.0.1', '::1', 'localhost', '::ffff:127.0.0.1'],
        additionalAllowedIps: [],
      };
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const clientIp = this.getClientIp(request);

    // 로컬 IP 허용 (개발 환경)
    if (this.config.allowedLocalIps.includes(clientIp)) {
      return true;
    }

    // IPv6 매핑된 IPv4 주소 처리
    const ipv4 = clientIp.replace('::ffff:', '');

    // 로컬 IP 재확인
    if (this.config.allowedLocalIps.includes(ipv4)) {
      return true;
    }

    // 추가 허용 IP 확인
    const additionalIps = this.config.additionalAllowedIps.map(item => item.ip);
    if (additionalIps.includes(ipv4)) {
      return true;
    }

    // IP 범위 체크
    if (this.isIpInRange(ipv4)) {
      return true;
    }

    throw new ForbiddenException(
      '접근이 허용되지 않은 IP 주소입니다. 삼육대학교 네트워크에서만 접속 가능합니다.',
    );
  }

  private getClientIp(request: Request): string {
    // Nginx 프록시를 통해 전달된 실제 클라이언트 IP
    const forwardedFor = request.headers['x-forwarded-for'];
    if (forwardedFor) {
      const ips = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : forwardedFor.split(',')[0];
      return ips.trim();
    }

    const realIp = request.headers['x-real-ip'];
    if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp;
    }

    return request.ip || request.socket.remoteAddress || '';
  }

  private isIpInRange(ip: string): boolean {
    const ipNum = this.ipToNumber(ip);
    if (ipNum === null) return false;

    return this.config.allowedRanges.some((range) => {
      const startNum = this.ipToNumber(range.start);
      const endNum = this.ipToNumber(range.end);
      if (startNum === null || endNum === null) return false;
      return ipNum >= startNum && ipNum <= endNum;
    });
  }

  private ipToNumber(ip: string): number | null {
    const parts = ip.split('.');
    if (parts.length !== 4) return null;

    const nums = parts.map((p) => parseInt(p, 10));
    if (nums.some((n) => isNaN(n) || n < 0 || n > 255)) return null;

    return nums[0] * 16777216 + nums[1] * 65536 + nums[2] * 256 + nums[3];
  }
}

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 공용 IP 설정 파일 import (빌드 시점에 포함됨)
import ipConfig from './shared/ip-whitelist.json';

function ipToNumber(ip: string): number {
  const parts = ip.split('.');
  if (parts.length !== 4) return 0;
  
  const nums = parts.map(p => parseInt(p, 10));
  return nums[0] * 16777216 + nums[1] * 65536 + nums[2] * 256 + nums[3];
}

function isIpAllowed(ip: string): boolean {
  // 로컬 IP 허용
  if (ipConfig.allowedLocalIps.includes(ip)) {
    return true;
  }
  
  // IPv6 매핑된 IPv4 처리
  const ipv4 = ip.replace('::ffff:', '');
  
  // 로컬 IP 재확인
  if (ipConfig.allowedLocalIps.includes(ipv4)) {
    return true;
  }
  
  // 추가 허용 IP 확인
  const additionalIps = ipConfig.additionalAllowedIps.map(item => item.ip);
  if (additionalIps.includes(ipv4)) {
    return true;
  }
  
  // IP 범위 체크
  const ipNum = ipToNumber(ipv4);
  if (ipNum === 0) return false;
  
  return ipConfig.allowedRanges.some(range => {
    const startNum = ipToNumber(range.start);
    const endNum = ipToNumber(range.end);
    return ipNum >= startNum && ipNum <= endNum;
  });
}

const blockedHtml = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>접근 제한 | 삼육대학교</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1e3a5f, #2d5a87);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
    }
    .container {
      text-align: center;
      padding: 40px;
      max-width: 500px;
    }
    .icon {
      width: 80px;
      height: 80px;
      background: rgba(255,255,255,0.1);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
      font-size: 40px;
    }
    h1 {
      font-size: 28px;
      margin-bottom: 16px;
    }
    p {
      font-size: 16px;
      opacity: 0.9;
      line-height: 1.6;
      margin-bottom: 24px;
    }
    .info {
      background: rgba(255,255,255,0.1);
      border-radius: 12px;
      padding: 20px;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">🔒</div>
    <h1>접근이 제한되었습니다</h1>
    <p>
      삼육대학교 행정위원회 포털은<br>
      <strong>삼육대학교 네트워크</strong>에서만 접속 가능합니다.
    </p>
    <div class="info">
      <p>교내 네트워크에 연결된 상태에서 다시 시도해주세요.</p>
    </div>
  </div>
</body>
</html>`;

export function middleware(request: NextRequest) {
  // 클라이언트 IP 가져오기 (프록시 헤더 우선)
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  
  let clientIp = '';
  
  if (forwardedFor) {
    clientIp = forwardedFor.split(',')[0].trim();
  } else if (realIp) {
    clientIp = realIp;
  } else {
    // 헤더에서 IP를 찾을 수 없는 경우 로컬로 간주
    clientIp = '127.0.0.1';
  }
  
  // IP 검증
  if (!isIpAllowed(clientIp)) {
    return new NextResponse(blockedHtml, {
      status: 403,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  }

  /**
   * 문서·RSC 응답은 캐시하지 않음 (미들웨어 matcher에서 `/_next/`·정적 확장자는 제외).
   * 재배포 후 브라우저가 옛 HTML로 옛 청크 해시를 요청하면 Next 16은 500을 반환해 앱 전체가 깨짐.
   */
  const res = NextResponse.next();
  res.headers.set(
    'Cache-Control',
    'private, no-cache, no-store, max-age=0, must-revalidate',
  );
  return res;
}

// IP 제한은 `_next/` 전체에서 실행하지 않음 (청크·내부 라우트 포함).
// `_next/static`만 빼면 Turbopack/내부 경로가 미들웨어를 타며 예외 상황이 생길 수 있음.
export const config = {
  matcher: [
    '/((?!_next/|.*\\.(?:ico|svg|png|jpg|jpeg|gif|webp|woff2)$).*)',
  ],
};

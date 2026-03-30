import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthConfig } from '../../config/configuration';
import { UnauthorizedException } from '@nestjs/common';
import { normalizeUserRole } from '../../common/enums';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    const authConfig = configService.get<AuthConfig>('auth');
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: authConfig?.jwtSecret,
    });
  }

  /**
   * sub는 JWT에서 문자열로 올 수 있음 → 숫자 user id로 통일.
   * role도 문자열 정규화(대문자)로 권한/작성자 비교 오류 방지.
   */
  async validate(
    payload: JwtPayload,
  ): Promise<JwtPayload & { id: number }> {
    const subNum = Number(payload.sub);
    if (!Number.isFinite(subNum) || subNum < 1) {
      throw new UnauthorizedException('유효하지 않은 토큰입니다.');
    }
    const role = normalizeUserRole(payload.role);
    if (!role) {
      throw new UnauthorizedException('유효하지 않은 토큰입니다.');
    }
    return {
      ...payload,
      sub: subNum,
      id: subNum,
      role,
    };
  }
}





import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AdminRole } from '../admin/admin-role.js';

export type JwtPayload = {
  sub: string;
  phone?: string;
  roles: string[];
  adminRole?: AdminRole;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        config.get<string>('JWT_ACCESS_SECRET') ??
        'replace-with-a-long-random-secret',
    });
  }

  async validate(payload: JwtPayload) {
    return {
      id: payload.sub,
      phone: payload.phone,
      roles: payload.roles,
      adminRole: payload.adminRole,
    };
  }
}

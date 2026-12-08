import type { CookieOptions, Request, Response } from 'express';

export const REFRESH_COOKIE = 'psn_rt';
export const REFRESH_COOKIE_PATH = '/api/auth';

export const COOKIE_CONFIG = Symbol('CookieConfig');
export interface CookieConfig {
  secure: boolean;
  appOrigin: string;
}

export function setRefreshCookie(res: Response, token: string, expires: Date, cfg: CookieConfig): void {
  const opts: CookieOptions = {
    httpOnly: true,
    secure: cfg.secure,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
    expires,
  };
  res.cookie(REFRESH_COOKIE, token, opts);
}

export function clearRefreshCookie(res: Response, cfg: CookieConfig): void {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: cfg.secure, sameSite: 'lax', path: REFRESH_COOKIE_PATH });
}

export function readRefreshCookie(req: Request): string | undefined {
  const v = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

/** CSRF defence for cookie-authenticated endpoints: a cross-site Origin is rejected. */
export function isAllowedOrigin(req: Request, cfg: CookieConfig): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const self = `${req.protocol}://${req.get('host')}`;
  return origin === cfg.appOrigin || origin === self;
}

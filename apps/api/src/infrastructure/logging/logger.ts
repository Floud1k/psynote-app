import type { LoggerService } from '@nestjs/common';
import { pino, type Logger } from 'pino';

export function createPino(level: string): Logger {
  return pino({
    level,
    // Text levels ("error", not 50): Railway's log viewer reads the label to set the severity.
    formatters: { level: (label) => ({ level: label }) },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'req.body',
        '*.password',
        '*.accessToken',
      ],
      remove: true,
    },
  });
}

/** Routes Nest's logger through pino (JSON lines for Railway). */
export class PinoNestLogger implements LoggerService {
  constructor(private readonly p: Logger) {}
  log(message: unknown, context?: string) {
    this.p.info({ context }, String(message));
  }
  error(message: unknown, trace?: string, context?: string) {
    this.p.error({ context, trace }, String(message));
  }
  warn(message: unknown, context?: string) {
    this.p.warn({ context }, String(message));
  }
  debug(message: unknown, context?: string) {
    this.p.debug({ context }, String(message));
  }
  verbose(message: unknown, context?: string) {
    this.p.trace({ context }, String(message));
  }
}

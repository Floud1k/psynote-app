import { newId } from '../../../shared-kernel/domain/ids.js';

export interface RefreshTokenProps {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBy: string | null;
  impersonatorId: string | null;
  ip: string | null;
  userAgent: string | null;
}

/**
 * One link of a rotation chain. Presenting an already-rotated token means the chain leaked:
 * the whole family is revoked (reuse detection).
 */
export class RefreshToken {
  private constructor(private props: RefreshTokenProps) {}

  static issue(input: {
    userId: string;
    tokenHash: string;
    ttlMs: number;
    now: Date;
    familyId?: string;
    impersonatorId?: string | null;
    ip?: string | null;
    userAgent?: string | null;
  }): RefreshToken {
    return new RefreshToken({
      id: newId(),
      userId: input.userId,
      familyId: input.familyId ?? newId(),
      tokenHash: input.tokenHash,
      expiresAt: new Date(input.now.getTime() + input.ttlMs),
      revokedAt: null,
      replacedBy: null,
      impersonatorId: input.impersonatorId ?? null,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    });
  }

  static restore(props: RefreshTokenProps): RefreshToken {
    return new RefreshToken({ ...props });
  }

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get familyId() {
    return this.props.familyId;
  }
  get impersonatorId() {
    return this.props.impersonatorId;
  }
  get wasRotated() {
    return this.props.replacedBy !== null;
  }
  get replacedBy() {
    return this.props.replacedBy;
  }

  /**
   * Rotated a moment ago: a client that presents it again most likely lost the response (page
   * reload or tab close mid-request, two tabs refreshing at once), not a stolen token.
   */
  rotatedWithin(now: Date, ms: number): boolean {
    return this.wasRotated && !!this.props.revokedAt && now.getTime() - this.props.revokedAt.getTime() <= ms;
  }

  snapshot(): Readonly<RefreshTokenProps> {
    return { ...this.props };
  }

  isUsable(now: Date): boolean {
    return this.props.revokedAt === null && this.props.replacedBy === null && this.props.expiresAt > now;
  }

  rotateTo(next: RefreshToken, now: Date): void {
    this.props.replacedBy = next.id;
    this.props.revokedAt = now;
  }

  revoke(now: Date): void {
    if (!this.props.revokedAt) this.props.revokedAt = now;
  }
}

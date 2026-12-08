import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../domain/ports.js';

/** argon2id with OWASP-recommended parameters (m=19 MiB, t=2, p=1). */
export class Argon2PasswordHasher implements PasswordHasher {
  constructor(private readonly opts = { memoryCost: 19456, timeCost: 2, parallelism: 1 }) {}

  hash(plain: string): Promise<string> {
    return hash(plain, this.opts);
  }

  async verify(hashed: string, plain: string): Promise<boolean> {
    try {
      return await verify(hashed, plain);
    } catch {
      return false;
    }
  }
}

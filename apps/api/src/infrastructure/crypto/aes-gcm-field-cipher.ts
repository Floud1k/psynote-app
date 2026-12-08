import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { FieldCipher } from '../../shared-kernel/application/field-cipher.js';

/**
 * AES-256-GCM field encryption. Blob layout: [version:1][iv:12][ciphertext][tag:16].
 * AAD binds the ciphertext to its row and column, so blobs cannot be swapped.
 */
export class AesGcmFieldCipher implements FieldCipher {
  private readonly keys: Map<number, Buffer>;

  constructor(
    currentKey: Buffer,
    readonly currentVersion: number,
    previous: Map<number, Buffer> = new Map(),
  ) {
    if (currentKey.length !== 32) throw new Error('Encryption key must be 32 bytes');
    this.keys = new Map(previous);
    this.keys.set(currentVersion, currentKey);
  }

  encrypt(plain: string, aad: string): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.keys.get(this.currentVersion)!, iv);
    cipher.setAAD(Buffer.from(aad, 'utf8'));
    const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return Buffer.concat([Buffer.from([this.currentVersion]), iv, ct, cipher.getAuthTag()]);
  }

  decrypt(blob: Buffer, aad: string): string {
    if (blob.length < 1 + 12 + 16) throw new Error('Encrypted value is truncated');
    const version = blob[0]!;
    const key = this.keys.get(version);
    if (!key) throw new Error(`No encryption key for version ${version}`);
    const iv = blob.subarray(1, 13);
    const tag = blob.subarray(blob.length - 16);
    const ct = blob.subarray(13, blob.length - 16);
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  }

  versionOf(blob: Buffer): number {
    return blob[0] ?? 0;
  }
}

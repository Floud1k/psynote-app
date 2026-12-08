import { Inject, Injectable } from '@nestjs/common';
import { FIELD_CIPHER, type FieldCipher } from '../../shared-kernel/application/field-cipher.js';

/** Maps plaintext <-> encrypted bytea columns. AAD = "table.column:rowId". */
@Injectable()
export class FieldCodec {
  constructor(@Inject(FIELD_CIPHER) private readonly cipher: FieldCipher) {}

  static aad(table: string, column: string, rowId: string): string {
    return `${table}.${column}:${rowId}`;
  }

  /** Empty strings are stored as NULL. */
  enc(table: string, column: string, rowId: string, value: string | null | undefined): Buffer | null {
    if (value === null || value === undefined || value === '') return null;
    return this.cipher.encrypt(value, FieldCodec.aad(table, column, rowId));
  }

  /** For NOT NULL columns: always encrypts, even an empty string. */
  encRequired(table: string, column: string, rowId: string, value: string): Buffer {
    return this.cipher.encrypt(value, FieldCodec.aad(table, column, rowId));
  }

  dec(table: string, column: string, rowId: string, blob: Buffer | null | undefined): string {
    if (!blob) return '';
    return this.cipher.decrypt(blob, FieldCodec.aad(table, column, rowId));
  }

  encJson(table: string, column: string, rowId: string, value: unknown): Buffer | null {
    return value === null || value === undefined ? null : this.encRequired(table, column, rowId, JSON.stringify(value));
  }

  decJson<T>(table: string, column: string, rowId: string, blob: Buffer | null | undefined): T | null {
    if (!blob) return null;
    return JSON.parse(this.dec(table, column, rowId, blob)) as T;
  }

  get cipherVersion(): number {
    return this.cipher.currentVersion;
  }

  versionOf(blob: Buffer): number {
    return this.cipher.versionOf(blob);
  }

  reencrypt(table: string, column: string, rowId: string, blob: Buffer): Buffer {
    const aad = FieldCodec.aad(table, column, rowId);
    return this.cipher.encrypt(this.cipher.decrypt(blob, aad), aad);
  }
}

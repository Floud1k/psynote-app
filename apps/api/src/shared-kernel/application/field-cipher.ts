export const FIELD_CIPHER = Symbol('FieldCipher');

/** Application-level encryption of sensitive text columns. */
export interface FieldCipher {
  encrypt(plain: string, aad: string): Buffer;
  decrypt(blob: Buffer, aad: string): string;
  /** Key version the blob was written with. */
  versionOf(blob: Buffer): number;
  readonly currentVersion: number;
}

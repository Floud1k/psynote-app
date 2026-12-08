/**
 * Legacy PsyNote backup format (index.html psyEncrypt/psyDecrypt):
 * { app: 'psy-notebook-backup', v: 1, kdf: 'PBKDF2-SHA256', iter, salt, iv, ct } with base64 fields,
 * AES-256-GCM key derived from the password. Uses WebCrypto: works in browsers and Node ≥ 20.
 */

export interface LegacyBackupFile {
  app: 'psy-notebook-backup';
  v: number;
  kdf: string;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

export class BackupFormatError extends Error {
  constructor() {
    super('Это не файл резервной копии PsyNote');
    this.name = 'BackupFormatError';
  }
}

export class BackupPasswordError extends Error {
  constructor() {
    super('Неверный пароль резервной копии');
    this.name = 'BackupPasswordError';
  }
}

const b64enc = (u8: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
};
const b64dec = (b: string): Uint8Array<ArrayBuffer> => {
  const s = atob(b);
  const u = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
};

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Awaited<ReturnType<typeof crypto.subtle.deriveKey>>> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function isLegacyBackup(text: string): boolean {
  try {
    const o = JSON.parse(text) as Partial<LegacyBackupFile>;
    return !!o && o.app === 'psy-notebook-backup' && typeof o.ct === 'string';
  } catch {
    return false;
  }
}

export async function decryptBackup(fileText: string, password: string): Promise<string> {
  let o: Partial<LegacyBackupFile>;
  try {
    o = JSON.parse(fileText) as Partial<LegacyBackupFile>;
  } catch {
    throw new BackupFormatError();
  }
  if (!o || o.app !== 'psy-notebook-backup' || !o.ct || !o.iv || !o.salt) throw new BackupFormatError();
  const key = await deriveKey(password, b64dec(o.salt), o.iter || 250000);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64dec(o.iv) }, key, b64dec(o.ct));
    return new TextDecoder().decode(pt);
  } catch {
    throw new BackupPasswordError();
  }
}

/** Produces a file the legacy app can read (used for fixtures and tests). */
export async function encryptBackup(text: string, password: string, iterations = 250000): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveKey(password, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  const file: LegacyBackupFile = {
    app: 'psy-notebook-backup',
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iter: iterations,
    salt: b64enc(salt),
    iv: b64enc(iv),
    ct: b64enc(ct),
  };
  return JSON.stringify(file);
}

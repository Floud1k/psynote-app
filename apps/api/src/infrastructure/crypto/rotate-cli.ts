/* Re-encrypts all data with the current ENCRYPTION_KEY: `pnpm --filter @psynote/api crypto:rotate`. */
import { loadEnv, parsePreviousKeys } from '../../config/env.js';
import { Database } from '../db/database.js';
import { AesGcmFieldCipher } from './aes-gcm-field-cipher.js';
import { FieldCodec } from './field-codec.js';
import { rotateEncryption } from './rotate.js';

const env = loadEnv();
const db = new Database({ url: env.DATABASE_URL, ssl: env.DATABASE_SSL, max: 2 });
const cipher = new AesGcmFieldCipher(
  Buffer.from(env.ENCRYPTION_KEY, 'base64'),
  env.ENCRYPTION_KEY_VERSION,
  parsePreviousKeys(env.ENCRYPTION_KEYS_PREVIOUS),
);
try {
  const report = await rotateEncryption(db, new FieldCodec(cipher));
  console.table(report);
} finally {
  await db.close();
}

import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AesGcmFieldCipher } from '../../src/infrastructure/crypto/aes-gcm-field-cipher.js';
import { FieldCodec } from '../../src/infrastructure/crypto/field-codec.js';
import { rotateEncryption } from '../../src/infrastructure/crypto/rotate.js';
import { registerUser, startApp, TEST_KEY, type TestApp } from '../support/app.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.close();
});

describe('encryption key rotation', () => {
  it('re-encrypts every value with the new key and keeps it readable', async () => {
    const u = await registerUser(t);
    const c = await t.http.post('/api/clients').set(u.auth).send({ name: 'Ротация', request: 'секрет' }).expect(201);
    await t.http.put('/api/crisis-plan').set(u.auth).send({ text: 'план' }).expect(200);
    await t.http.post('/api/diary').set(u.auth).send({ date: '2026-12-08', text: 'дневник' }).expect(201);

    const newKey = Buffer.alloc(32, 9);
    const rotated = new AesGcmFieldCipher(newKey, 2, new Map([[1, Buffer.from(TEST_KEY, 'base64')]]));
    const report = await rotateEncryption(t.db, new FieldCodec(rotated), 2);
    expect(report['clients.name_enc']).toBeGreaterThanOrEqual(1);
    expect(report['crisis_plans.text_enc']).toBe(1);

    const raw = await t.db.root.execute(sql`select get_byte(name_enc, 0) as v from clients where id = ${c.body.id}`);
    expect((raw.rows[0] as { v: number }).v).toBe(2);
    // Running again is a no-op.
    const again = await rotateEncryption(t.db, new FieldCodec(rotated));
    expect(Object.values(again).every((n) => n === 0)).toBe(true);

    // Values decrypt with the new key only (the old app instance would need the previous key).
    const onlyNew = new FieldCodec(new AesGcmFieldCipher(newKey, 2));
    const row = (await t.db.root.execute(sql`select name_enc from clients where id = ${c.body.id}`)).rows[0] as { name_enc: Buffer };
    expect(onlyNew.dec('clients', 'name', c.body.id, row.name_enc)).toBe('Ротация');
  });
});

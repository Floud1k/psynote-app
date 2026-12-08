import { sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import type { FieldCodec } from './field-codec.js';
import { ENCRYPTED_COLUMNS } from './encrypted-columns.js';

/**
 * Re-encrypts, in batches, every value not written with the current key version.
 * Safe to re-run; old keys must stay in ENCRYPTION_KEYS_PREVIOUS until it completes.
 */
export async function rotateEncryption(db: Database, codec: FieldCodec, batch = 500): Promise<Record<string, number>> {
  const report: Record<string, number> = {};
  const version = codec.cipherVersion;
  for (const [table, column, idCol] of ENCRYPTED_COLUMNS) {
    const aadColumn = column.replace(/_enc$/, '');
    let done = 0;
    for (;;) {
      const res = await db.root.execute(
        sql`select ${sql.identifier(idCol)}::text as id, ${sql.identifier(column)} as blob from ${sql.identifier(table)}
            where ${sql.identifier(column)} is not null and get_byte(${sql.identifier(column)}, 0) <> ${version}
            limit ${batch}`,
      );
      const rows = res.rows as { id: string; blob: Buffer }[];
      if (!rows.length) break;
      await db.run(async () => {
        for (const r of rows) {
          const next = codec.reencrypt(table, aadColumn, r.id, r.blob);
          await db.db.execute(
            sql`update ${sql.identifier(table)} set ${sql.identifier(column)} = ${next} where ${sql.identifier(idCol)}::text = ${r.id}`,
          );
        }
      });
      done += rows.length;
    }
    report[`${table}.${column}`] = done;
  }
  return report;
}

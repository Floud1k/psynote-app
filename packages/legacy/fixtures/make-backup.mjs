// Regenerates fixtures/backup.v1.enc.json (password "fixture-pass", low iteration count for speed).
import { readFileSync, writeFileSync } from 'node:fs';
import { encryptBackup } from '../dist/index.js';

const here = new URL('.', import.meta.url);
const data = JSON.parse(readFileSync(new URL('psy-data.full.json', here), 'utf8'));
const ter = readFileSync(new URL('podrukoy.v1.json', here), 'utf8');
const payload = JSON.stringify({ data, theme: 'mint', ter, savedAt: '2026-12-08T09:00:00.000Z' });
writeFileSync(new URL('backup.v1.enc.json', here), await encryptBackup(payload, 'fixture-pass', 1000));

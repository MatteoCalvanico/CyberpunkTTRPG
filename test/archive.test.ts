import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRevision,
  isSaveConflict,
  packCharacter,
  unpackCharacter,
  type TransferDossier,
} from '../src/archive.ts';
import { createDossier, nextTimestamp } from '../src/model/character.ts';
import { makeZip, readZip } from '../src/zip.ts';

const character = {
  id: 'ref-01',
  handle: 'Rìo, "Alias" 💾',
  role: 'fixer',
  lang: 'it',
  step: 'life' as const,
  furthest: 3,
  finished: false,
  createdAt: '2026-03-10T12:15:00Z',
  updatedAt: '2026-10-25T02:15:00+02:00',
  stats: { int: 9, ref: 8 },
  notes: "'prima riga\r\nseconda riga",
  events: [{ title: 'Ritrovò sua sorella', year: 2018 }],
  empty: '',
  other: null,
  portrait: null,
};
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6VdAAAAAASUVORK5CYII=',
  'base64',
);
const names = new Map([
  ['character.csv', 1024 * 1024],
  ['portrait.png', 8 * 1024 * 1024],
]);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
async function csvFrom<T extends TransferDossier>(character: T) {
  const members = await readZip(await bytes(await packCharacter(character)), names);
  return decoder.decode(members.get('character.csv'));
}
function fromCsv(csv: string) {
  return makeZip([['character.csv', encoder.encode(csv)]]);
}
const errorCode = (code: string) => (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === code;

test('only the last observed local revision can be updated or removed, including v1 dates', () => {
  const old = { ...createDossier(), updatedAt: '2026-10-25T02:15:00+02:00' };
  assert.doesNotThrow(() => checkRevision(undefined, null));
  assert.throws(() => checkRevision(old, null), isSaveConflict);
  assert.doesNotThrow(() => checkRevision(old, old.updatedAt));
  const updatedAt = nextTimestamp(old.updatedAt, Date.parse(old.updatedAt));
  assert.equal(Date.parse(updatedAt), Date.parse(old.updatedAt) + 1);
  const next = { ...old, updatedAt };
  assert.throws(() => checkRevision(next, old.updatedAt), isSaveConflict);
  assert.throws(() => checkRevision(undefined, old.updatedAt), isSaveConflict);
  assert.doesNotThrow(() => checkRevision(next, updatedAt));
  assert.equal(Date.parse(nextTimestamp(updatedAt, 0)), Date.parse(updatedAt) + 1);
});

test('CSV preserves drafts, non-ASCII text, quotes, multiple lines, nested fields and nulls', async () => {
  const file = await packCharacter(character);
  assert.equal(file.type, 'application/zip');
  assert.deepEqual(await unpackCharacter(file), character);
  for (const handle of ['=SUM(A1)', "'=test", '--', '\tformula', '  @command', '\n+1']) {
    const record = { ...character, handle };
    const csv = await csvFrom(record);
    assert.ok(csv.includes('"handle","string","\''), csv);
    assert.deepEqual(await unpackCharacter(fromCsv(csv)), record);
  }
});

test('ZIP contains an original image file and its CSV reference', async () => {
  const record = { ...character, portrait: new Blob([png], { type: 'image/png' }) };
  const file = await packCharacter(record);
  const members = await readZip(await bytes(file), names);
  assert.deepEqual([...members.keys()], ['character.csv', 'portrait.png']);
  assert.ok(
    decoder.decode(members.get('character.csv')).includes('"portrait","file","portrait.png"'),
  );
  const restored = await unpackCharacter(file);
  assert.ok(restored.portrait);
  assert.equal(restored.portrait.type, 'image/png');
  assert.deepEqual(Buffer.from(await restored.portrait.arrayBuffer()), png);
  assert.deepEqual({ ...restored, portrait: null }, character);
});

test('imports a DEFLATE-compressed ZIP written by the Python standard library', async () => {
  const encoded =
    'UEsDBBQAAAAIAAAAIVzK0gqNnQAAAPcAAAANAAAAY2hhcmFjdGVyLmNzdo2PMQ7CMAxF90q9iSulHRjYuAJiYkEGu9RSSSLHLeq1WBkYOBBXoAFVrEienp//l1/3Rxv0gnYYWZMED61wT2BTZBixH7gsahCCZCr+DHEyTpZZh556Xvj2eUsf9aSMxrSxZdO4ZlW5unLNrnZrl2efxSHSf6KGX40PF6QMk3FcoPIofM20FS+pY4JjmI/Qg+n3gRjUFMVmYw4rizdQSwECFAMUAAAACAAAACFcytIKjZ0AAAD3AAAADQAAAAAAAAAAAAAAgAEAAAAAY2hhcmFjdGVyLmNzdlBLBQYAAAAAAQABADsAAADIAAAAAAA=';
  const restored = await unpackCharacter(new Blob([Buffer.from(encoded, 'base64')]));
  assert.equal(restored.id, 'pytest');
  assert.equal(restored.handle, 'Ròse');
  assert.equal(restored.finished, true);
});

test('rejects broken framing, invalid UTF-8, mismatched data and missing portrait', async () => {
  await assert.rejects(() => unpackCharacter(new Blob(['garbage'])), errorCode('invalid_archive'));
  await assert.rejects(
    () => unpackCharacter(makeZip([['character.csv', Uint8Array.of(0xff)]])),
    errorCode('invalid_archive'),
  );
  const data = await bytes(await packCharacter(character));
  data[50] ^= 1;
  await assert.rejects(() => unpackCharacter(new Blob([data])), errorCode('invalid_archive'));
  const csv = await csvFrom(character);
  await assert.rejects(
    () =>
      unpackCharacter(
        fromCsv(csv.replace('"portrait","file",""', '"portrait","file","portrait.png"')),
      ),
    errorCode('invalid_portrait'),
  );
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"life"', '"life'))),
    errorCode('invalid_character'),
  );
});

test('validates version, field types, dates, wizard progress and reserved property names', async () => {
  const csv = await csvFrom(character);
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"1",', '"2",'))),
    errorCode('unsupported_version'),
  );
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"false"', '"YES"'))),
    errorCode('invalid_character'),
  );
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"life"', '"unknown"'))),
    errorCode('invalid_character'),
  );
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"createdAt"', '"__proto__"'))),
    errorCode('invalid_character'),
  );
  await assert.rejects(
    () => unpackCharacter(fromCsv(csv.replace('"id","string"', '"role","string"'))),
    errorCode('invalid_character'),
  );
  await assert.rejects(
    () => packCharacter({ ...character, updatedAt: 'not a date' }),
    errorCode('invalid_character'),
  );
  await assert.rejects(
    () => packCharacter({ ...character, stats: JSON.parse('{"__proto__":{}}') }),
    errorCode('invalid_character'),
  );
});

test('rejects unsupported, mislabeled and oversized images', async () => {
  await assert.rejects(
    () =>
      packCharacter({ ...character, portrait: new Blob(['<svg/>'], { type: 'image/svg+xml' }) }),
    errorCode('invalid_portrait'),
  );
  await assert.rejects(
    () => packCharacter({ ...character, portrait: new Blob(['text'], { type: 'image/png' }) }),
    errorCode('invalid_portrait'),
  );
  await assert.rejects(
    () =>
      packCharacter({
        ...character,
        portrait: new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/png' }),
      }),
    errorCode('archive_too_large'),
  );
});

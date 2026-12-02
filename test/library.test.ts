import test from 'node:test';
import assert from 'node:assert/strict';
import { createDossier } from '../src/model/character.ts';
import { collectionOf, hashFor, readPage } from '../src/model/library.ts';
import { validateImportedCharacter } from '../src/import-validation.ts';
import { packCharacter, unpackCharacter } from '../src/archive.ts';
import { sessionFor } from '../src/play/session.ts';

test('legacy library entries are classified by completion and only playable entries can retire', () => {
  const record = createDossier();
  assert.equal(collectionOf(record), 'drafts');
  record.finished = true;
  assert.equal(collectionOf(record), 'roster');
  record.retiredAt = '2026-01-02T03:04:05.000Z';
  assert.equal(collectionOf(record), 'archive');
  record.retiredAt = null;
  assert.equal(collectionOf(record), 'roster');
});

test('each public route round-trips safely through bookmarks and browser history', () => {
  for (const view of ['drafts', 'roster', 'archive', 'builder'] as const) {
    assert.deepEqual(readPage(hashFor({ view })), { view });
  }
  for (const view of ['record', 'play'] as const) {
    for (const tab of ['sheet', 'advance', 'dossier'] as const) {
      const page = { view, id: 'name/with accents é', tab };
      assert.deepEqual(readPage(hashFor(page)), page);
    }
  }
  assert.deepEqual(readPage('#play/%'), { view: 'roster' });
  assert.deepEqual(readPage('#play/abc/unknown'), { view: 'play', id: 'abc', tab: 'sheet' });
});

test('ZIP preserves retirement, portrait, session values and improvement points together', async () => {
  const record = createDossier();
  record.finished = true;
  record.retiredAt = record.createdAt;
  record.handle = 'Mira';
  record.portrait = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
  record.session = {
    ...sessionFor(record),
    campaign: 'Rain in June',
    notes: 'Capitolo 4\nNuovi alleati',
    wounds: 3,
  };
  record.advancement = { general: 3, tracks: { notice: { gained: 1, credit: { 10: 2 } } } };
  const restored = validateImportedCharacter(await unpackCharacter(await packCharacter(record)));
  assert.equal(collectionOf(restored), 'archive');
  assert.deepEqual(restored.session, record.session);
  assert.deepEqual(restored.advancement, record.advancement);
  assert.deepEqual(await restored.portrait?.arrayBuffer(), await record.portrait.arrayBuffer());
});

test('rejects invalid retirement, session and improvement data during import', () => {
  const record = createDossier();
  for (const patch of [
    { retiredAt: record.createdAt },
    { retiredAt: '2026-01-01T12:00', finished: true },
    { advancement: { general: -1, tracks: {} } },
    { session: { version: 2 } },
    { session: { ...sessionFor(record), baseline: {} } },
  ]) {
    assert.throws(() => validateImportedCharacter({ ...record, ...patch }), {
      message: 'invalid_character',
    });
  }
});

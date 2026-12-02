import test from 'node:test';
import type { Character } from '../src/model/types.ts';
import assert from 'node:assert/strict';
import { initialRules, statIds } from '../src/rules.ts';
import { initialStory } from '../src/story.ts';
import { validateImportedCharacter } from '../src/import-validation.ts';
import { packCharacter, unpackCharacter } from '../src/archive.ts';

function draft(): Character {
  const now = new Date().toISOString();
  return {
    ...initialRules(),
    ...initialStory(),
    id: 'new-draft',
    role: '',
    step: 'role',
    finished: false,
    furthest: 0,
    handle: '',
    createdAt: now,
    updatedAt: now,
  };
}
const item = {
  key: 'kit',
  category: 'gear',
  uid: 'test-id-0',
  label: ['Tech toolkit', 'Attrezzi da tecnico'],
  hl: 0,
  price: 100,
  note: '',
  worn: false,
  deck: null,
};

test('imports a pristine draft with the actual application defaults', async () => {
  const original = draft();
  assert.deepEqual(
    validateImportedCharacter(await unpackCharacter(await packCharacter(original))),
    original,
  );
});

test('accepts partial rules, nested events, custom equipment and a personal skill', async () => {
  const record = draft();
  Object.assign(record, {
    age: 25,
    role: 'solo',
    step: 'gear',
    furthest: 5,
    sponsor: 'corporate',
    sponsorTerms: 'A service owed',
    career: { solo: { special: 3, brawl: null } },
    pickup: { 'language:Français': 1 },
    inventory: [
      {
        ...item,
        key: 'custom',
        label: ['Échelle télescopique', 'Scala telescopica'],
        note: 'Note, con una "citazione".',
      },
    ],
  });
  record.stats.REF = null;
  record.story = {
    profile: { origin: 2, language: 'Zulu', siblingCount: 0 },
    siblings: { '1': { name: 'Ève', sex: 1 } },
    events: {
      '17': {
        kind: 1,
        fortune: 2,
        win: 4,
        training: 'martial',
        subject: 'Aikido',
        note: 'Prima sera.',
      },
      '25': { kind: 0 },
    },
    notes: 'Prima riga\nSeconda',
  };
  record.lifeEffects = { cash: -10, stats: { REF: -1 }, skills: { 'language:Zulu': 8 } };
  assert.deepEqual(
    validateImportedCharacter(await unpackCharacter(await packCharacter(record))),
    record,
  );
});

test('prevents malformed nested structures from being handed to the renderer or committed to a library', () => {
  const record = draft();
  const invalid = [
    { role: 'invalid' },
    { inventory: [null] },
    { inventory: [{ ...item, uid: 'invalid id' }] },
    { inventory: [{ ...item, category: 'unknown' }] },
    { inventory: [item, item] },
    { inventory: [{ ...item, label: 'Wrong' }] },
    { stats: 'invalid' },
    { statDice: [{}, 'x'] },
    { career: { solo: null } },
    { pickup: { toString: 2 } },
    { age: '90000' },
    { lifeEffects: { skills: null } },
    { story: { ...record.story, events: { '17': null } } },
    { story: { ...record.story, events: { '17': { kind: 1000 } } } },
    { story: { ...record.story, siblings: { '1': false } } },
    { sponsor: 'unknown' },
    { sponsorTerms: ['invalid'] },
    { statDice: Array(10).fill(3) },
    {
      story: {
        ...record.story,
        siblings: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [String(i + 1), {}])),
      },
    },
  ];
  for (const fields of invalid) {
    assert.throws(
      () => validateImportedCharacter({ ...record, ...fields }),
      (error) => error instanceof Error && 'code' in error && error.code === 'invalid_character',
    );
  }
});

test('retains long manual notes, long training names and paginated years in mid-edit drafts', async () => {
  const record = draft();
  record.age = Number.MAX_SAFE_INTEGER;
  record.appearance = 'Descrizione '.repeat(13000);
  const subject = 'Stile '.repeat(80).trim();
  record.story.notes = 'È una storia molto lunga. '.repeat(400);
  record.story.events[String(record.age)] = {
    kind: 1,
    fortune: 2,
    win: 4,
    training: 'martial',
    subject,
  };
  record.lifeEffects.skills['martial:' + subject] = 2;
  for (const id of statIds) record.stats[id] = null;
  const restored = await unpackCharacter(await packCharacter(record));
  assert.deepEqual(validateImportedCharacter(restored), record);
});

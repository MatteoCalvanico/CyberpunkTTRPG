import { validateImportedCharacter } from '../src/import-validation.ts';
import { packCharacter, unpackCharacter } from '../src/archive.ts';
import { createDossier } from '../src/model/character.ts';
import type { Character } from '../src/model/types.ts';
import type { LifeNav } from '../src/model/story-types.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialStory, advanceLife, story, storyEffects } from '../src/story.ts';

test('Continue follows each incomplete Lifepath section and jumps to an unfinished year', () => {
  const c = { ...initialStory(), id: 'guided-life', age: 19 };
  let nav: Readonly<LifeNav> = Object.freeze({ section: 'style', year: 17 });
  const next = () => {
    const result = advanceLife(c, 'en', nav);
    nav = Object.freeze(result.nav);
    return result;
  };
  assert.match(next().issues[0], /origins/);
  Object.assign(c.story.profile, {
    origin: 1,
    language: 'English',
    hair: 1,
    clothing: 1,
    detail: 1,
  });
  assert.deepEqual(next(), { done: false, issues: [], nav: { section: 'family', year: 17 } });
  assert.match(next().issues[0], /family/);
  Object.assign(c.story.profile, {
    family: 1,
    parents: 1,
    status: 2,
    childhood: 6,
    siblingCount: 8,
  });
  assert.deepEqual(next(), { done: false, issues: [], nav: { section: 'drive', year: 17 } });
  assert.match(next().issues[0], /motivations/);
  Object.assign(c.story.profile, { person: 1, value: 1, trait: 1, outlook: 1, possession: 1 });
  c.story.events = { 17: { kind: 4 }, 19: { kind: 4 } };
  assert.deepEqual(next(), { done: false, issues: [], nav: { section: 'years', year: 18 } });
  assert.match(next().issues[0], /age 18/);
  c.story.events[18] = { kind: 4 };
  assert.deepEqual(next(), { done: true, issues: [], nav: { section: 'years', year: 18 } });
  assert.deepEqual(advanceLife(c, 'it', { section: 'style', year: 17 }), {
    done: true,
    issues: [],
    nav: { section: 'style', year: 17 },
  });
});

test('Lifepath effects recompute on age, debt and training changes', () => {
  const c: Character = {
    ...createDossier(),
    age: 19,
    role: 'techie',
    career: { techie: { education: 2 } },
  };
  c.story.profile = { origin: 10, language: 'Italian' };
  c.story.events = {
    17: { kind: 1, fortune: 1, loss: 1, amount: 7, debt: true },
    18: { kind: 1, fortune: 2, win: 5, training: 'education' },
    19: { kind: 1, fortune: 1, loss: 5, accident: 1 },
    20: { kind: 1, fortune: 2, win: 2, amount: 4 },
  };
  assert.deepEqual(storyEffects(c), {
    cash: 0,
    stats: { ATTR: -5 },
    skills: { 'language:Italian': 8, education: 1 },
  });
  c.age = 20;
  c.story.events[17].debt = false;
  delete c.career.techie.education;
  assert.deepEqual(storyEffects(c), {
    cash: -300,
    stats: { ATTR: -5 },
    skills: { 'language:Italian': 8, education: 2 },
  });
});

test('atlas groups cover every core origin and preserve shared regions and language choices', async () => {
  const { zones, withOrigin } = await import('../src/features/story/origins.ts');
  const ids = new Set(zones.flatMap((zone) => zone.origins));
  assert.deepEqual(
    [...ids].sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  assert.deepEqual(zones.find((zone) => zone.id === 'north-america')?.origins, [1, 7, 8]);
  const p = { origin: 10, language: 'Italian', trait: 2 };
  assert.deepEqual(withOrigin(p, 7), { origin: 7, language: '', trait: 2 });
  assert.deepEqual(withOrigin({ ...p, language: 'English' }, 7), {
    origin: 7,
    language: 'English',
    trait: 2,
  });
  assert.deepEqual(withOrigin(p, 1), { origin: 1, language: 'English', trait: 2 });
  assert.deepEqual(withOrigin(p, 0), { origin: 0, language: '', trait: 2 });
  assert.equal(p.language, 'Italian');
});

test('Pacific language options follow page 34 while v1 dossiers retain their saved vocabulary', async () => {
  const { languages, storyIssues } = await import('../src/story.ts');
  const modern = languages(5);
  assert.ok(modern.includes('Malayan') && modern.includes('Sudanese'));
  assert.ok(!modern.includes('Malay') && !modern.includes('Sundanese'));
  for (const name of ['Malay', 'Sundanese', 'Malayan', 'Sudanese']) {
    const c = createDossier();
    c.story.profile = { origin: 5, language: name, hair: 1, clothing: 1, detail: 1 };
    assert.equal(storyEffects(c).skills['language:' + name], 8);
    assert.ok(!storyIssues('life', c, 'en').some((issue) => issue.includes('origins')));
  }
});

test('editing lifepath notes preserves additional fields from a v1 dossier', async () => {
  const draft = createDossier();
  const extended = {
    ...draft,
    story: { ...draft.story, tableJournal: { session: 1, names: ['Mica'] } },
  };
  const imported = validateImportedCharacter(await unpackCharacter(await packCharacter(extended)));
  const character = { ...draft, ...imported };
  const edited = { ...character, story: { ...story(character), notes: 'Updated at the table.' } };
  const restored = validateImportedCharacter(await unpackCharacter(await packCharacter(edited)));
  assert.deepEqual(restored.story, { ...extended.story, notes: 'Updated at the table.' });
});

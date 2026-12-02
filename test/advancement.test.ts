import { advancementBlock } from '../src/play/advance-controls.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDossier } from '../src/model/character.ts';
import { skillTotals } from '../src/rules.ts';
import { validateImportedCharacter } from '../src/import-validation.ts';
import { packCharacter, unpackCharacter } from '../src/archive.ts';
import {
  applyAdvancement,
  availableFor,
  difficulty,
  getPlaySkills,
  nextCost,
  specialRank,
  teacherLimit,
  trainingPrice,
  validateAdvancement,
} from '../src/play/advancement.ts';
import type { Character } from '../src/model/types.ts';

function solo(): Character {
  return {
    ...createDossier(),
    role: 'solo',
    career: { solo: { special: 4, notice: 2 } },
    pickup: {},
    finished: true,
  };
}
type Change = Parameters<typeof applyAdvancement>[1];
function apply(c: Character, change: Change) {
  const answer = applyAdvancement(c, change);
  assert.equal(answer.error, undefined);
  assert.ok(answer.state);
  return { ...c, advancement: answer.state };
}

test('Printed IP prices use 10 for acquisition, current rank thereafter, and the p. 42 cap', () => {
  assert.equal(nextCost(0, 4), 10);
  assert.equal(nextCost(1, 1), 10);
  assert.equal(nextCost(4, difficulty('martial:Choi Li Fut')), 120);
  assert.equal(nextCost(4, difficulty('special:solo')), 40);
  assert.equal(nextCost(2, difficulty('language:Korean')), 40);
  assert.equal(nextCost(2, difficulty('martial:Unknown style')), null);
  assert.equal(nextCost(10, 1), null);
  assert.equal(difficulty('gyro'), 3);
  assert.equal(difficulty('basic'), 2);
  assert.equal(difficulty('stealth'), 2);
});

test('Experience remains attached to its own skill; new skills, role changes and general awards keep separate accounts', () => {
  const base = solo();
  let c = apply(base, { kind: 'reserve', amount: 18 });
  c = apply(c, { kind: 'award', source: 'general', key: 'language:Japanese', amount: 10 });
  c = apply(c, { kind: 'raise', key: 'language:Japanese' });
  assert.equal(c.advancement?.general, 8);
  assert.equal(getPlaySkills(c)['language:Japanese'], 1);
  c = apply(c, { kind: 'award', source: 'experience', key: 'special', amount: 40 });
  assert.equal(applyAdvancement(c, { kind: 'raise', key: 'notice' }).error, 'credit');
  c = apply(c, { kind: 'raise', key: 'special' });
  assert.equal(specialRank(c), 5);
  assert.deepEqual(skillTotals(c), skillTotals(base));
  assert.equal(specialRank({ ...c, role: 'cop', career: { cop: { special: 2 } } }), 2);
  assert.equal(
    applyAdvancement(c, { kind: 'award', source: 'experience', key: 'special:cop', amount: 3 })
      .error,
    'skill',
  );
  assert.equal(
    applyAdvancement(c, { kind: 'award', source: 'general', key: 'notice', amount: 9 }).error,
    'credit',
  );
});

test('A distinct learned language in the printed family discounts the actual cost once', () => {
  const c0 = solo();
  let c: Character = {
    ...c0,
    lifeEffects: { ...c0.lifeEffects, skills: { 'language:Cantonese': 8 } },
  };
  assert.deepEqual(trainingPrice('language:Mandarin', getPlaySkills(c)), {
    cost: 9,
    related: 'Cantonese',
  });
  c = apply(c, { kind: 'award', source: 'study', key: 'language:Mandarin', amount: 9 });
  c = apply(c, { kind: 'raise', key: 'language:Mandarin' });
  assert.equal(getPlaySkills(c)['language:Mandarin'], 1);
  assert.equal(availableFor(c.advancement?.tracks['language:Mandarin'], 2), 0);
  assert.equal(trainingPrice('language:Mandarin', getPlaySkills(c)).cost, 29);
  assert.equal(trainingPrice('language:Thai', getPlaySkills(c)).cost, 9);
  c = { ...c, lifeEffects: { ...c.lifeEffects, skills: {} } };
  assert.deepEqual(trainingPrice('language:Tibetan', getPlaySkills(c)), {
    cost: 9,
    related: 'Mandarin',
  });
  assert.equal(trainingPrice('language:Mandarin', getPlaySkills(c)).cost, 30);
  assert.equal(trainingPrice('language:Japanese', getPlaySkills(c)).cost, 10);
  assert.equal(trainingPrice('language:Ukrainian', { 'language:Ukranian': 4 }).cost, 10);
  assert.equal(trainingPrice('language:Dutch', { 'language:Inglese': 3 }).cost, 9);
  assert.equal(trainingPrice('language:Dutch', { 'language:English': 0 }).cost, 10);
});

test('A referee can award direct experience for successful use toward acquiring a skill from zero', () => {
  let c = apply(solo(), { kind: 'award', source: 'experience', key: 'dance', amount: 5 });
  assert.equal(applyAdvancement(c, { kind: 'raise', key: 'dance' }).error, 'credit');
  c = apply(c, { kind: 'award', source: 'experience', key: 'dance', amount: 5 });
  c = apply(c, { kind: 'raise', key: 'dance' });
  assert.equal(getPlaySkills(c).dance, 1);
  assert.equal(skillTotals(c).dance, undefined);
});

test('Study and teacher credits retain their rank limits when combined with other awards', () => {
  let c = solo();
  c = apply(c, { kind: 'award', source: 'study', key: 'dance', amount: 22 });
  c = apply(c, { kind: 'raise', key: 'dance' });
  c = apply(c, { kind: 'raise', key: 'dance' });
  assert.equal(getPlaySkills(c).dance, 2);
  assert.equal(availableFor(c.advancement?.tracks.dance, 3), 0);
  assert.equal(c.advancement?.tracks.dance.credit[2], 2);
  assert.equal(
    applyAdvancement(c, { kind: 'award', source: 'study', key: 'dance', amount: 1 }).error,
    'cap',
  );
  assert.equal(teacherLimit(6, 1), 3);
  assert.equal(teacherLimit(2, 8), 2);
  assert.equal(
    applyAdvancement(c, {
      kind: 'award',
      source: 'teacher',
      teacherRank: 2,
      teaching: 8,
      key: 'dance',
      amount: 1,
    }).error,
    'teacher',
  );
  c = apply(c, {
    kind: 'award',
    source: 'teacher',
    teacherRank: 6,
    teaching: 1,
    key: 'dance',
    amount: 15,
  });
  c = apply(c, { kind: 'award', source: 'experience', key: 'dance', amount: 10 });
  c = apply(c, { kind: 'raise', key: 'dance' });
  assert.equal(getPlaySkills(c).dance, 3);
  assert.equal(c.advancement?.tracks.dance.credit[10], 5);
  assert.equal(availableFor(c.advancement?.tracks.dance, 4), 5);
});

test('Referee corrections, prerequisites and legacy empty drafts are validated and transferable', async () => {
  let c = solo();
  assert.ok(validateAdvancement(undefined));
  assert.deepEqual(getPlaySkills(c), skillTotals(c));
  assert.ok(!validateAdvancement({ general: -1, tracks: {} }));
  assert.ok(!validateAdvancement({ general: 0, tracks: { notice: { gained: 11, credit: {} } } }));
  assert.ok(
    !validateAdvancement({ general: 0, tracks: { notice: { gained: 1, credit: { 11: 4 } } } }),
  );
  assert.ok(
    !validateAdvancement({
      general: 0,
      tracks: { 'special:no-such-role': { gained: 0, credit: {} } },
    }),
  );
  assert.ok(
    !validateAdvancement({
      general: 0,
      tracks: JSON.parse('{"__proto__":{"gained":1,"credit":{}}}'),
    }),
  );
  c = apply(c, { kind: 'correctSkill', key: 'notice', gained: 3, cap: 10, balance: 13 });
  assert.equal(getPlaySkills(c).notice, 5);
  assert.equal(c.career.solo.notice, 2);
  assert.equal(
    applyAdvancement(c, { kind: 'correctSkill', key: 'notice', gained: 9, cap: 10, balance: 0 })
      .error,
    'amount',
  );
  c = apply(c, { kind: 'award', source: 'experience', key: 'pharma', amount: 10 });
  assert.equal(applyAdvancement(c, { kind: 'raise', key: 'pharma' }).error, 'prerequisite');
  c = apply(c, { kind: 'correctGeneral', balance: 41 });
  const restored = validateImportedCharacter(await unpackCharacter(await packCharacter(c)));
  assert.deepEqual(restored.advancement, c.advancement);
});

test('action explanations predict the actual award, increase and correction result', () => {
  const en = (a: string) => a,
    it = (_: string, b: string) => b;
  let c = solo();
  const reserve: Change = { kind: 'reserve', amount: 3 };
  assert.equal(advancementBlock(c, reserve, en), undefined);
  assert.match(advancementBlock(c, reserve, it, true) ?? '', /salvataggio/);
  c = apply(c, reserve);
  assert.match(
    advancementBlock(c, { kind: 'award', key: 'dance', source: 'general', amount: 4 }, it) ?? '',
    /3 PI/,
  );
  assert.match(advancementBlock(c, { kind: 'raise', key: 'pharma' }, en) ?? '', /Chemistry \+4/);
  assert.match(advancementBlock(c, { kind: 'raise', key: 'special' }, en) ?? '', /40 more/);
  assert.match(
    advancementBlock(c, { kind: 'award', key: 'special', source: 'study', amount: 1 }, en) ?? '',
    /\+2/,
  );
  assert.match(
    advancementBlock(
      c,
      { kind: 'award', key: 'special', source: 'teacher', teacherRank: 5, teaching: 1, amount: 1 },
      en,
    ) ?? '',
    /\+3/,
  );
  assert.match(
    advancementBlock(
      c,
      { kind: 'correctSkill', key: 'special', gained: 7, cap: 10, balance: 0 },
      it,
    ) ?? '',
    /0 a 6/,
  );
  assert.equal(
    advancementBlock(
      c,
      { kind: 'correctSkill', key: 'special', gained: 0, cap: 10, balance: 0 },
      it,
    ),
    undefined,
  );
  assert.equal(c.advancement?.general, 3);
  assert.deepEqual(c.advancement?.tracks, {});
});

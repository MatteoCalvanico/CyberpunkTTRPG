import { isDossierDate } from './archive.ts';
import { validateSession } from './play/session.ts';
import { validateAdvancement } from './play/advancement.ts';
import type { Character } from './model/types.ts';
import { isRecord as record } from './model/types.ts';
import type { RulesState } from './model/rule-types.ts';
import type { StoryState } from './model/story-types.ts';
import { roles, skills, stats } from './rules-data.ts';
import { tables } from './story-data.ts';
import { market, categories } from './market.ts';

// Unbounded user collections are physically limited by the byte length of a CSV.
const maxCsvBytes = 1024 * 1024;
const roleIds = new Set(roles.map((role) => role.id));
const safeToken = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const text = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= maxCsvBytes;
const number = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const integer = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && number(value, min, max);
const list = (
  value: unknown,
  limit: number,
  accepts: (item: unknown) => boolean,
): value is unknown[] => Array.isArray(value) && value.length <= limit && value.every(accepts);
const dictionary = (
  value: unknown,
  limit: number,
  accepts: (key: string, item: unknown) => boolean,
) =>
  record(value) &&
  Object.keys(value).length <= limit &&
  Object.entries(value).every(([key, item]) => accepts(key, item));

function requireShape(ok: unknown): asserts ok {
  if (!ok) throw Object.assign(new Error('invalid_character'), { code: 'invalid_character' });
}

function isSkill(key: string) {
  return Object.hasOwn(skills, key.split(':', 1)[0]);
}

function validateRules(c: Record<string, unknown>) {
  requireShape(typeof c.role === 'string' && (c.role === '' || roleIds.has(c.role)));
  requireShape(
    typeof c.statMethod === 'string' && ['random', 'fast', 'cinematic'].includes(c.statMethod),
  );
  requireShape(c.statPool === null || integer(c.statPool, 0, 90));
  requireShape(list(c.statDice, 9, (n) => integer(n, 0, 10)));
  requireShape(
    dictionary(
      c.stats,
      9,
      (key, value) => Object.hasOwn(stats, key) && (value === null || integer(value, 0, 10)),
    ),
  );
  requireShape(
    dictionary(
      c.career,
      roleIds.size,
      (role, ranks) =>
        roleIds.has(role) &&
        dictionary(
          ranks,
          maxCsvBytes,
          (key, n) => (key === 'special' || isSkill(key)) && (n === null || integer(n, 0, 10)),
        ),
    ),
  );
  requireShape(
    dictionary(
      c.pickup,
      maxCsvBytes,
      (key, n) => isSkill(key) && (n === null || integer(n, 0, 10)),
    ),
  );
  requireShape(
    typeof c.soloStyle === 'string' &&
      ['brawl', 'martial'].includes(c.soloStyle) &&
      text(c.martialStyle),
  );
  requireShape(
    list(
      c.techChoices,
      3,
      (key) => typeof key === 'string' && (key === '' || Object.hasOwn(skills, key)),
    ),
  );
  for (const roll of [c.payday, c.jobRoll]) requireShape(roll === null || integer(roll, 0, 6));
  requireShape(
    c.sponsor === undefined ||
      (typeof c.sponsor === 'string' &&
        ['', 'military', 'syndicate', 'corporate'].includes(c.sponsor)),
  );
  requireShape(c.sponsorTerms === undefined || text(c.sponsorTerms));
  const ids = new Set<string>();
  requireShape(
    list(c.inventory, maxCsvBytes, (item) => {
      if (!record(item) || !safeToken(item.uid) || !text(item.key)) return false;
      if (ids.has(item.uid)) return false;
      ids.add(item.uid);
      if (!Object.hasOwn(market, item.key) && item.key !== 'custom') return false;
      if (
        item.iconKey !== undefined &&
        (typeof item.iconKey !== 'string' ||
          (item.iconKey !== 'custom' && !Object.hasOwn(market, item.iconKey)))
      )
        return false;
      return (
        typeof item.category === 'string' &&
        Object.hasOwn(categories, item.category) &&
        (item.note === undefined || text(item.note)) &&
        list(item.label, 2, text) &&
        item.label.length === 2 &&
        number(item.price, 0, Number.MAX_SAFE_INTEGER) &&
        number(item.hl, 0, 10000) &&
        (item.worn === undefined || typeof item.worn === 'boolean') &&
        (item.deck == null || item.deck === '' || safeToken(item.deck))
      );
    }),
  );
}

const profileFields = new Set([
  'origin',
  'clothing',
  'hair',
  'detail',
  'family',
  'parents',
  'parentFate',
  'status',
  'tragedy',
  'childhood',
  'siblingCount',
  'trait',
  'value',
  'person',
  'outlook',
  'possession',
]);
const eventOptions = new Set(
  Object.keys(tables).filter(
    (key) => !profileFields.has(key) && key !== 'order' && key !== 'regard',
  ),
);
const tableSizes = new Map(Object.entries(tables).map(([key, table]) => [key, table.rows.length]));
const validRoll = (key: string, n: unknown) => integer(n, 0, tableSizes.get(key) ?? -1);
const yearKey = (key: string) => /^[1-9][0-9]*$/.test(key) && Number.isSafeInteger(Number(key));

function validateStory(c: Record<string, unknown>) {
  requireShape(text(c.realName) && text(c.pronouns) && text(c.appearance) && text(c.demeanor));
  requireShape(c.age === null || Number.isSafeInteger(c.age));
  const story = c.story;
  requireShape(record(story) && text(story.notes));
  requireShape(
    dictionary(story.profile, profileFields.size + 1, (key, value) =>
      key === 'language' ? text(value) : profileFields.has(key) && validRoll(key, value),
    ),
  );
  requireShape(
    dictionary(
      story.siblings,
      7,
      (index, sibling) =>
        /^[1-7]$/.test(index) &&
        dictionary(sibling, 4, (key, value) =>
          key === 'name'
            ? text(value)
            : ['sex', 'order', 'regard'].includes(key) && validRoll(key, value),
        ),
    ),
  );
  requireShape(
    dictionary(
      story.events,
      maxCsvBytes,
      (year, event) =>
        yearKey(year) &&
        Number(year) >= 17 &&
        dictionary(event, eventOptions.size + 5, (key, value) => {
          if (key === 'note') return text(value);
          if (key === 'name' || key === 'subject' || key === 'training') return text(value);
          if (key === 'debt') return typeof value === 'boolean';
          return eventOptions.has(key) && validRoll(key, value);
        }),
    ),
  );
  const effects = c.lifeEffects;
  requireShape(record(effects) && Number.isSafeInteger(effects.cash));
  requireShape(
    dictionary(effects.stats, 9, (key, n) => Object.hasOwn(stats, key) && Number.isSafeInteger(n)),
  );
  requireShape(
    dictionary(effects.skills, maxCsvBytes, (key, n) => isSkill(key) && Number.isSafeInteger(n)),
  );
}

// Check shape before an imported record can reach a renderer or become persistent.
// Budget and progression rules are checked separately so incomplete drafts travel too.
type ImportedFields = Omit<StoryState, 'portrait' | 'handle'> &
  Omit<RulesState, 'sponsor' | 'sponsorTerms'> &
  Partial<Pick<RulesState, 'sponsor' | 'sponsorTerms'>> &
  Pick<Character, 'session' | 'advancement' | 'retiredAt'>;

function checkDossierFields(c: unknown): asserts c is ImportedFields {
  requireShape(record(c));
  requireShape(c.retiredAt == null || (c.finished && isDossierDate(c.retiredAt)));
  requireShape(c.session === undefined || validateSession(c.session));
  requireShape(c.advancement === undefined || validateAdvancement(c.advancement));
  validateRules(c);
  validateStory(c);
}
export function validateImportedCharacter<T>(c: T): T & ImportedFields {
  checkDossierFields(c);
  return c;
}

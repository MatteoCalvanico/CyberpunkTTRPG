import { roles, skills, stats } from './rules-data.js';
import { tables } from './story-data.js';
import { market, categories } from './market.js';

// Unbounded user collections are physically limited by the byte length of a CSV.
const maxCsvBytes = 1024 * 1024;
const roleIds = new Set(roles.map(role => role.id));
const safeToken = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const text = value => typeof value === 'string' && value.length <= maxCsvBytes;
const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const integer = (value, min, max) => Number.isInteger(value) && number(value, min, max);
const record = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const list = (value, limit, accepts) => Array.isArray(value) && value.length <= limit && value.every(accepts);
const dictionary = (value, limit, accepts) => record(value) && Object.keys(value).length <= limit &&
  Object.entries(value).every(([key, item]) => accepts(key, item));

function requireShape(ok) {
  if (!ok) throw Object.assign(new Error('invalid_character'), { code: 'invalid_character' });
}

function isSkill(key) {
  return Object.hasOwn(skills, key.split(':', 1)[0]);
}

function validateRules(c) {
  requireShape(c.role === '' || roleIds.has(c.role));
  requireShape(['random', 'fast', 'cinematic'].includes(c.statMethod));
  requireShape(c.statPool === null || integer(c.statPool, 0, 90));
  requireShape(list(c.statDice, 9, n => integer(n, 0, 10)));
  requireShape(dictionary(c.stats, 9, (key, value) => Object.hasOwn(stats, key) && (value === null || integer(value, 0, 10))));
  requireShape(dictionary(c.career, roleIds.size, (role, ranks) =>
    roleIds.has(role) && dictionary(ranks, maxCsvBytes, (key, n) => (key === 'special' || isSkill(key)) && (n === null || integer(n, 0, 10)))));
  requireShape(dictionary(c.pickup, maxCsvBytes, (key, n) => isSkill(key) && (n === null || integer(n, 0, 10))));
  requireShape(['brawl','martial'].includes(c.soloStyle) && text(c.martialStyle));
  requireShape(list(c.techChoices, 3, key => typeof key === 'string' && (key === '' || Object.hasOwn(skills, key))));
  for (const roll of [c.payday, c.jobRoll]) requireShape(roll === null || integer(roll, 0, 6));
  requireShape(c.sponsor === undefined || ['', 'military', 'syndicate', 'corporate'].includes(c.sponsor));
  requireShape(c.sponsorTerms === undefined || text(c.sponsorTerms));
  requireShape(list(c.inventory, maxCsvBytes, item => {
    if (!record(item) || !safeToken(item.uid) || !text(item.key)) return false;
    if (!Object.hasOwn(market, item.key) && item.key !== 'custom') return false;
    if (item.iconKey !== undefined && (typeof item.iconKey !== 'string' || (item.iconKey !== 'custom' && !Object.hasOwn(market, item.iconKey)))) return false;
    return Object.hasOwn(categories, item.category) && (item.note === undefined || text(item.note)) &&
      list(item.label, 2, text) && item.label.length === 2 &&
      number(item.price, 0, Number.MAX_SAFE_INTEGER) && number(item.hl, 0, 10000) &&
      (item.worn === undefined || typeof item.worn === 'boolean') &&
      (item.deck == null || item.deck === '' || safeToken(item.deck));
  }));
  requireShape(new Set(c.inventory.map(item => item.uid)).size === c.inventory.length);
}

const profileFields = new Set([
  'origin', 'clothing', 'hair', 'detail', 'family', 'parents', 'parentFate', 'status', 'tragedy',
  'childhood', 'siblingCount', 'trait', 'value', 'person', 'outlook', 'possession',
]);
const eventOptions = new Set(Object.keys(tables).filter(key => !profileFields.has(key) && key !== 'order' && key !== 'regard'));
const validRoll = (key, n) => integer(n, 0, tables[key].rows.length);
const yearKey = key => /^[1-9][0-9]*$/.test(key) && Number.isSafeInteger(Number(key));

function validateStory(c) {
  requireShape(text(c.realName) && text(c.pronouns) && text(c.appearance) && text(c.demeanor));
  requireShape(c.age === null || Number.isSafeInteger(c.age));
  const story = c.story;
  requireShape(record(story) && text(story.notes));
  requireShape(dictionary(story.profile, profileFields.size + 1, (key, value) =>
    key === 'language' ? text(value) : profileFields.has(key) && validRoll(key, value)));
  requireShape(dictionary(story.siblings, 7, (index, sibling) =>
    /^[1-7]$/.test(index) && dictionary(sibling, 4, (key, value) =>
      key === 'name' ? text(value) : ['sex', 'order', 'regard'].includes(key) && validRoll(key, value))));
  requireShape(dictionary(story.events, maxCsvBytes, (year, event) =>
    yearKey(year) && Number(year) >= 17 && dictionary(event, eventOptions.size + 5, (key, value) => {
      if (key === 'note') return text(value);
      if (key === 'name' || key === 'subject' || key === 'training') return text(value);
      if (key === 'debt') return typeof value === 'boolean';
      return eventOptions.has(key) && validRoll(key, value);
    })));
  const effects = c.lifeEffects;
  requireShape(record(effects) && Number.isSafeInteger(effects.cash));
  requireShape(dictionary(effects.stats, 9, (key, n) => Object.hasOwn(stats, key) && Number.isSafeInteger(n)));
  requireShape(dictionary(effects.skills, maxCsvBytes, (key, n) => isSkill(key) && Number.isSafeInteger(n)));
}

// Check shape before an imported record can reach a renderer or become persistent.
// Budget and progression rules are checked separately so incomplete drafts travel too.
export function validateImportedCharacter(c) {
  requireShape(record(c));
  validateRules(c);
  validateStory(c);
  return c;
}

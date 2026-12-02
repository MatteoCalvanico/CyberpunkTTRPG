import type { Character, Label, Lang, StepId, Translate } from './model/types.ts';
import type { StatId } from './model/rule-types.ts';
import type {
  EventKey,
  LifeEffects,
  LifeEvent,
  LifeNav,
  LifeSection,
  LifeStory,
  ProfileKey,
  ProfileSection,
  StoryProfile,
  StoryState,
  TableKey,
} from './model/story-types.ts';
import { languages, languageName, tables } from './story-data.ts';
import { roles, skills } from './rules-data.ts';
import { skillLabel, skillTotals } from './rules.ts';

const sections: ReadonlyArray<readonly [LifeSection, string, string]> = [
  ['style', 'Origins & style', 'Origini e stile'],
  ['family', 'Family', 'Famiglia'],
  ['drive', 'Motivations', 'Motivazioni'],
  ['years', 'Life events', 'Eventi di vita'],
];
const styleKeys = ['origin', 'clothing', 'hair', 'detail'] as const;
const driveKeys = ['trait', 'value', 'person', 'outlook', 'possession'] as const;
const siblingsKeys = ['sex', 'order', 'regard'] as const;

const local = (pair: readonly string[] | undefined, lang: Lang) =>
  pair?.[lang === 'it' ? 1 : 0] || '';
const roll = (sides: number) => 1 + Math.floor(Math.random() * sides);
const allowedAge = (age: unknown): age is number =>
  typeof age === 'number' && Number.isSafeInteger(age) && age >= 16;
const list = <T extends object>(object: T | undefined | null): Partial<T> =>
  object && typeof object === 'object' && !Array.isArray(object) ? object : {};
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const result = (key: TableKey, n: number | undefined, lang: Lang) =>
  local(tables[key].rows[(n ?? 0) - 1], lang);
const isChoice = (key: TableKey, value: number | undefined): value is number =>
  typeof value === 'number' && Number.isInteger(value) && Boolean(tables[key].rows[value - 1]);
const label = (key: TableKey, lang: Lang) => local(tables[key].title, lang);
const rolls = (key: TableKey) => tables[key].faces[roll(tables[key].faces.length) - 1];

export function initialStory(): StoryState {
  return {
    handle: '',
    realName: '',
    pronouns: '',
    age: null,
    appearance: '',
    demeanor: '',
    story: { profile: {}, siblings: {}, events: {}, notes: '' },
    portrait: null,
    lifeEffects: { cash: 0, stats: {}, skills: {} },
  };
}

function dictionary<V>(values: Record<string, V> | undefined): Record<string, V> {
  return values && typeof values === 'object' && !Array.isArray(values) ? values : {};
}
function story(c: StoryState): LifeStory {
  const s = c.story;
  return {
    ...s,
    notes: s?.notes ?? '',
    profile: list(s?.profile),
    siblings: dictionary(s?.siblings),
    events: dictionary(s?.events),
  };
}
function familyKeys(p: StoryProfile): ProfileKey[] {
  return [
    'family',
    'parents',
    ...(p.parents === 2 ? (['parentFate'] as const) : []),
    'status',
    ...(p.status === 1 ? (['tragedy'] as const) : []),
    'childhood',
    'siblingCount',
  ];
}
function siblingsCount(p: StoryProfile) {
  return isChoice('siblingCount', p.siblingCount) && p.siblingCount < 8 ? p.siblingCount : 0;
}

function eventKeys(e: LifeEvent): EventKey[] {
  const keys: EventKey[] = ['kind'];
  if (e.kind === 1) {
    keys.push('fortune');
    if (e.fortune === 1) {
      keys.push('loss');
      const details: Partial<Record<number, EventKey>> = {
        1: 'amount',
        2: 'months',
        4: 'betrayal',
        5: 'accident',
        6: 'bereavement',
        7: 'accusation',
        8: 'pursuit',
        9: 'corp',
        10: 'injury',
      };
      const detail = details[e.loss ?? 0];
      if (detail) keys.push(detail);
      if (e.loss === 5 && [2, 3].includes(e.accident ?? 0)) keys.push('months');
      keys.push('response');
    }
    if (e.fortune === 2) {
      keys.push('win');
      if (e.win === 1) keys.push('connection');
      if ([2, 3].includes(e.win ?? 0)) keys.push('amount');
    }
  }
  if (e.kind === 2) {
    keys.push('relation', 'sex');
    if (e.relation === 1) keys.push('friend');
    if (e.relation === 2) {
      keys.push('enemy', 'cause');
      if (e.cause === 5) keys.push('scar');
      keys.push('anger', 'encounter', 'reach');
    }
  }
  if (e.kind === 3) {
    keys.push('romance');
    if (e.romance === 2) keys.push('ending', 'feelings');
    if (e.romance === 3) keys.push('obstacle');
  }
  return keys;
}
const isWin = (e: LifeEvent, ...options: number[]) =>
  e.kind === 1 && e.fortune === 2 && options.includes(e.win ?? 0);
const isLoss = (e: LifeEvent, ...options: number[]) =>
  e.kind === 1 && e.fortune === 1 && options.includes(e.loss ?? 0);
const teacher = (e: LifeEvent) => isWin(e, 4, 5, 10);
function trainingOptions(win: number | undefined): string[] {
  if (win === 4) return ['martial'];
  if (win === 5) return Object.keys(skills).filter((key) => skills[key].stat === 'INT');
  return ['archery', 'sword', 'handgun', 'heavy', 'melee', 'rifle', 'smg'];
}
function trainingId(e: LifeEvent): string {
  if (!teacher(e) || !trainingOptions(e.win).includes(e.training ?? '')) return '';
  if (['martial', 'expert', 'language'].includes(e.training ?? '')) {
    const subject = text(e.subject);
    return subject ? e.training + ':' + subject : '';
  }
  return e.training ?? '';
}
function currentEvents(c: StoryState) {
  const age = c.age;
  if (!allowedAge(age)) return [];
  return Object.entries(story(c).events)
    .filter(([yr, e]) => {
      const n = Number(yr);
      return (
        String(n) === yr && Number.isInteger(n) && n >= 17 && n <= age && e && typeof e === 'object'
      );
    })
    .sort((a, b) => Number(a[0]) - Number(b[0]));
}
function validEvent(e: LifeEvent) {
  return (
    eventKeys(e).every((key) => isChoice(key, e[key])) && (!teacher(e) || Boolean(trainingId(e)))
  );
}
function fillFields<K extends TableKey, T extends Partial<Record<K, number>>>(
  data: T,
  keysFn: (s: T) => readonly K[],
): T {
  const filled = { ...data };
  const outcomes: Partial<Record<K, number>> = filled;
  // Later choices can reveal new rows. Take one unresolved roll at a time.
  for (;;) {
    const key = keysFn(filled).find((k) => !isChoice(k, outcomes[k]));
    if (!key) return filled;
    outcomes[key] = rolls(key);
  }
}
function completeEvent(event: LifeEvent) {
  const e = fillFields(list(event), eventKeys);
  if (teacher(e) && !trainingId(e)) {
    e.training = e.win === 4 ? 'martial' : e.win === 5 ? 'education' : 'handgun';
    if (e.win === 4 && !text(e.subject)) e.subject = 'Aikido';
  }
  return e;
}
function completeProfile(s: LifeStory, group: ProfileSection) {
  const keysFn =
    group === 'style' ? () => styleKeys : group === 'family' ? familyKeys : () => driveKeys;
  const profile = fillFields(s.profile, keysFn);
  const siblings = { ...s.siblings };
  if (
    group === 'style' &&
    !languages(profile.origin, profile.language).includes(profile.language ?? '')
  ) {
    const choices = languages(profile.origin);
    profile.language = choices[roll(choices.length) - 1];
  }
  if (group === 'family')
    for (let i = 1; i <= siblingsCount(profile); i++) {
      siblings[i] = fillFields(list(siblings[i]), () => siblingsKeys);
    }
  return { ...s, profile, siblings };
}

export function storyEffects(c: Character): LifeEffects {
  const effects: LifeEffects = { cash: 0, stats: {}, skills: {} };
  const p = story(c).profile;
  if (p.language && languages(p.origin, p.language).includes(p.language))
    effects.skills['language:' + p.language] = 8;
  const purchased = skillTotals({ ...c, lifeEffects: { cash: 0, stats: {}, skills: {} } });
  function modify(stat: StatId, n: number) {
    effects.stats[stat] = (effects.stats[stat] || 0) + n;
  }
  for (const [, e] of currentEvents(c)) {
    if (isChoice('amount', e.amount)) {
      if (isWin(e, 2, 3)) effects.cash += e.amount * 100;
      if (isLoss(e, 1) && e.debt !== true) effects.cash -= e.amount * 100;
    }
    if (isLoss(e, 3)) modify('REF', -1);
    if (isLoss(e, 5) && e.accident === 1) modify('ATTR', -5);
    if (isLoss(e, 10)) {
      if ([1, 3].includes(e.injury ?? 0)) modify('REF', -1);
      if ([2, 3].includes(e.injury ?? 0)) modify('COOL', -1);
    }
    const skill = trainingId(e);
    if (skill) {
      const current = (effects.skills[skill] || 0) + (purchased[skill] || 0);
      effects.skills[skill] = (effects.skills[skill] || 0) + (current > 0 ? 1 : 2);
    }
  }
  return effects;
}
function trouble(s: LifeStory, section: LifeSection) {
  const p = s.profile;
  if (section === 'style')
    return (
      !styleKeys.every((k) => isChoice(k, p[k])) ||
      !languages(p.origin, p.language).includes(p.language ?? '')
    );
  if (section === 'drive') return !driveKeys.every((k) => isChoice(k, p[k]));
  if (section === 'family') {
    if (!familyKeys(p).every((k) => isChoice(k, p[k]))) return true;
    for (let i = 1; i <= siblingsCount(p); i++)
      if (!siblingsKeys.every((k) => isChoice(k, s.siblings[i]?.[k]))) return true;
  }
  return false;
}
function lifeProgress(c: StoryState, lang: Lang) {
  const it = lang === 'it',
    s = story(c),
    missing: Partial<Record<LifeSection, string>> = {};
  for (const [key, en, itTitle] of sections.slice(0, 3)) {
    if (trouble(s, key))
      missing[key] = it
        ? 'Completa la sezione «' + itTitle + '».'
        : 'Finish the ' + en.toLowerCase() + ' section.';
  }
  let firstMissingYear = 17;
  if (!allowedAge(c.age)) {
    missing.years = it
      ? 'Indica l’età nella tappa Identità.'
      : 'Set the character’s age in Identity.';
  } else {
    const complete = currentEvents(c).filter(([, e]) => validEvent(e));
    const remaining = c.age - 16 - complete.length;
    if (remaining > 0) {
      // Only scan stored years. An arbitrarily large age should cost no extra time.
      for (const [year] of complete) {
        if (Number(year) !== firstMissingYear) break;
        firstMissingYear++;
      }
      missing.years = it
        ? 'Completa l’evento dei ' + firstMissingYear + ' anni. Anni mancanti: ' + remaining + '.'
        : 'Complete the event at age ' + firstMissingYear + '. Years remaining: ' + remaining + '.';
    }
  }
  return { missing, firstMissingYear };
}

export function normalizeLifeNav(c: StoryState, nav: Partial<LifeNav> = {}): LifeNav {
  const section = sections.find(([key]) => key === nav.section)?.[0] ?? 'style';
  const last = allowedAge(c.age) ? c.age : 17;
  const year = typeof nav.year === 'number' && Number.isSafeInteger(nav.year) ? nav.year : 17;
  return { section, year: Math.max(17, Math.min(last, year)) };
}

export function advanceLife(
  c: StoryState,
  lang: Lang,
  lifeNav: LifeNav,
): { done: boolean; issues: string[]; nav: LifeNav } {
  const { missing, firstMissingYear } = lifeProgress(c, lang);
  const nav = normalizeLifeNav(c, lifeNav);
  const incomplete = sections.flatMap(([section]) => {
    const issue = missing[section];
    return issue ? [{ section, issue }] : [];
  });
  if (!incomplete.length) return { done: true, issues: [], nav };

  if (nav.section === 'years') {
    const { section, issue } = incomplete[0];
    return {
      done: false,
      issues: [issue],
      nav: { section, year: section === 'years' ? firstMissingYear : nav.year },
    };
  }
  const currentIssue = missing[nav.section];
  if (currentIssue) return { done: false, issues: [currentIssue], nav };

  const order = sections.map(([key]) => key);
  const section =
    order.slice(order.indexOf(nav.section) + 1).find((key) => missing[key]) ||
    incomplete[0].section;
  return {
    done: false,
    issues: [],
    nav: { section, year: section === 'years' ? firstMissingYear : nav.year },
  };
}

export function storyIssues(step: StepId, c: StoryState, lang: Lang): string[] {
  const it = lang === 'it',
    issues = [];
  if (step === 'identity') {
    if (!text(c.handle)) issues.push(it ? 'Scegli un nome di strada.' : 'Choose a street name.');
    if (!allowedAge(c.age))
      issues.push(
        it
          ? 'Indica un’età intera a partire dai 16 anni.'
          : 'Enter a whole-number age of 16 or older.',
      );
  }
  if (step === 'life') return Object.values(lifeProgress(c, lang).missing);
  return issues;
}

function eventSummary(e: LifeEvent, c: Character, lang: Lang) {
  let bits = eventKeys(e)
    .map((key) => result(key, e[key], lang))
    .filter(Boolean);
  if (e.kind === 1) {
    bits = eventKeys(e)
      .filter((key) => !['kind', 'fortune', 'amount', 'months'].includes(key))
      .map((key) => result(key, e[key], lang))
      .filter(Boolean);
    if (eventKeys(e).includes('amount') && isChoice('amount', e.amount)) {
      bits.push(
        e.amount * 100 +
          ' eb' +
          (isLoss(e, 1) && e.debt ? (lang === 'it' ? ' di debito' : ' debt') : ''),
      );
    }
    if (eventKeys(e).includes('months') && isChoice('months', e.months))
      bits.push(e.months + (lang === 'it' ? ' mesi' : ' months'));
    if (trainingId(e)) bits.push(skillLabel(trainingId(e), c, lang));
  }
  if (e.kind === 2 || e.kind === 3) bits = bits.slice(1);
  if ((e.kind === 2 || e.kind === 3) && text(e.name)) bits.push(text(e.name));
  if (text(e.note)) bits.push(text(e.note));
  return bits.filter(Boolean).join(' · ');
}
export function storySummary(c: Character, lang: Lang) {
  const it = lang === 'it',
    s = story(c),
    p = s.profile;
  const pair = (en: string, itLabel: string, value: string): Label => [it ? itLabel : en, value];
  const joined = (keys: readonly ProfileKey[]) =>
    keys
      .map((k) => result(k, p[k], lang))
      .filter(Boolean)
      .join(' · ');
  const rows = [
    pair('Street name', 'Nome di strada', text(c.handle)),
    pair('Legal name', 'Nome anagrafico', text(c.realName)),
    pair('Age', 'Età', allowedAge(c.age) ? String(c.age) : ''),
    pair('Pronouns', 'Pronomi', text(c.pronouns)),
    pair('Appearance', 'Aspetto', text(c.appearance)),
    pair('Attitude', 'Atteggiamento', text(c.demeanor)),
    pair('Style', 'Stile', joined(['clothing', 'hair', 'detail'])),
    pair('Roots', 'Radici', result('origin', p.origin, lang)),
    pair(
      'Languages',
      'Lingue',
      languages(p.origin, p.language).includes(p.language ?? '')
        ? languageName(p.language ?? '', lang) + ' (+8) · Streetslang'
        : '',
    ),
    pair('Family', 'Famiglia', joined(familyKeys(p))),
    pair('Motivations', 'Motivazioni', joined(driveKeys)),
  ];
  for (let i = 1; i <= siblingsCount(p); i++) {
    const relative = s.siblings[i] || {};
    rows.push([
      it ? 'Familiare ' + i : 'Sibling ' + i,
      [text(relative.name), ...siblingsKeys.map((k) => result(k, relative[k], lang))]
        .filter(Boolean)
        .join(' · '),
    ]);
  }
  for (const [year, e] of currentEvents(c))
    rows.push([it ? 'A ' + year + ' anni' : 'Age ' + year, eventSummary(e, c, lang)]);
  rows.push(pair('Backstory notes', 'Note sul passato', text(s.notes)));
  return rows.filter(([, v]) => v);
}

export function portraitPrompt(c: Character, lang: Lang) {
  const it = lang === 'it',
    s = story(c),
    p = s.profile;
  const role = roles.find((r) => r.id === c.role),
    roleName = local(role?.name, lang);
  const lines = [
    it
      ? 'Crea un ritratto verticale originale per il mio personaggio di Cyberpunk 2020, il gioco di ruolo da tavolo.'
      : 'Create an original vertical portrait of my Cyberpunk 2020 tabletop roleplaying character.',
  ];
  function add(en: string, itLabel: string, parts: readonly string[]) {
    const v = parts.filter(Boolean).join(' · ');
    if (v) lines.push((it ? itLabel : en) + ' — ' + v + '.');
  }
  add('Identity', 'Identità', [
    text(c.handle),
    roleName,
    allowedAge(c.age) ? c.age + (it ? ' anni' : ' years old') : '',
    text(c.pronouns),
  ]);
  add('Physical appearance', 'Aspetto fisico', [
    text(c.appearance),
    ...(['clothing', 'hair', 'detail'] as const).map((k) => result(k, p[k], lang)),
  ]);
  add('Expression and body language', 'Espressione e postura', [
    text(c.demeanor),
    result('trait', p.trait, lang),
    result('value', p.value, lang),
  ]);
  const ranked = Object.entries(skillTotals(c))
    .filter(([k, n]) => n > 0 && !k.startsWith('language:'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  add(
    'Skills to suggest through posture or setting',
    'Abilità da suggerire con posa o ambientazione',
    ranked.map(([id]) => skillLabel(id, c, lang)),
  );
  const items = Array.isArray(c.inventory) ? c.inventory : [];
  add(
    'Personal equipment and implants (show only externally visible details)',
    'Dotazione e impianti (mostra solo ciò che è visibile)',
    [
      ...new Set(
        items
          .filter((i) => i && i.category !== 'living')
          .map((i) => (Array.isArray(i.label) ? local(i.label, lang) : text(i.label))),
      ),
    ],
  );
  const events = currentEvents(c).filter(([, e]) => e.kind && e.kind !== 4);
  const recent = events.at(-1);
  add('Background', 'Passato', [
    result('childhood', p.childhood, lang),
    result('possession', p.possession, lang),
    recent ? eventSummary(recent[1], c, lang) : '',
    text(s.notes),
  ]);
  if (c.portrait)
    lines.push(
      it
        ? 'Usa la foto che allego come riferimento per la fisionomia: conserva proporzioni del viso, lineamenti ed espressione riconoscibili, e integra i dettagli del personaggio descritti qui.'
        : 'Use the photo I am attaching as a facial reference. Preserve recognizable proportions, features and expression, and incorporate the character details given here.',
    );
  lines.push(
    it
      ? 'Componi un’inquadratura a mezzo busto con volto leggibile e una luce netta. Traduci un dettaglio del passato in un piccolo segno sugli abiti o sullo sfondo. Usa inchiostro nero, tratteggio e retino da stampa su carta avorio, con un solo accento rosso. Tieni il ritratto privo di scritte, loghi e cornici.'
      : 'Frame a waist-up portrait with a legible face and a strong single light source. Turn one detail from the backstory into a small mark on clothing or the background. Use black ink, crosshatching and print halftones on warm paper with a single red accent. Leave lettering, logos and frames out of the picture.',
  );
  return lines.join('\n\n');
}

export function eventBenefit(e: LifeEvent, t: Translate) {
  if (isWin(e, 6))
    return t(
      'A corporate executive owes you one favor.',
      'Un dirigente corporativo ti deve un favore.',
    );
  if (isWin(e, 7, 9))
    return t(
      'Once a month, call in a favor equivalent to Family +2.',
      'Una volta al mese puoi chiedere un favore equivalente a Famiglia +2.',
    );
  if (isWin(e, 8))
    return t(
      'Your contact provides inside information at Streetwise +2 on police matters.',
      'Il contatto ti dà informazioni interne equivalenti a Conoscenza della strada +2 sulle questioni di polizia.',
    );
  if (isLoss(e, 3)) return 'REF −1';
  if (isLoss(e, 5) && e.accident === 1) return 'ATTR −5';
  if (isLoss(e, 10)) return ['', 'REF −1', 'COOL −1', 'REF −1 · COOL −1'][e.injury ?? 0] || '';
  if (isLoss(e, 5) && e.accident === 4)
    return t(
      'Nightly chance of a nightmare: 8 in 10.',
      'Ogni notte la probabilità di avere un incubo è 8 su 10.',
    );
  return '';
}

// Presentation reads the same branch and dice logic as validation and summaries.
export {
  sections,
  styleKeys,
  driveKeys,
  siblingsKeys,
  label,
  local,
  roll,
  allowedAge,
  list,
  result,
  isChoice,
  languages,
  story,
  familyKeys,
  siblingsCount,
  eventKeys,
  isLoss,
  teacher,
  trainingOptions,
  currentEvents,
  validEvent,
  completeEvent,
  completeProfile,
  trouble,
  eventSummary,
};

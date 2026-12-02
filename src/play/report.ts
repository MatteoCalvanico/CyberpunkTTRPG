import type { Character, Lang, Translate } from '../model/types.ts';
import { locations, market } from '../market.ts';
import { amt, itemTitle, langIndex, skillLabel, statIds } from '../rules.ts';
import { skills } from '../rules-data.ts';
import { advancementFor, availableFor, getPlaySkills, skillKey } from './advancement.ts';
import { itemArmor, sessionValues, type PlayItem } from './session.ts';

export function reportSkills(c: Character, lang: Lang, stats = sessionValues(c).stats) {
  const ranks = getPlaySkills(c);
  const { tracks } = advancementFor(c);
  const ids = new Set(Object.keys(ranks));
  for (const key of Object.keys(tracks)) {
    if (key === skillKey(c, 'special')) ids.add('special');
    else if (!key.startsWith('special:')) ids.add(key);
  }
  return Array.from(ids, (id) => {
    const stat = statIds.find((stat) => stat === skills[id.split(':')[0]]?.stat);
    const rank = ranks[id] ?? 0;
    const track = tracks[skillKey(c, id)];
    return {
      id,
      rank,
      stat,
      label: skillLabel(id, c, lang),
      base: stat ? stats[stat] + rank : null,
      credit: availableFor(track, 0),
    };
  })
    .filter((row) => row.rank > 0 || row.credit > 0)
    .sort((a, b) => a.label.localeCompare(b.label, lang));
}

export function itemStatus(
  item: PlayItem,
  inventory: ReadonlyMap<string, PlayItem>,
  lang: Lang,
  t: Translate,
) {
  const parts = [amt(item.price, lang) + ' eb'];
  if (item.category === 'cyber')
    parts.push(t('Installed', 'Installato'), 'HL ' + amt(item.hl, lang));
  else if (item.worn) parts.push(t('Equipped', 'Equipaggiato'));
  else if (item.category === 'armor') parts.push(t('Carried', 'Trasportata'));
  const armor = itemArmor(item);
  if (armor.areas.length)
    parts.push(
      'SP ' +
        armor.areas
          .map((area) => t(...locations[area]) + ' ' + (item.protection?.[area] ?? armor.max))
          .join(', '),
    );
  if (item.ammo !== undefined) parts.push(t('Rounds loaded', 'Colpi caricati') + ' ' + item.ammo);
  if (item.reserve !== undefined)
    parts.push(t('Reserve rounds', 'Colpi di riserva') + ' ' + item.reserve);
  if (market[item.key]?.mu) {
    const deck = item.deck ? inventory.get(item.deck) : undefined;
    parts.push(deck ? itemTitle(deck, langIndex(lang)) : t('Offline storage', 'Archivio offline'));
  }
  if (item.condition) parts.push(item.condition);
  if (item.note) parts.push(item.note);
  return parts.join(' · ');
}

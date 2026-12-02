import type { StoryProfile } from '../../model/story-types.ts';
import type { Label } from '../../model/types.ts';
export interface OriginZone {
  id: string;
  name: Label;
  short: string;
  lon: number;
  lat: number;
  origins: readonly number[];
}
import { languages, langGroups } from '../../story-data.ts';

// Markers locate broad cultural groupings in the 2.01 rulebook (p. 34).
// They are shared waypoints without borders; several roots share a marker.
export const zones: readonly OriginZone[] = [
  {
    id: 'north-america',
    name: ['North America', 'Nord America'],
    short: 'NAM',
    lon: -102,
    lat: 42,
    origins: [1, 7, 8],
  },
  {
    id: 'latin-america',
    name: ['Central & South America', 'Centro e Sud America'],
    short: 'SAM',
    lon: -63,
    lat: -11,
    origins: [9],
  },
  { id: 'africa', name: ['Africa', 'Africa'], short: 'AFR', lon: 21, lat: 1, origins: [2] },
  { id: 'europe', name: ['Europe', 'Europa'], short: 'EUR', lon: 7, lat: 51, origins: [10, 4] },
  {
    id: 'eurasia',
    name: ['Eastern Europe & northern Asia', 'Europa orientale e Asia settentrionale'],
    short: 'EUA',
    lon: 65,
    lat: 57,
    origins: [4],
  },
  {
    id: 'japan-korea',
    name: ['Japan & Korea', 'Giappone e Corea'],
    short: 'J/K',
    lon: 135,
    lat: 38,
    origins: [3],
  },
  {
    id: 'asia',
    name: ['China & Southeast Asia', 'Cina e Sud-est asiatico'],
    short: 'SEA',
    lon: 105,
    lat: 15,
    origins: [6, 5],
  },
  {
    id: 'pacific',
    name: ['Pacific Islands', 'Isole del Pacifico'],
    short: 'PAC',
    lon: 160,
    lat: -10,
    origins: [5],
  },
];

export function withOrigin(profile: StoryProfile, origin: number): StoryProfile {
  const valid = Number.isInteger(origin) && origin >= 1 && origin <= langGroups.length;
  const options = valid ? languages(origin, profile.origin === origin ? profile.language : '') : [];
  const language = options.includes(profile.language ?? '')
    ? profile.language
    : options.length === 1
      ? options[0]
      : '';
  return { ...profile, origin: valid ? origin : 0, language };
}

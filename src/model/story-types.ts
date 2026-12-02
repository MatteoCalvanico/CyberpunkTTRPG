import type { tables } from '../story-data.ts';
import type { StatId } from './rule-types.ts';
import type { BuilderProps, Label } from './types.ts';

export interface StoryTable {
  title: Label;
  rows: Label[];
  faces: number[];
}
export type TableKey = keyof typeof tables;
export type ProfileKey =
  | 'origin'
  | 'clothing'
  | 'hair'
  | 'detail'
  | 'family'
  | 'parents'
  | 'parentFate'
  | 'status'
  | 'tragedy'
  | 'childhood'
  | 'siblingCount'
  | 'trait'
  | 'value'
  | 'person'
  | 'outlook'
  | 'possession';
export type SiblingKey = 'sex' | 'order' | 'regard';
export type EventKey = Exclude<TableKey, ProfileKey | 'order' | 'regard'>;
export type ProfileSection = 'style' | 'family' | 'drive';
export type LifeSection = ProfileSection | 'years';
export interface LifeNav {
  section: LifeSection;
  year: number;
}
export interface StoryProfile extends Partial<Record<ProfileKey, number>> {
  language?: string;
}
export interface StorySibling extends Partial<Record<SiblingKey, number>> {
  name?: string;
}
export interface LifeEvent extends Partial<Record<EventKey, number>> {
  name?: string;
  training?: string;
  subject?: string;
  note?: string;
  debt?: boolean;
}
export interface LifeStory {
  profile: StoryProfile;
  siblings: Record<string, StorySibling>;
  events: Record<string, LifeEvent>;
  notes: string;
}
export interface LifeEffects {
  cash: number;
  stats: Partial<Record<StatId, number>>;
  skills: Record<string, number>;
}
export interface StoryState {
  handle: string;
  realName: string;
  pronouns: string;
  age: number | null;
  appearance: string;
  demeanor: string;
  story: LifeStory;
  portrait: Blob | null;
  lifeEffects: LifeEffects;
}
export interface StoryScreenProps extends BuilderProps {
  portraitUrl: string;
  roleArt: string;
  lifeNav: LifeNav;
  setLifeNav: (nav: LifeNav) => void;
}

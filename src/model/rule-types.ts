import type { Label } from './types.ts';
export type StatId = 'INT' | 'REF' | 'TECH' | 'COOL' | 'ATTR' | 'LUCK' | 'MA' | 'BODY' | 'EMP';
export type Category = 'gear' | 'armor' | 'weapon' | 'cyber' | 'net' | 'living';
export type StatMethod = 'fast' | 'random' | 'cinematic';
export type Ranks = Record<string, number | null>;
export interface InventoryItem {
  uid: string;
  key: string;
  category: Category;
  label: Label;
  price: number;
  hl: number;
  iconKey?: string;
  note?: string;
  deck?: string | null;
  worn?: boolean;
}
export interface CatalogItem {
  key: string;
  category: Category;
  label: Label;
  price: number;
  humanity?: string;
  surgery?: string;
  requires?: string;
  sp?: number;
  ev?: number;
  areas?: string[];
  hard?: boolean;
  damage?: string;
  shots?: number | null;
  rate?: number;
  capacity?: number;
  mu?: number;
}
export interface RulesState {
  statMethod: StatMethod;
  statPool: number | null;
  statDice: number[];
  stats: Partial<Record<StatId, number | null>>;
  career: Record<string, Ranks>;
  pickup: Ranks;
  soloStyle: 'brawl' | 'martial';
  martialStyle: string;
  techChoices: string[];
  payday: number | null;
  jobRoll: number | null;
  sponsor: string;
  sponsorTerms: string;
  inventory: InventoryItem[];
}
export interface Role {
  id: string;
  name: Label;
  special: Label;
  desc: Label;
  career: string[];
  pay: number[];
}
export interface Skill {
  stat: string;
  label: Label;
}

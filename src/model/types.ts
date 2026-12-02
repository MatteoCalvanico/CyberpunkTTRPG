import type { AdvancementState } from '../play/advancement.ts';
import type { SessionState } from '../play/session.ts';
import type { RulesState } from './rule-types.ts';
import type { StoryState } from './story-types.ts';

export type Lang = 'en' | 'it';
export type Translate = (english: string, italian: string) => string;
export type Label = readonly [string, string];
export type StepId =
  'role' | 'identity' | 'stats' | 'life' | 'skills' | 'gear' | 'portrait' | 'review';
export interface Character extends RulesState, StoryState {
  id: string;
  role: string;
  step: StepId;
  furthest: number;
  finished: boolean;
  retiredAt?: string | null;
  session?: SessionState;
  advancement?: AdvancementState;
  createdAt: string;
  updatedAt: string;
}
export interface BuilderProps {
  c: Character;
  lang: Lang;
  t: Translate;
  step: StepId;
  update: (changes: Partial<Character>) => Promise<boolean>;
  notice: (message: string) => void;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
  );
}

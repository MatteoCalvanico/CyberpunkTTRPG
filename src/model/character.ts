import type { Character, Lang, Label, StepId, Translate } from './types.ts';
import { initialRules, roles, ruleIssues } from '../rules.ts';
import { initialStory, storyEffects, storyIssues } from '../story.ts';

export const steps: readonly { id: StepId; name: Label }[] = [
  { id: 'role', name: ['Role wall', 'Parete dei ruoli'] },
  { id: 'identity', name: ['Identification', 'Identificazione'] },
  { id: 'stats', name: ['Statistics', 'Caratteristiche'] },
  { id: 'life', name: ['Lifepath', 'Percorso di vita'] },
  { id: 'skills', name: ['Skills ledger', 'Registro abilità'] },
  { id: 'gear', name: ['Street market', 'Mercato di strada'] },
  { id: 'portrait', name: ['Photo lab', 'Laboratorio foto'] },
  { id: 'review', name: ['Final report', 'Rapporto finale'] },
];
export const stepIndex = (key: string) => steps.findIndex((s) => s.id === key);
export const roleFor = (id: string) => roles.find((r) => r.id === id);
export function createDossier(): Character {
  const now = new Date().toISOString();
  return {
    ...initialRules(),
    ...initialStory(),
    id: crypto.randomUUID(),
    role: '',
    handle: '',
    step: 'role',
    furthest: 0,
    finished: false,
    createdAt: now,
    updatedAt: now,
  };
}
export function stepIssues(key: StepId, c: Character, lang: Lang): string[] {
  if (key === 'role')
    return roleFor(c.role)
      ? []
      : [
          lang === 'it'
            ? 'Apri un manifesto e scegli il tuo ruolo.'
            : 'Open a poster and select your role.',
        ];
  if (['stats', 'skills', 'gear'].includes(key)) return ruleIssues(key, c, lang);
  if (['identity', 'life', 'portrait'].includes(key)) return storyIssues(key, c, lang);
  return [];
}
export function firstIssue(c: Character, lang: Lang) {
  for (const { id } of steps) {
    const issues = stepIssues(id, c, lang);
    if (issues.length) return { step: id, issues };
  }
  return null;
}
export function nextTimestamp(previous: string, now = Date.now()) {
  const old = Date.parse(previous);
  return new Date(Number.isFinite(old) ? Math.max(now, old + 1) : now).toISOString();
}
export function revise(c: Character, fields: Partial<Character>, lang: Lang): Character {
  const next = { ...c, ...fields, updatedAt: nextTimestamp(c.updatedAt) };
  next.lifeEffects = storyEffects(next);
  if (next.finished && !('finished' in fields)) next.finished = !firstIssue(next, lang);
  return next;
}
export function archiveError(code: unknown, t: Translate) {
  switch (code) {
    case 'invalid_archive':
      return t(
        'Choose a readable character dossier ZIP.',
        'Scegli un dossier personaggio in formato ZIP leggibile.',
      );
    case 'invalid_character':
      return t(
        'The character CSV contains invalid data.',
        'Il CSV contiene dati del personaggio non validi.',
      );
    case 'invalid_portrait':
      return t('The portrait is missing or damaged.', 'Il ritratto manca o è danneggiato.');
    case 'unsupported_version':
      return t('Unknown dossier format version.', 'Versione del formato dossier sconosciuta.');
    case 'archive_too_large':
      return t(
        'The limit is 1 MiB for the CSV and 8 MiB for the portrait.',
        'Il limite è di 1 MiB per il CSV e 8 MiB per il ritratto.',
      );
    case 'storage_unavailable':
      return t(
        'Local storage is unavailable. Export a ZIP to keep your work.',
        'Archivio locale non disponibile. Esporta uno ZIP per conservare i dati.',
      );
    case 'storage_conflict':
      return t(
        'Another tab changed or deleted this dossier. Export your local copy or reload the saved dossier.',
        'Un’altra scheda ha modificato o eliminato questo dossier. Esporta la copia locale o ricarica il dossier salvato.',
      );
    default:
      return t('The operation failed.', 'Operazione non riuscita.');
  }
}

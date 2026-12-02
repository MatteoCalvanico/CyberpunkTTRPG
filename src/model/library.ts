import type { Character } from './types.ts';

export type Collection = 'roster' | 'drafts' | 'archive';
export type PlayTab = 'sheet' | 'advance' | 'dossier';
export type Page =
  { view: 'builder' | Collection } | { view: 'play' | 'record'; id: string; tab: PlayTab };

export function collectionOf(record: Pick<Character, 'finished' | 'retiredAt'>): Collection {
  if (!record.finished) return 'drafts';
  return record.retiredAt ? 'archive' : 'roster';
}

export function readPage(hash: string): Page {
  const [view, encodedId, tab] = hash.slice(1).split('/');
  if ((view === 'play' || view === 'record') && encodedId) {
    try {
      const id = decodeURIComponent(encodedId);
      return { view, id, tab: tab === 'advance' || tab === 'dossier' ? tab : 'sheet' };
    } catch {
      return { view: 'roster' };
    }
  }
  if (view === 'play' || view === 'record') return { view: 'roster' };
  return { view: view === 'roster' || view === 'drafts' || view === 'archive' ? view : 'builder' };
}

export function hashFor(page: Page) {
  if (page.view === 'play' || page.view === 'record') {
    const suffix = page.tab !== 'sheet' ? '/' + page.tab : '';
    return '#' + page.view + '/' + encodeURIComponent(page.id) + suffix;
  }
  return '#' + page.view;
}

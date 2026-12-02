import { createContext, useEffect, useMemo, useState } from 'react';
import { itemIcon, roleIcon } from './itemIcons.ts';

interface BookEntry {
  page: number;
  file: string;
}
type References = Record<string, BookEntry[]>;
type Fields = Record<string, unknown>;
const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const fields = (value: unknown): Fields => (isRecord(value) ? value : {});
export const BookReferences = createContext<References>({});
export const localFile = (value: unknown) =>
  typeof value === 'string' && /^[a-z0-9-]+\.webp$/.test(value) ? './local-art/' + value : '';

function previewSources(file: unknown, widths: unknown, maxWidth = 4096) {
  const url = localFile(file);
  if (!url || !Array.isArray(widths)) return undefined;
  return (
    widths
      .filter(
        (w: unknown): w is number =>
          typeof w === 'number' && Number.isInteger(w) && w > 0 && w <= maxWidth,
      )
      .map((w) => `${url.slice(0, -5)}-${w}w.webp ${w}w`)
      .join(', ') || undefined
  );
}

function bookEntries(value: unknown): References {
  const entries = Object.entries(fields(value)).map(([key, rows]): [string, BookEntry[]] => [
    key,
    Array.isArray(rows)
      ? rows.filter(
          (entry: unknown): entry is BookEntry =>
            isRecord(entry) && typeof entry.page === 'number' && Boolean(localFile(entry.file)),
        )
      : [],
  ]);
  return Object.fromEntries(entries);
}

let manifest: Promise<Fields> | undefined;
function readManifest() {
  // Share the preloaded response across mounts, including React Strict Mode.
  return (manifest ??= fetch('./local-art/manifest.json')
    .then(async (res) => {
      if (!res.ok || !res.headers.get('Content-Type')?.includes('json')) return {};
      return fields(await res.json());
    })
    .catch(() => ({})));
}

const publicHero = './art/street-archive.webp';
export default function useArtwork() {
  const [pack, setPack] = useState<Fields | null>(null);
  useEffect(() => {
    let active = true;
    readManifest().then((data) => {
      if (active) setPack(data);
    });
    return () => {
      active = false;
    };
  }, []);
  return useMemo(() => {
    const book = pack || {};
    const widths = fields(book.previewWidths),
      roles = fields(book.roles),
      pages = fields(book.pages),
      items = fields(book.items);
    const hero = localFile(book.hero);
    return {
      ready: pack !== null,
      references: bookEntries(book.references),
      logo: localFile(book.logo),
      logoSrcSet: previewSources(book.logo, widths.logo),
      cover: localFile(book.cover),
      coverSrcSet: previewSources(book.cover, widths.cover),
      hero: hero || publicHero,
      heroSrcSet: hero
        ? previewSources(book.hero, widths.hero)
        : `./art/street-archive-384w.webp 384w, ./art/street-archive-768w.webp 768w, ${publicHero} 1536w`,
      mobileHeroSrcSet: hero
        ? previewSources(book.hero, widths.hero, 448)
        : './art/street-archive-384w.webp 384w',
      role: (id: string) => localFile(roles[id]) || roleIcon(id),
      posterSrcSet: (id: string, maxWidth?: number) =>
        previewSources(roles[id], widths.roles, maxWidth),
      hasPlate: (id: string) => Boolean(localFile(roles[id])),
      page: (id: string) => (typeof pages[id] === 'number' ? pages[id] : undefined),
      item: (key: string) => localFile(items[key]) || itemIcon(key),
    };
  }, [pack]);
}
export type Artwork = ReturnType<typeof useArtwork>;

import { createContext, useEffect, useState } from 'react';
import { itemIcon, roleIcon } from './itemIcons.js';

export const BookReferences = createContext({});
export const localFile = (value) =>
  typeof value === 'string' && /^[a-z0-9-]+\.webp$/.test(value) ? './local-art/' + value : '';
export default function useArtwork() {
  const [book, setBook] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    fetch('./local-art/manifest.json', { signal: controller.signal, cache: 'no-cache' })
      .then((res) =>
        res.ok && res.headers.get('Content-Type')?.includes('json') ? res.json() : null,
      )
      .then((data) => {
        if (data && !controller.signal.aborted) setBook(data);
      })
      .catch(() => {
        /* Public installations use the bundled artists’ symbols. */
      });
    return () => controller.abort();
  }, []);
  return {
    references: book.references || {},
    logo: localFile(book.logo),
    cover: localFile(book.cover),
    hero: localFile(book.hero),
    role: (id) => localFile(book.roles?.[id]) || roleIcon(id),
    hasPlate: (id) => Boolean(localFile(book.roles?.[id])),
    page: (id) => book.pages?.[id],
    item: (key) => localFile(book.items?.[key]) || itemIcon(key),
  };
}

import creditsData from '../public/art/credits.json' with { type: 'json' };
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { itemIcon, roleIcon } from '../src/art/itemIcons.ts';
import { market } from '../src/market.ts';
import { roles } from '../src/rules-data.ts';

const publicDir = new URL('../public/', import.meta.url);

test('every equipment catalog entry and every role uses a local illustration', () => {
  const unknown = itemIcon('unknown');
  assert.equal(unknown, itemIcon('custom'));
  for (const id of Object.keys(market)) {
    assert.match(itemIcon(id), /^\.\/art\/icons\/[\w-]+\.svg$/);
    assert.notEqual(itemIcon(id), unknown, 'Missing artwork: ' + id);
  }
  assert.equal(new Set(roles.map((role) => roleIcon(role.id))).size, roles.length);
  for (const role of roles) assert.match(roleIcon(role.id), /^\.\/art\/icons\/[\w-]+\.svg$/);
  for (const id of ['__proto__', 'constructor', 'toString', null])
    assert.equal(itemIcon(id), unknown);
});

test('each shipped SVG is used, carries a single standalone drawing, and has an individual CC credit', async () => {
  const manifest: {
    sourceRevision: string;
    icons: Record<
      string,
      { title: string; artist: string; source: string; original: string; license: string }
    >;
  } = creditsData;
  const urls = [
    ...Object.keys(market).map(itemIcon),
    itemIcon('custom'),
    ...roles.map((role) => roleIcon(role.id)),
  ];
  const files = [...new Set(urls.map((url) => url.slice(url.lastIndexOf('/') + 1)))].sort();
  assert.deepEqual((await readdir(new URL('art/icons/', publicDir))).sort(), files);
  assert.deepEqual(Object.keys(manifest.icons).sort(), files);
  const credits = await readFile(new URL('art/CREDITS.txt', publicDir), 'utf8');

  for (const file of files) {
    const svg = await readFile(new URL('art/icons/' + file, publicDir), 'utf8');
    assert.match(svg, /<svg [^>]+viewBox="0 0 512 512">/);
    assert.match(svg, /<path fill="#f3eddf" d="[Mma-zA-Z0-9., +\-]+"/);
    assert.doesNotMatch(svg, /<script|<image|<use|href=|onload=/i);
    const info = manifest.icons[file];
    assert.ok(info.title && info.artist);
    assert.ok(credits.includes(info.source) && credits.includes(info.artist));
    assert.match(info.source, /^https:\/\/game-icons\.net\/1x1\/[\w-]+\/[\w-]+\.html$/);
    assert.ok(info.original.includes('/' + manifest.sourceRevision + '/'));
    assert.equal(info.license, 'https://creativecommons.org/licenses/by/3.0/');
  }
});

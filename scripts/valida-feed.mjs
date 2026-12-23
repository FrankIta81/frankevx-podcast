// Controlla che feed.xml sia XML valido e abbia i campi che Apple e Spotify chiedono.
//
// USO
//   node scripts/valida-feed.mjs

import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const feed = join(RADICE, 'feed.xml');
const xml = readFileSync(feed, 'utf8');

try {
  execFileSync('xmllint', ['--noout', feed], { stdio: 'pipe' });
} catch (err) {
  console.error('XML non valido');
  console.error(String(err.stderr || err.message));
  process.exit(1);
}

const errori = [];
if (!/<lastBuildDate>[^<]+<\/lastBuildDate>/.test(xml)) errori.push('manca lastBuildDate');
if (!/<itunes:author>Frank<\/itunes:author>/.test(xml)) errori.push('itunes:author deve essere Frank');
if (!/<itunes:name>Frank<\/itunes:name>/.test(xml)) errori.push('itunes:owner deve essere Frank');

const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
const guids = [];
for (const item of items) {
  const guid = /<guid[^>]*>([^<]+)<\/guid>/.exec(item)?.[1];
  const url = /<enclosure url="([^"]+)" length="(\d+)" type="audio\/mpeg"\/>/.exec(item);
  if (!guid) errori.push('item senza guid');
  else guids.push(guid);
  if (!url) { errori.push(`enclosure incompleto per ${guid}`); continue; }
  const rel = url[1].replace('https://frankita81.github.io/frankevx-podcast/', '');
  const file = join(RADICE, rel);
  if (!existsSync(file)) errori.push(`manca il file ${rel}`);
  else {
    const peso = readFileSync(file).length;
    if (String(peso) !== url[2]) errori.push(`length errato per ${rel}: feed ${url[2]} file ${peso}`);
  }
  if (!/<pubDate>[^<]+<\/pubDate>/.test(item)) errori.push(`manca pubDate per ${guid}`);
  if (!/<itunes:duration>[^<]+<\/itunes:duration>/.test(item)) errori.push(`manca duration per ${guid}`);
}

const unici = new Set(guids);
if (unici.size !== guids.length) errori.push('guid duplicati');

if (errori.length) {
  console.error(`\n  ${errori.length} problemi nel feed`);
  for (const e of errori) console.error('  ✗', e);
  process.exit(1);
}

console.log(`\n  feed.xml valido · ${items.length} episodi · ${unici.size} guid univoci\n`);

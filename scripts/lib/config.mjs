// Configurazione del podcast. L'URL della playlist YouTube degli speciali
// si puo' mettere in config.json oppure nella variabile YOUTUBE_PLAYLIST_URL.

import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function leggiConfig() {
  const file = join(RADICE, 'config.json');
  if (!existsSync(file)) return {};
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch { return {}; }
}

/** URL della playlist pubblica degli speciali, oppure stringa vuota. */
export function urlPlaylistYouTube() {
  const daEnv = (process.env.YOUTUBE_PLAYLIST_URL || '').trim();
  if (daEnv) return daEnv;
  return String(leggiConfig().youtubePlaylistUrl || '').trim();
}

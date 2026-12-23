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

/** Da URL Studio, watch o id nudo all'indirizzo pubblico della playlist. */
export function normalizzaPlaylist(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const daQuery = /[?&]list=([A-Za-z0-9_-]+)/.exec(s);
  if (daQuery) return `https://www.youtube.com/playlist?list=${daQuery[1]}`;
  const daStudio = /studio\.youtube\.com\/playlist\/([A-Za-z0-9_-]+)/.exec(s);
  if (daStudio) return `https://www.youtube.com/playlist?list=${daStudio[1]}`;
  if (/^[A-Za-z0-9_-]+$/.test(s)) return `https://www.youtube.com/playlist?list=${s}`;
  return s;
}

/** URL della playlist pubblica degli speciali, oppure stringa vuota. */
export function urlPlaylistYouTube() {
  const daEnv = (process.env.YOUTUBE_PLAYLIST_URL || '').trim();
  if (daEnv) return normalizzaPlaylist(daEnv);
  return normalizzaPlaylist(leggiConfig().youtubePlaylistUrl);
}

// Importa gli SPECIALI da una playlist YouTube pubblica.
//
// PERCHE ESISTE
// Gli speciali oggi si aggiungono a mano dal Mac. Quando la playlist dedicata
// e' configurata, il workflow notturno puo' prendere da solo l'audio dei video
// nuovi e metterli nel feed come SPECIALE.
//
// DOVE SI CONFIGURA
//   config.json  →  "youtubePlaylistUrl": "https://www.youtube.com/playlist?list=..."
//   oppure la variabile d'ambiente YOUTUBE_PLAYLIST_URL (ha la precedenza).
//   Si accettano anche gli URL di YouTube Studio.
// Finche' l'URL e' vuoto, questo passo esce senza errori.
//
// USO
//   node scripts/importa-playlist.mjs

import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlPlaylistYouTube } from './lib/config.mjs';
import { convertiInMp3Voce, durataSecondi } from './lib/audio.mjs';
import { giornoRoma, soloFrank } from './lib/testo.mjs';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEMP = join(RADICE, '.temp', 'playlist');

const url = urlPlaylistYouTube();
if (!url) {
  console.log('\n  playlist YouTube degli speciali non configurata: salto\n');
  process.exit(0);
}

const ytdlp = (() => {
  try {
    execFileSync('yt-dlp', ['--version'], { stdio: 'ignore' });
    return (args, opts = {}) => execFileSync('yt-dlp', args, opts);
  } catch {
    try {
      execFileSync('python3', ['-m', 'yt_dlp', '--version'], { stdio: 'ignore' });
      return (args, opts = {}) => execFileSync('python3', ['-m', 'yt_dlp', ...args], opts);
    } catch {
      return null;
    }
  }
})();

if (!ytdlp) {
  console.error('\n  ✗ yt-dlp non e\' installato: serve per leggere la playlist YouTube\n');
  process.exit(0);
}

mkdirSync(TEMP, { recursive: true });
mkdirSync(join(RADICE, 'audio'), { recursive: true });
mkdirSync(join(RADICE, 'episodi'), { recursive: true });

const cookieArgs = [];
const cookiesEnv = (process.env.YOUTUBE_COOKIES || '').trim();
if (cookiesEnv) {
  const cookieFile = join(TEMP, 'cookies.txt');
  writeFileSync(cookieFile, cookiesEnv.endsWith('\n') ? cookiesEnv : `${cookiesEnv}\n`);
  cookieArgs.push('--cookies', cookieFile);
}

const giaVideo = new Set();
for (const f of readdirSync(join(RADICE, 'episodi')).filter((n) => n.endsWith('.json'))) {
  try {
    const e = JSON.parse(readFileSync(join(RADICE, 'episodi', f), 'utf8'));
    if (e.video) giaVideo.add(e.video);
  } catch { /* file non episodio */ }
}

let elenco;
try {
  const raw = ytdlp([
    ...cookieArgs, '--flat-playlist', '--dump-single-json', '--no-warnings', url,
  ], { encoding: 'utf8', maxBuffer: 1 << 26 });
  elenco = JSON.parse(raw);
} catch (err) {
  console.error(`\n  ✗ playlist non leggibile: ${err.message || err}\n`);
  process.exit(0);
}

const viste = new Set();
const voci = [];
for (const v of elenco.entries || []) {
  if (!v?.id || viste.has(v.id)) continue;
  viste.add(v.id);
  voci.push(v);
}
console.log(`\n  playlist: ${voci.length} video unici · ${giaVideo.size} gia' agganciati a un episodio\n`);

const titoloDaPagina = (id) => {
  try {
    const html = execFileSync('curl', ['-sL', '-A', 'Mozilla/5.0',
      `https://www.youtube.com/watch?v=${id}&hl=it`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const m = /"title":\{"runs":\[\{"text":"([^"]+)"/.exec(html);
    return m ? m[1] : '';
  } catch { return ''; }
};

let nuovi = 0, falliti = 0;
for (const v of voci) {
  if (giaVideo.has(v.id)) {
    console.log(`  · ${v.id}: gia' nel podcast`);
    continue;
  }

  const tag = `speciale-yt-${v.id}`;
  const mp3 = join(RADICE, 'audio', `${tag}.mp3`);
  const json = join(RADICE, 'episodi', `${tag}.json`);
  if (existsSync(mp3) && existsSync(json)) continue;

  const dir = join(TEMP, v.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  try {
    ytdlp([
      ...cookieArgs,
      '-f', 'bestaudio/best',
      '-o', join(dir, 'sorgente.%(ext)s'),
      '--no-playlist',
      '--no-warnings',
      `https://www.youtube.com/watch?v=${v.id}`,
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    console.log(`  ✗ ${v.id}: download fallito`);
    falliti++;
    rmSync(dir, { recursive: true, force: true });
    continue;
  }

  const sorgente = readdirSync(dir).find((f) => f.startsWith('sorgente.'));
  if (!sorgente) {
    console.log(`  ✗ ${v.id}: file audio mancante`);
    falliti++;
    rmSync(dir, { recursive: true, force: true });
    continue;
  }

  try {
    convertiInMp3Voce(join(dir, sorgente), mp3);
  } catch {
    console.log(`  ✗ ${v.id}: conversione fallita`);
    falliti++;
    rmSync(dir, { recursive: true, force: true });
    continue;
  }

  let titolo = titoloDaPagina(v.id) || v.title || v.id;
  let descrizione = '';
  let data = null;
  try {
    const meta = JSON.parse(ytdlp([
      ...cookieArgs, '--dump-single-json', '--no-warnings', '--skip-download',
      `https://www.youtube.com/watch?v=${v.id}`,
    ], { encoding: 'utf8', maxBuffer: 1 << 26 }));
    titolo = meta.title || titolo;
    descrizione = String(meta.description || '')
      .split(/\n\s*(?:CAPITOLI|Capitoli|FONTI|Fonti)\s*\n/)[0].trim();
    data = giornoRoma(meta.timestamp ? new Date(meta.timestamp * 1000).toISOString() : meta.upload_date);
    if (!data && meta.upload_date) {
      const u = String(meta.upload_date);
      data = `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}`;
    }
  } catch { /* titolo e data restano quelli della playlist o della pagina */ }

  if (!data && v.upload_date) {
    const u = String(v.upload_date);
    data = u.includes('-') ? u.slice(0, 10) : `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}`;
  }
  if (!data) data = giornoRoma(new Date().toISOString());

  const durata = durataSecondi(mp3);
  writeFileSync(json, JSON.stringify({
    tag,
    tipo: 'speciale',
    data,
    titolo: soloFrank(titolo),
    video: v.id,
    descrizione: soloFrank(descrizione),
    notizie: [],
    durata,
    audio: `audio/${tag}.mp3`,
  }, null, 1) + '\n');

  giaVideo.add(v.id);
  rmSync(dir, { recursive: true, force: true });
  nuovi++;
  const m = Math.floor(durata / 60), s = durata % 60;
  console.log(`  ✓ ${data}  ${m}:${String(s).padStart(2, '0')}  ${titolo.slice(0, 56)}`);
}

rmSync(TEMP, { recursive: true, force: true });
console.log(`\n  ${nuovi} speciali nuovi dalla playlist` +
  (falliti ? ` · ${falliti} download non riusciti` : '') + '\n');

// Raccoglie le notizie `hermes-*` e ne fa UNA puntata al giorno.
//
// PERCHE ESISTE
// Dal 26 ottobre 2026 le notizie brevi non escono piu' come release `punto-ev-*`
// con seo.json e copertina: escono come `hermes-*`, spesso 2-5 volte nello
// stesso giorno, con il solo MP4. Nel podcast devono diventare una puntata
// quotidiana, in ordine di uscita, con una pausa pulita fra una notizia e l'altra.
//
// USO
//   node scripts/raccogli-hermes.mjs
//   node scripts/raccogli-hermes.mjs --tutte    rifa' anche le puntate gia' pronte

import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { elencoRelease, scaricaRelease } from './lib/github.mjs';
import {
  estraiWavNormalizzato, scriviSilenzio, concatenaInMp3, durataSecondi,
} from './lib/audio.mjs';
import {
  giornoRoma, titoloRelease, descrizioneRelease,
  titoloPuntataGiorno, descrizionePuntataGiorno,
} from './lib/testo.mjs';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const TUTTE = process.argv.includes('--tutte');
const TEMP = join(RADICE, '.temp', 'hermes');
const DA = '2026-10-26';

mkdirSync(TEMP, { recursive: true });
mkdirSync(join(RADICE, 'audio'), { recursive: true });
mkdirSync(join(RADICE, 'episodi'), { recursive: true });

const tutte = elencoRelease();
const hermes = tutte.filter((r) => (r.tag_name || '').startsWith('hermes-') && !r.draft);

console.log(`\n  ${hermes.length} release hermes su punto-ev-media`);

const perGiorno = new Map();
for (const r of hermes) {
  const giorno = giornoRoma(r.published_at);
  if (!giorno || giorno < DA) continue;
  if (!perGiorno.has(giorno)) perGiorno.set(giorno, []);
  perGiorno.get(giorno).push(r);
}

for (const lista of perGiorno.values()) {
  lista.sort((a, b) => String(a.published_at).localeCompare(String(b.published_at)));
}

const giorni = [...perGiorno.keys()].sort();
console.log(`  ${giorni.length} giornate dal ${DA} (fuso Europe/Rome)\n`);

let nuove = 0, aggiornate = 0, saltate = 0;

for (const giorno of giorni) {
  const fonti = perGiorno.get(giorno);
  const tag = `hermes-${giorno}`;
  const mp3 = join(RADICE, 'audio', `${tag}.mp3`);
  const json = join(RADICE, 'episodi', `${tag}.json`);
  const ids = fonti.map((r) => r.tag_name);

  if (!TUTTE && existsSync(mp3) && existsSync(json)) {
    try {
      const gia = JSON.parse(readFileSync(json, 'utf8'));
      const stesse = Array.isArray(gia.fonti)
        && gia.fonti.length === ids.length
        && gia.fonti.every((t, i) => t === ids[i]);
      if (stesse) { saltate++; continue; }
    } catch { /* rifacciamo la puntata */ }
  }

  const dir = join(TEMP, giorno);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const wavs = [];
  const titoli = [];
  const descrizioni = [];
  let pubblicato = fonti[0].published_at;

  try {
    for (let i = 0; i < fonti.length; i++) {
      const r = fonti[i];
      const sotto = join(dir, r.tag_name);
      mkdirSync(sotto, { recursive: true });
      scaricaRelease(r.tag_name, sotto, { pattern: '*.mp4' });
      const mp4 = readdirSync(sotto).find((f) => f.toLowerCase().endsWith('.mp4'));
      if (!mp4) throw new Error(`manca il video in ${r.tag_name}`);

      const wav = join(dir, `${String(i).padStart(2, '0')}.wav`);
      estraiWavNormalizzato(join(sotto, mp4), wav);
      if (wavs.length) {
        const pausa = join(dir, `pausa-${i}.wav`);
        scriviSilenzio(pausa, 0.6);
        wavs.push(pausa);
      }
      wavs.push(wav);

      const titolo = titoloRelease(r);
      titoli.push(titolo);
      descrizioni.push(descrizioneRelease(r, titolo));
      if (String(r.published_at) > String(pubblicato)) pubblicato = r.published_at;
      rmSync(sotto, { recursive: true, force: true });
    }

    concatenaInMp3(wavs, mp3);
  } catch (err) {
    console.log(`  ✗ ${giorno}: ${err.message || err}`);
    rmSync(dir, { recursive: true, force: true });
    continue;
  }

  const durata = durataSecondi(mp3);
  const titolo = titoloPuntataGiorno(titoli);
  const descrizione = descrizionePuntataGiorno(titoli, descrizioni);
  const giaCera = existsSync(json);

  writeFileSync(json, JSON.stringify({
    tag,
    tipo: 'hermes',
    data: giorno,
    pubblicato,
    titolo,
    descrizione,
    notizie: titoli,
    fonti: ids,
    durata,
    audio: `audio/${tag}.mp3`,
    copertina: null,
  }, null, 1) + '\n');

  rmSync(dir, { recursive: true, force: true });
  if (giaCera) aggiornate++; else nuove++;
  console.log(`  ✓ ${giorno}  ${String(durata).padStart(3)}s  ${fonti.length} notizie  ${titolo.slice(0, 56)}`);
}

rmSync(TEMP, { recursive: true, force: true });
console.log(`\n  ${nuove} puntate hermes nuove · ${aggiornate} aggiornate · ${saltate} gia' pronte\n`);

// Audio per il podcast: estrazione, pausa, volume uniforme, MP3 leggero.

import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

const ffmpeg = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

export const voceMp3 = ['-vn', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k'];

/** Estrae il parlato, lo porta a volume uniforme e lo scrive in WAV mono. */
export function estraiWavNormalizzato(ingresso, uscita) {
  mkdirSync(dirname(uscita), { recursive: true });
  ffmpeg([
    '-i', ingresso,
    '-vn',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
    '-ac', '1', '-ar', '44100',
    uscita,
  ]);
}

export function scriviSilenzio(uscita, secondi = 0.6) {
  mkdirSync(dirname(uscita), { recursive: true });
  ffmpeg([
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
    '-t', String(secondi),
    '-ac', '1', '-ar', '44100',
    uscita,
  ]);
}

/** Concatena WAV gia' allineati e codifica MP3 64 kbps mono, adatto al parlato. */
export function concatenaInMp3(wavs, mp3) {
  mkdirSync(dirname(mp3), { recursive: true });
  if (wavs.length === 1) {
    ffmpeg(['-i', wavs[0], ...voceMp3, mp3]);
    return;
  }
  const lista = `${mp3}.concat.txt`;
  writeFileSync(lista, wavs.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  try {
    ffmpeg(['-f', 'concat', '-safe', '0', '-i', lista, ...voceMp3, mp3]);
  } finally {
    rmSync(lista, { force: true });
  }
}

export function convertiInMp3Voce(ingresso, mp3) {
  mkdirSync(dirname(mp3), { recursive: true });
  ffmpeg([
    '-i', ingresso,
    '-vn',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
    ...voceMp3,
    mp3,
  ]);
}

export function durataSecondi(file) {
  const n = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
  ], { encoding: 'utf8' }).trim();
  return Math.round(Number(n));
}

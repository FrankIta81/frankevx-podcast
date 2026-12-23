// Titoli e date per il feed: italiano pulito, fuso di Roma, solo «Frank».

const ACRONIMI = new Set([
  'ai', 'bmw', 'byd', 'ev', 'f1', 'fsd', 'gw', 'hbo', 'hf', 'hw3', 'id',
  'km', 'kw', 'mwh', 'ue', 'usa', 'vw', 'suv',
]);

const MARCHI = {
  tesla: 'Tesla', spacex: 'SpaceX', starlink: 'Starlink', starship: 'Starship',
  falcon: 'Falcon', falcon9: 'Falcon 9', neuralink: 'Neuralink', optimus: 'Optimus',
  cybercab: 'Cybercab', cybertruck: 'Cybertruck', roadster: 'Roadster',
  waymo: 'Waymo', ferrari: 'Ferrari', volvo: 'Volvo', byd: 'BYD',
  youtube: 'YouTube', disney: 'Disney+', grok: 'Grok', xai: 'xAI',
  easyjet: 'easyJet', comac: 'COMAC', incat: 'Incat', spotify: 'Spotify',
  apple: 'Apple', italia: 'Italia', europa: 'Europa', germania: 'Germania',
  cina: 'Cina', australia: 'Australia', danimarca: 'Danimarca',
  finlandia: 'Finlandia', lettonia: 'Lettonia', indonesia: 'Indonesia',
  mongolia: 'Mongolia', miami: 'Miami', austin: 'Austin', texas: 'Texas',
  berlino: 'Berlino', arizona: 'Arizona', california: 'California',
  florida: 'Florida', roma: 'Roma', sardegna: 'Sardegna',
  hbo: 'HBO', max: 'Max',
};

/** Nei testi pubblici resta solo il nome d'arte. */
export function soloFrank(s) {
  return String(s ?? '').replace(/\bFrankEVX\b/g, 'FrankEVX');
}

export function giornoRoma(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

const parola = (w) => {
  const k = w.toLowerCase();
  if (MARCHI[k]) return MARCHI[k];
  if (ACRONIMI.has(k)) return k.toUpperCase();
  if (/^\d/.test(k)) return w;
  return k;
};

/** Da slug `hermes-tesla-roadster-petersen` a titolo leggibile. */
export function titoloDaSlug(tagOSlug) {
  const slug = String(tagOSlug || '').replace(/^hermes-/, '').replace(/\.mp4$/i, '');
  const pezzi = slug.split(/[-_]+/).filter(Boolean).map(parola);
  if (!pezzi.length) return 'Notizia del giorno';
  const t = pezzi.join(' ').replace(/\s+/g, ' ').trim();
  return soloFrank(t.charAt(0).toUpperCase() + t.slice(1));
}

export function titoloRelease(release) {
  const nome = (release.name || '').trim();
  const tag = release.tag_name || release.tagName || '';
  if (nome && nome !== tag && /\s/.test(nome) && !nome.startsWith('hermes-')) {
    return soloFrank(nome);
  }
  return titoloDaSlug(tag || nome);
}

const BOILERPLATE = /^(short\s+frankevx\s+prodotto\s+da\s+hermes\.?)$/i;

export function descrizioneRelease(release, titolo) {
  const body = soloFrank((release.body || '').trim());
  if (body && !BOILERPLATE.test(body) && body.length > 40) return body;
  return titolo;
}

export function titoloPuntataGiorno(titoli) {
  const t = titoli.filter(Boolean);
  if (!t.length) return 'Le notizie del giorno';
  if (t.length === 1) return t[0];
  if (t.length === 2) return `${t[0]} · ${t[1]}`;
  if (t.length === 3) return `${t[0]} · ${t[1]} · ${t[2]}`;
  return `${t[0]} · ${t[1]} · e altre ${t.length - 2} notizie`;
}

export function descrizionePuntataGiorno(titoli, descrizioni) {
  const extra = titoli.map((titolo, i) => {
    const d = (descrizioni[i] || '').trim();
    return d && d !== titolo ? d : '';
  }).filter(Boolean);
  const intro = 'Le notizie del giorno di IL PUNTO EV, dal canale FrankEVX.';
  return soloFrank(extra.length ? `${intro}\n\n${extra.join('\n\n')}` : intro);
}

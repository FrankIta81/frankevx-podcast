// Elenco paginato delle release di punto-ev-media.
//
// `gh release list --limit 300` non basta piu': il repo sorgente ha gia' 281
// release e il tetto si avvicina. L'API GitHub pagina da sola, 100 per volta.

import { execFileSync } from 'node:child_process';

export const REPO_MEDIA = 'FrankIta81/punto-ev-media';

const gh = (args, opts = {}) => execFileSync('gh', args, {
  encoding: 'utf8',
  maxBuffer: 1 << 28,
  stdio: ['ignore', 'pipe', 'pipe'],
  ...opts,
});

/** Tutte le release, dalla piu' recente di pubblicazione. */
export function elencoRelease(repo = REPO_MEDIA) {
  const raw = gh(['api', '--paginate', '--slurp', `repos/${repo}/releases?per_page=100`]);
  const pagine = JSON.parse(raw);
  const tutte = pagine.flat();
  tutte.sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')));
  return tutte;
}

export function scaricaRelease(tag, dir, { pattern, repo = REPO_MEDIA } = {}) {
  const args = ['release', 'download', tag, '--repo', repo, '--dir', dir, '--clobber'];
  if (pattern) args.push('--pattern', pattern);
  gh(args);
}

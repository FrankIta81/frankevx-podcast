# IL PUNTO EV — il podcast

Il canale YouTube, in audio, su Spotify e su tutte le app dei podcast.
**Nessun caricamento a mano**: gli episodi esistono già, qui se ne prende l'audio
e si riscrive il feed RSS che le piattaforme leggono da sole.

    https://frankita81.github.io/frankevx-podcast/feed.xml

## Come funziona

| passo | chi lo fa |
|---|---|
| la striscia quotidiana `punto-ev-*` | **da sola**, ogni sera alle 21:30 (`.github/workflows/aggiorna.yml`) |
| le notizie `hermes-*` | **da sole**, raggruppate in una puntata al giorno |
| gli speciali dalla playlist YouTube | **da soli**, quando la playlist è configurata |
| gli speciali dal Mac | **a mano**, se serve ancora il giro dalla scrivania |

```bash
node scripts/raccogli.mjs            # le puntate del Punto EV che mancano
node scripts/raccogli-hermes.mjs     # le notizie hermes, una puntata al giorno
node scripts/importa-playlist.mjs    # gli speciali della playlist YouTube
node scripts/aggiungi-speciali.mjs   # gli speciali usciti (video 16:9 dalla scrivania)
node scripts/genera-feed.mjs         # riscrive feed.xml
```

## Playlist YouTube degli speciali

La playlist in uso è **SPECIALI EV**:

    https://www.youtube.com/playlist?list=PLJrfOepPUW6w

L'URL sta in [`config.json`](config.json), nel campo `youtubePlaylistUrl`.
Si può incollare anche l'indirizzo di YouTube Studio: lo script lo converte
da solo. In alternativa, su GitHub: *Settings → Secrets and variables → Actions → Variables*,
crea `YOUTUBE_PLAYLIST_URL`. La variabile ha la precedenza su `config.json`.

Finché l'URL è vuoto, il workflow salta questo passo senza errori.
Ogni video nuovo della playlist diventa una puntata `SPECIALE`, con audio MP3
a 64 kbps mono. I video già presenti nel podcast, riconosciuti dall'id YouTube,
non si riscaricano. I doppioni nella playlist si ignorano.

YouTube a volte blocca i download dai runner di GitHub («conferma di non essere
un bot»). In quel caso il resto del podcast si aggiorna comunque. Per sbloccare
il download si può salvare un `cookies.txt` Netscape nel secret `YOUTUBE_COOKIES`.
Senza cookie, lo stesso comando funziona dal Mac:

```bash
python3 -m pip install -U "yt-dlp[default]"
node scripts/importa-playlist.mjs && node scripts/genera-feed.mjs
```

## Le notizie Hermes

Dal 26 ottobre 2026 le notizie brevi escono su `punto-ev-media` come release
`hermes-*`: solo il video MP4, spesso più volte nello stesso giorno.
`scripts/raccogli-hermes.mjs` le raggruppa per data di pubblicazione nel fuso
`Europe/Rome`, estrae l'audio, mette una pausa di 0,6 secondi tra una notizia
e l'altra, uniforma il volume e pubblica **una puntata al giorno**
(`hermes-AAAA-MM-GG`). Titolo e descrizione si ricavano dai metadati della
release. Se manca una copertina dedicata, resta quella del programma.

Le puntate storiche `punto-ev-*` restano quelle già pubblicate, con gli stessi
`<guid>`.

## La regola che tiene in piedi tutto

⚠️ **Il canale YouTube è la fonte di verità.** Titolo, descrizione e data di
ogni episodio si prendono da lì, non dai file di lavorazione. Le cartelle e le
release hanno la data *prevista* e il titolo *di lavorazione*, e quasi sempre
cambiano: lo speciale sui prezzi in cartella si chiama «STESSA PRESA» ed era
datato 29/08, su YouTube è uscito come «Quanto costa DAVVERO ricaricare l'auto
elettrica?»; il Cybercab, previsto per il 1° settembre, è uscito il 27 agosto.

Ne discende il resto:
- **quello che sul canale non c'è, non è uscito** e non entra nel podcast. È così
  che le release di prova (`-prova`, `-v2`, `-2`) restano fuori da sole;
- **una puntata per giornata**: fra i rifacimenti dello stesso giorno vince quello
  riconosciuto sul canale;
- l'aggancio si fa **per titolo**, non per durata. ⚠️ La durata sembra comoda e non
  lo è: i notiziari stanno tutti fra 50 e 85 secondi, e il 29 agosto la puntata si
  era agganciata allo Short di uno speciale che durava uguale.

Le release già scartate restano in `stato/scartati.json`: il giro notturno non
le riscarica.

## ⚠️ Il GUID non si tocca mai

È il numero di targa dell'episodio. Se cambia, le app lo mostrano come episodio
**nuovo** e chi ascolta se lo ritrova due volte. Di norma è il tag della release.

I **sette episodi che erano già su Spotify** (sei del febbraio 2025 e lo speciale
sul noleggio sociale) portano il guid che avevano su anchor.fm, ripreso tale e
quale da `scripts/importa-anchor.mjs`: è l'unica cosa che dice a Spotify «questo
ce l'hai già». Stessa ragione per `pubDate`, che conserva l'ora originale.

## Il passaggio a Spotify

Il podcast oggi è ospitato su Spotify for Creators. Per spostarlo qui senza
perdere iscritti e ascolti si usa il **reindirizzamento RSS 301** dal pannello di
Spotify for Creators, incollando l'indirizzo qui sopra alla voce *URL del nuovo
host*. Il passaggio è **definitivo** e può richiedere fino a 7 giorni.

## Le copertine

`python3 scripts/copertine.py` — la miniatura del video **intera** dentro un
quadrato 1400×1400, su un fondo ricavato sfocando la miniatura stessa.

⚠️ **Non si ritaglia.** Le miniature sono 9:16 (la striscia) o 16:9 (gli
speciali) e le app dei podcast vogliono un quadrato: un taglio centrale perde
metà del testo — sulle copertine degli speciali il viso sta da una parte e la
scritta dall'altra, e ne butterebbe via una.

Per gli speciali la miniatura si cerca prima nelle cartelle locali del Mac
(`Desktop/FRANKEVX/1 - SPECIALI` e `Weeicom/FRANKEVX/1 - SPECIALI`). Se quelle
cartelle non ci sono, come su GitHub Actions, si usa la miniatura pubblica di
YouTube. Le puntate Hermes non hanno una copertina dedicata.

Chi non ha miniatura tiene quella del programma (`copertina-podcast.jpg`, 2000×2000).
Nel feed l'URL della copertina del canale porta un parametro di versione
(`copertina-podcast.jpg?v=20261223`): se si sostituisce il file, si aggiorna
anche quel valore in `scripts/genera-feed.mjs`, così Spotify e Apple ricaricano
l'immagine invece di restare sulla copia in cache.

## Cosa serve

- `gh` autenticato, per scaricare le release di `punto-ev-media`
- `ffmpeg` e `ffprobe`
- `yt-dlp`, solo quando è configurata la playlist degli speciali
- le credenziali YouTube di `~/Progetti/frankevx-speciali/.secrets/`
  (in GitHub Actions arrivano dai segreti `YT_CLIENT_SECRET` e `YT_TOKEN`)

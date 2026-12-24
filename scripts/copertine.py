#!/usr/bin/env python3
"""Fa la copertina quadrata di ogni episodio.

PERCHE NON BASTA RITAGLIARE
Le miniature dei video sono 9:16 (la striscia) o 16:9 (gli speciali), le app dei
podcast vogliono un quadrato. Un ritaglio centrale perde meta' del testo: sulle
copertine degli speciali il viso sta da una parte e la scritta dall'altra, e il
taglio ne butterebbe via una. Quindi la miniatura ci sta DENTRO tutta, su un
fondo che riprende i suoi colori: non si perde niente e non stona.

DOVE SI PRENDE LA MINIATURA
  punto-ev   dalla release su punto-ev-media
  speciale   dalle cartelle locali del Mac, se ci sono; altrimenti da YouTube
  hermes     nessuna miniatura dedicata: resta quella del programma
Le cartelle del Mac non esistono su GitHub Actions: se mancano si salta, senza
far fallire il resto del podcast.

USO
  python3 scripts/copertine.py            solo quelle che mancano
  python3 scripts/copertine.py --tutte    rifa' tutto
"""
import json, os, sys, subprocess, tempfile, urllib.error, urllib.request
from pathlib import Path
from PIL import Image, ImageFilter

RADICE = Path(__file__).resolve().parent.parent
LATO = 1400                      # il minimo che Apple e Spotify accettano
TUTTE = '--tutte' in sys.argv
(RADICE / 'copertine').mkdir(exist_ok=True)


def cartelle_speciali() -> list[Path]:
    """Le cartelle locali degli speciali, solo quelle che esistono davvero.

    Sul Mac gli speciali stanno in Desktop oppure in Weeicom. Su GitHub Actions
    nessuna delle due c'e': in quel caso la lista e' vuota e si passa al fallback.
    """
    casa = Path.home()
    weeicom = Path(os.environ['WEEICOM_HOME']) if os.environ.get('WEEICOM_HOME') else casa / 'Weeicom'
    candidati: list[Path] = []
    if os.environ.get('SPECIALI_DIR'):
        candidati.append(Path(os.environ['SPECIALI_DIR']))
    candidati.extend([
        casa / 'Desktop' / 'FRANKEVX' / '1 - SPECIALI',
        weeicom / 'FRANKEVX' / '1 - SPECIALI',
    ])
    viste: list[Path] = []
    for p in candidati:
        try:
            risolto = p.expanduser().resolve()
        except OSError:
            risolto = p
        if risolto in viste:
            continue
        try:
            if risolto.is_dir():
                viste.append(risolto)
        except OSError:
            continue
    return viste


def quadra(img: Image.Image) -> Image.Image:
    """La miniatura intera al centro, sopra una sua versione sfocata e allargata.

    Il fondo nasce dall'immagine stessa: le fasce prendono i suoi colori invece
    di essere due barre nere: si legge come una copertina, non come un ritaglio
    male impaginato.
    """
    img = img.convert('RGB')
    l, a = img.size

    scala = LATO / min(l, a)
    fondo = img.resize((int(l * scala) + 2, int(a * scala) + 2), Image.LANCZOS)
    x, y = (fondo.width - LATO) // 2, (fondo.height - LATO) // 2
    fondo = fondo.crop((x, y, x + LATO, y + LATO)).filter(ImageFilter.GaussianBlur(48))
    fondo = Image.blend(fondo, Image.new('RGB', fondo.size, (6, 14, 18)), 0.45)

    dentro = LATO * 0.92 / max(l, a)
    davanti = img.resize((round(l * dentro), round(a * dentro)), Image.LANCZOS)
    fondo.paste(davanti, ((LATO - davanti.width) // 2, (LATO - davanti.height) // 2))
    return fondo


def corrisponde(cartella: Path, ep: dict) -> bool:
    nome = cartella.name
    data = str(ep.get('data') or '')
    tag = str(ep.get('tag') or '')
    if data and data in nome:
        return True
    if data and len(data) >= 5 and data[-5:] in nome:
        return True
    if tag and tag[-10:] in nome:
        return True
    video = ep.get('video')
    return bool(video) and video in nome


def miniatura_in_cartella(cartella: Path) -> Path | None:
    try:
        files = sorted(cartella.rglob('*'))
    except OSError:
        return None
    for f in files:
        if not f.is_file():
            continue
        nome = f.name.lower()
        if f.suffix.lower() not in {'.png', '.jpg', '.jpeg', '.webp'}:
            continue
        if 'miniatura' in nome or 'copertina' in nome:
            return f
    return None


def miniatura_locale(ep: dict) -> Path | None:
    """Cerca la miniatura nelle cartelle del Mac. Se non ci sono, torna None."""
    for radice in cartelle_speciali():
        try:
            sotto = sorted(radice.iterdir())
        except OSError:
            continue
        for c in sotto:
            try:
                if not c.is_dir() or not corrisponde(c, ep):
                    continue
            except OSError:
                continue
            trovata = miniatura_in_cartella(c)
            if trovata:
                return trovata
    return None


def miniatura_youtube(video_id: str) -> Path | None:
    """Scarica la miniatura pubblica di YouTube. Se YouTube non risponde, None."""
    if not video_id:
        return None
    fuori = RADICE / '.temp' / f'yt-{video_id}.jpg'
    fuori.parent.mkdir(exist_ok=True)
    for qualita in ('maxresdefault', 'sddefault', 'hqdefault'):
        url = f'https://i.ytimg.com/vi/{video_id}/{qualita}.jpg'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=20) as r:
                dati = r.read()
        except (urllib.error.URLError, TimeoutError, OSError):
            continue
        if len(dati) < 2000:
            continue
        fuori.write_bytes(dati)
        try:
            with Image.open(fuori) as im:
                if im.size[0] >= 320:
                    return fuori
        except OSError:
            continue
    return None


def sorgente(ep: dict) -> Path | None:
    """La miniatura del video: release, cartella locale, YouTube. Mai un crash."""
    tipo = ep.get('tipo')

    if tipo == 'punto-ev':
        with tempfile.TemporaryDirectory() as t:
            r = subprocess.run(['gh', 'release', 'download', ep['tag'], '--repo',
                                'FrankIta81/punto-ev-media', '--pattern', 'copertina.png',
                                '--dir', t, '--clobber'], capture_output=True)
            f = Path(t) / 'copertina.png'
            if r.returncode or not f.exists():
                return None
            fuori = RADICE / '.temp' / f'{ep["tag"]}.png'
            fuori.parent.mkdir(exist_ok=True)
            fuori.write_bytes(f.read_bytes())
            return fuori

    if tipo == 'speciale':
        locale = miniatura_locale(ep)
        if locale:
            return locale
        return miniatura_youtube(str(ep.get('video') or ''))

    # hermes e archivio: nessuna miniatura dedicata, resta quella del programma
    return None


fatte = mancate = 0
for f in sorted((RADICE / 'episodi').glob('*.json')):
    try:
        ep = json.loads(f.read_text())
    except (OSError, json.JSONDecodeError):
        continue
    if not ep.get('tag'):
        continue

    dove = RADICE / 'copertine' / f'{ep["tag"]}.jpg'
    if dove.exists() and not TUTTE:
        continue

    try:
        src = sorgente(ep)
    except Exception as err:
        print(f'  ✗ {ep["tag"]}: miniatura non letta ({err})')
        src = None

    if not src:
        mancate += 1
        if ep.get('copertina'):
            ep['copertina'] = None
            f.write_text(json.dumps(ep, ensure_ascii=False, indent=1) + '\n')
        continue

    try:
        quadra(Image.open(src)).save(dove, 'JPEG', quality=86, optimize=True)
    except Exception as err:
        print(f'  ✗ {ep["tag"]}: copertina non fatta ({err})')
        mancate += 1
        continue

    ep['copertina'] = f'copertine/{ep["tag"]}.jpg'
    f.write_text(json.dumps(ep, ensure_ascii=False, indent=1) + '\n')
    fatte += 1
    print(f'  ✓ {ep.get("data", "")}  {dove.stat().st_size // 1024} KB  {str(ep.get("titolo") or "")[:50]}')

print(f'\n  {fatte} copertine fatte' + (f' · {mancate} episodi senza miniatura (resta quella del programma)' if mancate else '') + '\n')

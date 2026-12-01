# -*- coding: utf-8 -*-
"""
skins.py - descobre o traje (skin) de cada jogador e guarda as imagens.

O replay desta temporada nao traz o traje, mas o log do Fortnite registra, para
cada jogador que aparece na partida, uma linha como:
  [2026.11.30-04.13.50:793]...Pawn PlayerPawn_Athena_C_123 (NomeDoJogador) ... LoadoutSlot.Character{pass=None live=Character_FatalBlow}
Indexamos essas linhas (horario UTC) e cruzamos com o horario da partida.
Nome, raridade e imagens vem do fortnite-api.com, pelo ID do jogo (cache local).
"""

import json
import os
import re
import threading
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import i18n

LOCALAPPDATA = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
APPDATA = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
LOG_DIR = LOCALAPPDATA / "FortniteGame" / "Saved" / "Logs"
DATA_DIR = APPDATA / "chest-hud"
SKIN_DIR = DATA_DIR / "skins"
INDEX_FILE = DATA_DIR / "skinlog.json"
# nomes dos trajes no idioma do app (as imagens são as mesmas pros dois)
INFO_FILE = SKIN_DIR / ("info_en.json" if i18n.LANG == "en" else "info.json")

DEFAULT_SKIN = "cid_001_athena_commando_f_default"
# trajes "de carregamento" que o jogo loga antes do traje real
PLACEHOLDERS = {"cid_tackygoofiness", "cid_random"}
API_URL = "https://fortnite-api.com/v2/cosmetics/br/{id}?language=" + ("en" if i18n.LANG == "en" else "pt-BR")
IMG_URL = "https://fortnite-api.com/images/cosmetics/br/{id}/{kind}.png"
UA = "chest-hud/1.0 (uso pessoal)"
KINDS = ("featured", "icon", "smallicon")
ID_RE = re.compile(r"^[a-z0-9_]{3,120}$")

NEEDLE = b"LoadoutSlot.Character{"
LINE_RE = re.compile(
    rb"\[(\d{4})\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d):\d+\][^\n]*?"
    rb"Pawn \S+ \(([^)\r\n]+)\)[^\n]*?LoadoutSlot\.Character\{(?:pass=\S*? live=)?([A-Za-z0-9_]+)")
# dois formatos no log:  {pass=None live=Character_X}   e   {Character_X pass=[variantes...]}
# traje equipado pelo jogador local no lobby (fallback p/ voce mesmo)
NEEDLE_LOCAL = b"AthenaCharacter:"
LOCAL_RE = re.compile(
    rb"\[(\d{4})\.(\d\d)\.(\d\d)-(\d\d)\.(\d\d)\.(\d\d):\d+\][^\n]*?"
    rb"(?:Character \[AthenaCharacter:|publishing character AthenaCharacter:)([A-Za-z0-9_]+)")
LOCAL = "__local__"
INDEX_VERSION = 2

_lock = threading.Lock()
_index = {"files": {}, "events": {}}   # events: nome -> [[epoch, skin], ...] em ordem
_info = {}                              # skin -> {name, rarity, ...} ou {"missing": True}
_wanted = set()
_wake = threading.Event()
version = 0                             # muda quando algo novo e' aprendido


def _load_json(p, default):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return default


def _save_json(p, data):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, p)


# ------------------------------------------------------------------ log ---
def _scan(path, start):
    """Le o log a partir de 'start'. Devolve (eventos, novo_offset)."""
    with open(path, "rb") as f:
        f.seek(start)
        data = f.read()
    cut = data.rfind(b"\n")
    if cut < 0:
        return [], start
    data = data[:cut + 1]
    out = []

    def stamp(m):
        y, mo, d, h, mi, s = (int(x) for x in m.groups()[:6])
        return datetime(y, mo, d, h, mi, s, tzinfo=timezone.utc).timestamp()

    i = 0
    while True:                      # trajes por jogador (dentro da partida)
        j = data.find(NEEDLE, i)
        if j < 0:
            break
        ls = data.rfind(b"\n", 0, j) + 1
        le = data.find(b"\n", j)
        m = LINE_RE.match(data, ls, le)
        if m and m.group(8).lower() not in (b"pass", b"none"):
            name = m.group(7).decode("utf-8", "replace").strip()
            out.append((stamp(m), name, m.group(8).decode("ascii").lower()))
        i = le + 1
    i = 0
    while True:                      # traje equipado no lobby (jogador local)
        j = data.find(NEEDLE_LOCAL, i)
        if j < 0:
            break
        ls = data.rfind(b"\n", 0, j) + 1
        le = data.find(b"\n", j)
        m = LOCAL_RE.match(data, ls, le)
        if m:
            out.append((stamp(m), LOCAL, m.group(7).decode("ascii").lower()))
        i = le + 1
    return out, start + cut + 1


def refresh():
    """Indexa linhas novas dos logs (incremental; arquivos ja lidos sao pulados)."""
    global version
    if not LOG_DIR.exists():
        return
    files = sorted(LOG_DIR.glob("FortniteGame*.log"), key=lambda p: p.stat().st_mtime)
    new = []
    for p in files:
        try:
            st = p.stat()
            with open(p, "rb") as f:
                head = f.read(80).hex()
        except OSError:
            continue
        rec = _index["files"].get(p.name)
        start = rec["offset"] if rec and rec.get("head") == head and rec["offset"] <= st.st_size else 0
        if start >= st.st_size:
            continue
        try:
            evs, end = _scan(p, start)
        except OSError:
            continue
        new.extend(evs)
        _index["files"][p.name] = {"head": head, "offset": end}
    # esquece arquivos que sumiram
    names = {p.name for p in files}
    for k in list(_index["files"]):
        if k not in names:
            del _index["files"][k]
    if not new:
        _save_json(INDEX_FILE, _index)
        return
    with _lock:
        ev = _index["events"]
        for ts, name, skin in new:
            ev.setdefault(name, []).append([ts, skin])
        for name in {n for _, n, _ in new}:
            rows = sorted(ev[name])
            dedup = []
            for ts, skin in rows:
                if not dedup or dedup[-1][1] != skin:
                    dedup.append([ts, skin])
            ev[name] = dedup[-300:]
        version += 1
    _save_json(INDEX_FILE, _index)


def lookup(name, start_ts, end_ts, strict=False):
    """Traje que 'name' usava no fim da partida (ou None se o log nao sabe).
    strict=True: so' aceita registros de dentro da propria partida."""
    if not name:
        return None
    rows = _index["events"].get(name)
    if not rows:
        return None
    best = None
    for ts, skin in rows:
        if ts > end_ts + 120:
            break
        if skin in PLACEHOLDERS or _info.get(skin, {}).get("missing"):
            continue
        if strict and ts < start_ts - 300:
            continue
        best = skin
    return best   # None se o jogador so' aparece no log depois desta partida


def lookup_local(start_ts, end_ts):
    """Traje que voce tinha equipado no lobby antes da partida (None se era 'Aleatorio')."""
    best = None
    for ts, skin in _index["events"].get(LOCAL, []):
        if ts > start_ts + 60:
            break
        best = skin
    if best in PLACEHOLDERS or _info.get(best or "", {}).get("missing"):
        return None
    return best


# --------------------------------------------------------------- imagens ---
def _get(url, timeout=12):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    return urllib.request.urlopen(req, timeout=timeout).read()


def _fetch_info(skin):
    try:
        d = json.loads(_get(API_URL.format(id=skin)))["data"]
    except urllib.error.HTTPError as e:
        return {"missing": True} if e.code == 404 else None
    except Exception:
        return None
    series = d.get("series") or {}
    return {
        "name": d.get("name"),
        "rarity": (d.get("rarity") or {}).get("value"),
        "rarityName": (d.get("rarity") or {}).get("displayValue"),
        "series": series.get("backendValue"),
        "seriesName": series.get("value"),
        "colors": series.get("colors") or [],
        "hasFeatured": bool((d.get("images") or {}).get("featured")),
    }


def valid(skin):
    return bool(skin) and bool(ID_RE.match(skin))


def image_path(skin, kind):
    """Caminho local da imagem (baixa na primeira vez). None se nao existir."""
    if not valid(skin) or kind not in KINDS:
        return None
    p = SKIN_DIR / f"{skin}.{kind}.png"
    if p.exists() and p.stat().st_size > 0:
        return p
    order = [kind] + (["icon"] if kind == "featured" else [])
    for k in order:
        try:
            data = _get(IMG_URL.format(id=skin, kind=k), timeout=15)
        except Exception:
            continue
        if data[:4] == b"\x89PNG":
            SKIN_DIR.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
            return p
    return None


def want(ids):
    """Pede (em segundo plano) as infos dos trajes que a interface vai mostrar."""
    missing = {i for i in ids if valid(i) and i not in _info}
    if missing - _wanted:
        _wanted.update(missing)
        _wake.set()


def infos(ids):
    return {i: _info[i] for i in ids if i in _info and not _info[i].get("missing")}


def _worker():
    global version
    while True:
        _wake.wait(30)
        _wake.clear()
        try:
            refresh()
        except Exception as e:
            print("[skins] erro lendo logs:", e)
        for skin in list(_wanted):
            info = _fetch_info(skin)
            _wanted.discard(skin)
            if info is not None:
                _info[skin] = info
                version += 1
                _save_json(INFO_FILE, _info)
                if not info.get("missing"):
                    image_path(skin, "featured")


def start():
    saved = _load_json(INDEX_FILE, {})
    if saved.get("v") == INDEX_VERSION:
        _index.update(saved)
    _index["v"] = INDEX_VERSION
    _info.update(_load_json(INFO_FILE, {}))
    _wanted.add(DEFAULT_SKIN)
    threading.Thread(target=_worker, daemon=True, name="skins").start()
    _wake.set()

# -*- coding: utf-8 -*-
"""
core.py - codigo de informacao do Chest HUD (parser, watcher, estatisticas,
traducoes). A interface (web) consome isto; nada de visual aqui.
"""

import json
import os
import subprocess
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import i18n
import skins

APP_DIR = Path(__file__).resolve().parent
LOCALAPPDATA = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
APPDATA = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
DEFAULT_DEMOS = LOCALAPPDATA / "FortniteGame" / "Saved" / "Demos"
DATA_DIR = APPDATA / "chest-hud"
HISTORY_FILE = DATA_DIR / "history.json"
CONFIG_FILE = DATA_DIR / "config.json"
PARSER_DLL = APP_DIR / "parser" / "ChestJson" / "bin" / "Release" / "net8.0" / "ChestJson.dll"
PARSER_EXE = APP_DIR / "parser" / "ChestJson" / "bin" / "Release" / "net8.0" / "ChestJson.exe"
# versão instalada: parser autossuficiente (não precisa de .NET) em parser\ChestJson.exe
if (APP_DIR / "parser" / "ChestJson.exe").exists():
    PARSER_EXE = APP_DIR / "parser" / "ChestJson.exe"

POLL_SECONDS = 3          # de quanto em quanto tempo olhamos a pasta
SETTLE_SECONDS = 3        # espera o replay recem-finalizado assentar antes de ler

# ----------------------------------------------------------------------- #
# Traducoes (pt / en, pelo idioma do Windows: i18n.py)
# ----------------------------------------------------------------------- #
_KIND = {"chest": ("Cofre", "Chest"), "rare-chest": ("Cofre raro", "Rare chest"),
         "buried-chest": ("Cofre enterrado", "Buried chest"), "sprite-chest": ("Cofre de espirito", "Sprite chest"),
         "poster-chest": ("Cofre de cartaz", "Poster chest"), "other-chest": ("Outro cofre", "Other chest")}
_PLAYLIST = {"Playlist_NoBuildBR_Squad": ("Sem Construcao - Quarteto", "Zero Build - Squads"),
             "Playlist_NoBuildBR_Duo": ("Sem Construcao - Dupla", "Zero Build - Duos"),
             "Playlist_NoBuildBR_Solo": ("Sem Construcao - Solo", "Zero Build - Solo"),
             "Playlist_DefaultSquad": ("Construcao - Quarteto", "Build - Squads"),
             "Playlist_DefaultDuo": ("Construcao - Dupla", "Build - Duos"),
             "Playlist_DefaultSolo": ("Construcao - Solo", "Build - Solo")}
_RARITY = {"C": ("Comum", "Common"), "UC": ("Incomum", "Uncommon"), "R": ("Raro", "Rare"),
           "VR": ("Epico", "Epic"), "SR": ("Lendario", "Legendary"), "X": ("Exotico", "Exotic")}
_AMMO = {"BulletsLight": ("Municao leve", "Light ammo"), "BulletsMedium": ("Municao media", "Medium ammo"),
         "BulletsHeavy": ("Municao pesada", "Heavy ammo"), "Shells": ("Cartuchos de escopeta", "Shells"),
         "Rockets": ("Foguetes", "Rockets")}
_ITEM_NAMES = {
    "Pistol_Scavenger": ("Pistola improvisada", "Scavenger Pistol"),
    "Pistol_Machine": ("Pistola automatica", "Machine Pistol"),
    "Pistol_CorePistol": ("Pistola", "Pistol"),
    "Pistol_Flintlock": ("Pistola de pederneira", "Flintlock Pistol"),
    "Assault_Flintlock": ("Fuzil de pederneira", "Flintlock Rifle"),
    "Assault_Heavy_Recoil": ("Fuzil pesado", "Heavy Assault Rifle"),
    "Assault_Chrono_Pan_Rifle": ("Fuzil de assalto", "Assault Rifle"),
    "Shotgun_Break_Flintlock": ("Escopeta de pederneira", "Flintlock Shotgun"),
    "Shotgun_Pump_FirePetal": ("Escopeta de bombeamento", "Pump Shotgun"),
    "Shotgun_Auto_Paprika_HS": ("Escopeta automatica", "Auto Shotgun"),
    "Shotgun_Swing": ("Escopeta", "Shotgun"),
    "Delilah_Slingshot_HarmlessThrift": ("Estilingue", "Slingshot"),
    "WharfShaft_Launcher": ("Lancador de foguetes", "Rocket Launcher"),
    "DragonCart_LightningGun": ("Arma de raio", "Lightning Gun"),
    "ZiplineDeployer": ("Tirolesa portatil", "Zipline Deployer"),
    "RelicExtractor_Consumable": ("Extrator de reliquia (evento)", "Relic Extractor (event)"),
    "Paprika_ShieldSmall": ("Mini-escudo", "Small Shield Potion"),
    "Paprika_ShieldPot": ("Pocao de escudo", "Shield Potion"),
    "Paprika_MedBox": ("Maleta medica", "Med Kit"),
    "Paprika_Bandage": ("Bandagem", "Bandage"),
    "Consumable_MeatOnStick": ("Carne no espeto (cura)", "Meat on a Stick (heal)"),
    "Consumable_ShreddingJune": ("Consumivel de cura", "Healing item"),
    "Stimpulse": ("Estimulante", "Stim"),
    "AgileChug": ("Chug Splash", "Chug Splash"),
    "PortaShackGrenade": ("Granada porta-abrigo", "Port-a-Shack Grenade"),
    "TeaCake_TeamHealing": ("Bolo de cura em equipe", "Team Healing Cake"),
    "PurpleStuff": ("Pocao roxa (Slurp)", "Purple potion (Slurp)"),
    "PurpleDrool": ("Pocao roxa", "Purple potion"),
    "SilverBlazer_Mini": ("Pocao (mini)", "Potion (mini)"),
    "GrandmaVibes": ("Item de cura", "Healing item"),
    "GraftedCrunchy": ("Arma", "Weapon"),
    "Keycard": ("Cartao-chave", "Keycard"),
    "BoostSevenSlider": ("Item de mobilidade", "Mobility item"),
    "Apple": ("Maca", "Apple"), "Pepper": ("Pimenta", "Pepper"), "Bush": ("Arbusto (disfarce)", "Bush (disguise)")}


def _pick(table):
    """{chave: (pt, en)} -> {chave: texto no idioma do app}."""
    i = 1 if i18n.LANG == "en" else 0
    return {k: v[i] for k, v in table.items()}


KIND_NAMES, PLAYLIST_NAMES, RARITY = _pick(_KIND), _pick(_PLAYLIST), _pick(_RARITY)
AMMO, ITEM_NAMES = _pick(_AMMO), _pick(_ITEM_NAMES)


def friendly_playlist(p):
    return "-" if not p else PLAYLIST_NAMES.get(p, p.replace("Playlist_", "").replace("_", " "))


def friendly_item(name):
    """Devolve (nome, raridade|None, código da raridade|None), no idioma do app."""
    if not name:
        return "", None, None
    raw = name
    if "AmmoData" in raw or raw.endswith("Rockets"):
        for k, v in AMMO.items():
            if k in raw:
                return v, None, None
        return i18n.t("Municao", "Ammo"), None, None
    core = raw
    for pre in ("WID_", "AGID_", "CID_", "TD_", "G_"):
        if core.startswith(pre):
            core = core[len(pre):]
    code = next((t for t in core.split("_") if t in RARITY), None)
    base = next((v for k, v in ITEM_NAMES.items() if k in core), None)
    if base is None:
        cl = core
        for junk in ("_Athena", "Athena", "_Ore_T03", "_T03", "_HS", "_Alt",
                     "_Mini", "_VR", "_SR", "_UC", "_R", "_C", "_X", "_A"):
            cl = cl.replace(junk, "")
        base = cl.replace("_", " ").strip() or raw
    return base, RARITY.get(code), code


def loot_category(name):
    n = name
    if "AmmoData" in n or n.endswith("Rockets"):
        return "ammo"
    for w in ("Pistol", "Assault", "Shotgun", "Launcher", "Slingshot", "LightningGun", "GraftedCrunchy"):
        if w in n:
            return "weapon"
    for hc in ("Shield", "Bandage", "MedBox", "Stim", "Chug", "MeatOnStick", "Apple",
               "Pepper", "PurpleStuff", "PurpleDrool", "SilverBlazer", "GrandmaVibes",
               "TeaCake", "ShreddingJune"):
        if hc in n:
            return "heal"
    return "util"


# ----------------------------------------------------------------------- #
# Persistencia / parser
# ----------------------------------------------------------------------- #
def load_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    tmp.replace(path)


def parser_command(replay_path, status=False):
    base = [str(PARSER_EXE)] if PARSER_EXE.exists() else ["dotnet", str(PARSER_DLL)]
    if status:
        base.append("--status")
    base.append(str(replay_path))
    return base


def analyze_status(replay_path):
    """Check barato: le so' o cabecalho. 'ready' = partida acabou; 'live'/'incomplete' = ainda nao."""
    try:
        cf = 0x08000000 if os.name == "nt" else 0
        out = subprocess.run(parser_command(replay_path, status=True), capture_output=True,
                             text=True, timeout=20, creationflags=cf)
        line = (out.stdout or "").strip().splitlines()
        return json.loads(line[-1]).get("status", "error") if line else "error"
    except Exception:
        return "error"


def analyze_replay(replay_path):
    try:
        cf = 0x08000000 if os.name == "nt" else 0
        out = subprocess.run(parser_command(replay_path), capture_output=True,
                             text=True, timeout=240, creationflags=cf)
        line = (out.stdout or "").strip().splitlines()
        if not line:
            return {"status": "error", "error": (out.stderr or "sem saida").strip()[:200]}
        return json.loads(line[-1])
    except subprocess.TimeoutExpired:
        return {"status": "error", "error": "timeout"}
    except Exception as e:
        return {"status": "error", "error": str(e)[:200]}


# ----------------------------------------------------------------------- #
# Estatisticas
# ----------------------------------------------------------------------- #
def match_when(m):
    s = m.get("matchStartUtc") or m.get("analyzedAtUtc")
    if not s:
        return datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)


def chest_gaps(m):
    t = sorted(c.get("timeSeconds", 0.0) for c in m.get("chests", []))
    return [round(t[i] - t[i - 1], 1) for i in range(1, len(t))]


# ----------------------------------------------------------------------- #
# Watcher
# ----------------------------------------------------------------------- #
class Watcher(threading.Thread):
    def __init__(self, demos_dir, processed_keys, on_match, on_status):
        super().__init__(daemon=True)
        self.demos_dir = Path(demos_dir)
        self.processed = set(processed_keys)
        self.on_match = on_match
        self.on_status = on_status
        self._stop = threading.Event()
        self._last_size = {}
        self._deferred = {}
        # progresso da 1ª leitura da pasta (None quando não está carregando o histórico)
        # {"done": n, "total": n, "fresh": True se o app nunca tinha lido nenhum replay}
        self.progress = None

    def stop(self):
        self._stop.set()

    def set_demos_dir(self, d):
        self.demos_dir = Path(d)

    @staticmethod
    def file_key(p):
        try:
            st = p.stat()
            return f"{p.name}|{st.st_size}|{int(st.st_mtime)}"
        except OSError:
            return None

    def run(self):
        first = True
        while not self._stop.is_set():
            try:
                self._scan(first)
            except Exception as e:
                self.on_status(i18n.t(f"erro no scan: {e}", f"scan error: {e}"))
            first = False
            self._stop.wait(POLL_SECONDS)

    def _scan(self, first):
        if not self.demos_dir.exists():
            self.on_status(i18n.t("pasta de replays nao encontrada", "replay folder not found"))
            return
        files = sorted(self.demos_dir.glob("*.replay"), key=lambda p: p.stat().st_mtime)
        now = time.time()
        pending = [p for p in files if self.file_key(p) not in self.processed]
        if first and pending:
            self.progress = {"done": 0, "total": len(pending), "fresh": not self.processed}
            self.on_status(i18n.t(f"carregando historico ({len(pending)} replays)...", f"loading history ({len(pending)} replays)..."))
        try:
            self._scan_pending(pending, first, now)
        finally:
            self.progress = None
        self.on_status("")

    def _scan_pending(self, pending, first, now):
        for idx, p in enumerate(pending):
            if self._stop.is_set():
                return
            key = self.file_key(p)
            if key is None:
                continue
            # check barato de cabecalho: a partida ja' acabou (replay finalizado)?
            if analyze_status(p) != "ready":
                continue                       # ainda gravando / incompleto -> espera
            try:
                age = now - p.stat().st_mtime
            except OSError:
                continue
            if age < SETTLE_SECONDS:
                continue                       # recem-finalizado: deixa assentar uns segundos
            if not first:
                self.on_status(i18n.t(f"analisando {p.name} ...", f"analyzing {p.name} ..."))
            res = analyze_replay(p)            # analise pesada (so' quando a partida acabou)
            st = res.get("status")
            if st == "ok":
                self.processed.add(key)
                self.on_match(key, res["match"], not first)
            elif st == "skipped":
                self.processed.add(key)
                self.on_match(key, None, not first)
            # erro transitorio: nao marca; tenta de novo no proximo poll
            if first and pending:
                if self.progress:
                    self.progress["done"] = idx + 1
                self.on_status(i18n.t(f"carregando historico ({idx + 1}/{len(pending)})...", f"loading history ({idx + 1}/{len(pending)})..."))


# ----------------------------------------------------------------------- #
# Monta o payload JSON que a interface consome
# ----------------------------------------------------------------------- #
def build_match(m):
    chests = []
    for c in sorted(m.get("chests", []), key=lambda c: c.get("timeSeconds", 0)):
        loot = []
        for it in c.get("items", []):
            nm, rar, code = friendly_item(it)
            loot.append({"name": nm, "rarity": rar, "rar": code, "cat": loot_category(it)})
        chests.append({"t": round(c.get("timeSeconds", 0), 1),
                       "kind": KIND_NAMES.get(c.get("kind"), c.get("kind")), "kindId": c.get("kind"),
                       "broken": bool(c.get("destroyed")), "loot": loot,
                       "x": c.get("x"), "y": c.get("y")})
    t0 = match_when(m).timestamp()
    t1 = t0 + (m.get("durationSeconds") or 1500)
    mates = []
    for t in m.get("teammates", []):
        mates.append({"name": t.get("playerName", "?"), "total": t.get("chestsTotal", 0),
                      "open": t.get("questChests", 0), "broken": t.get("chestsBroken", 0),
                      "treasures": t.get("treasures", 0), "placement": t.get("placement"),
                      "skin": skin_id(t.get("skin")) or skins.lookup(t.get("playerName"), t0, t1, strict=True),
                      "kills": t.get("kills"), "deaths": t.get("deaths"), "knocks": t.get("knocks")})
    has_kda = m.get("deaths") is not None
    return {
        "id": m.get("sessionId"),
        "when": match_when(m).isoformat(),
        "playlist": friendly_playlist(m.get("playlist")),
        "duration": m.get("durationSeconds"),
        "placement": m.get("placement"),
        "elims": m.get("eliminations"),
        "hasKda": has_kda,
        "kills": m.get("kills") if m.get("kills") is not None else m.get("eliminations"),
        "deaths": m.get("deaths"),
        "assists": m.get("assists"),
        "knocks": m.get("knocks"),
        "revives": m.get("revives"),
        "damage": m.get("damageToPlayers"),
        "players": m.get("totalPlayers"),
        "treasures": len(m.get("treasureFinds", [])),
        "chests": chests,
        "mates": mates,
        "skin": (skin_id(m.get("skin")) or skins.lookup(m.get("playerName"), t0, t1, strict=True)
                 or skins.lookup_local(t0, t1)),
    }


def skin_id(raw):
    """'CID_A_402_Athena_Commando_F_RebirthFresh' / caminho '/Game/.../CID_x.CID_x' -> 'cid_a_402_athena_commando_f_rebirthfresh'."""
    if not raw:
        return None
    s = str(raw).split("/")[-1].split(".")[-1].strip()
    return s.lower() or None


# Transformacao mundo(UE)->mapa(fortnite.gg), derivada por ICP contra os spawns de bau.
# Especifica da versao do mapa; recalibre se a ilha mudar muito.
MAP_TRANSFORM = {
    "px": [-0.00086577, -0.00000059, 130.60104854],   # mapX = a*wx + b*wy + c
    "py": [-0.00000865, 0.00079418, 116.38876604],    # mapY = d*wx + e*wy + f
}


def build_map_data(m):
    """Extrai do br.json do fortnite.gg o que a aba Mapa precisa."""
    sp = (m.get("data", {}).get("spawns", {}) or {}).get("sub", {})
    chests = []

    def col(node):
        if not node:
            return
        for mk in node.get("markers", []) or []:
            for c in mk.get("coords", []) or []:
                chests.append([round(c[0], 1), round(c[1], 1)])
        for _, v in (node.get("sub") or {}).items():
            col(v)
    for key in ("chests", "buried_chests", "rare_chests", "sprite_chests"):
        col(sp.get(key))

    pois = []
    psub = (m.get("data", {}).get("poi", {}) or {}).get("sub", {})
    for key in ("poi", "landmarks"):
        for mk in (psub.get(key) or {}).get("markers", []) or []:
            nm = mk.get("name") or mk.get("text")
            if nm and mk.get("coords"):
                pois.append({"name": nm, "coords": mk["coords"], "land": key == "landmarks"})

    return {"version": m.get("version"), "bounds": m.get("bounds"), "scale": m.get("scale"),
            "storm": m.get("storm"), "chests": chests, "pois": pois, "transform": MAP_TRANSFORM}


def build_payload(matches, status, demos_dir):
    ms = sorted(matches.values(), key=match_when)
    player = next((m.get("playerName") for m in ms if m.get("playerName")), None)
    built = [build_match(m) for m in ms]
    ids = {skins.DEFAULT_SKIN}
    for b in built:
        ids.add(b.get("skin"))
        ids.update(t.get("skin") for t in b["mates"])
    ids.discard(None)
    skins.want(ids)
    return {"player": player, "status": status, "demosDir": str(demos_dir), "lang": i18n.LANG,
            "matches": built, "skinInfo": skins.infos(ids),
            "skinDefault": skins.DEFAULT_SKIN, "skinVersion": skins.version}

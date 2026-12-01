"""
updater.py - atualização automática do Chest HUD pelo GitHub Releases.

- Só funciona na versão instalada (pasta com unins000.exe); rodando do código-fonte fica desligado.
- Ao abrir o app: se existir uma versão mais nova, baixa o instalador e instala sozinho (silencioso).
- Com o app aberto: confere de novo a cada 2 h. Achou versão nova, instala sozinho assim que for seguro
  (a janela do HUD não está na frente e nenhum replay está sendo analisado); até lá a interface mostra
  o botão "Atualizar". O servidor fica ligado mesmo com a janela fechada, então sem isso a pessoa
  só atualizaria depois de reiniciar o PC.
- O instalador fecha o servidor, troca os arquivos e reabre o Chest HUD (parâmetro /UPDATE=1).
"""
import hashlib
import json
import os
import re
import subprocess
import tempfile
import threading
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

import i18n

REPO = "Riicke/chest-hud"
API_URL = f"https://api.github.com/repos/{REPO}/releases/latest"
APP_DIR = Path(__file__).resolve().parent
CHECK_EVERY = 2 * 3600
RETRY_EVERY = 5 * 60     # versão nova esperando um momento seguro pra instalar
UA = "chest-hud-updater"
ASSET_RE = re.compile(r"^ChestHUD_Setup_.*\.exe$", re.I)
# hosts de onde o instalador pode vir (o GitHub redireciona o download para o CDN dele)
ALLOWED_HOSTS = ("github.com", "api.github.com", "objects.githubusercontent.com",
                 "release-assets.githubusercontent.com", "github-releases.githubusercontent.com")
# só para teste: aponta para um "latest.json" local em vez do GitHub
TEST_URL = os.environ.get("CHESTHUD_UPDATE_URL")


def current_version():
    try:
        return (APP_DIR / "version.txt").read_text(encoding="utf-8").strip() or "dev"
    except OSError:
        return "dev"


def installed():
    return (APP_DIR / "unins000.exe").exists()


def _ver(s):
    nums = [int(x) for x in re.findall(r"\d+", s or "")[:3]]
    return tuple(nums + [0] * (3 - len(nums)))


_lock = threading.Lock()
state = {"current": current_version(), "latest": None, "state": "off" if not installed() else "idle",
         "progress": 0, "error": None, "url": f"https://github.com/{REPO}/releases/latest"}
_asset = {}


def public_state():
    with _lock:
        return dict(state)


def _set(**kw):
    with _lock:
        state.update(kw)


def _get(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/vnd.github+json"})
    return urllib.request.urlopen(req, timeout=timeout)


def _host_ok(url):
    if TEST_URL:
        return True
    p = urlparse(url)
    return p.scheme == "https" and (p.hostname or "") in ALLOWED_HOSTS


def check():
    """Consulta a última release. Devolve True se houver versão mais nova com instalador."""
    if not installed():
        return False
    try:
        with _get(TEST_URL or API_URL) as r:
            rel = json.loads(r.read().decode("utf-8"))
        tag = rel.get("tag_name") or ""
        asset = next((a for a in rel.get("assets", []) if ASSET_RE.match(a.get("name", ""))), None)
        newer = _ver(tag) > _ver(state["current"])
        if newer and asset and _host_ok(asset.get("browser_download_url", "")):
            _asset.update(asset)
            _set(latest=tag.lstrip("v"), state="available" if state["state"] in ("idle", "available", "error") else state["state"],
                 url=rel.get("html_url") or state["url"], error=None)
            return True
        _set(latest=tag.lstrip("v") or None)
        return False
    except Exception as e:
        print("[update] erro ao checar:", e)
        return False


def apply():
    """Baixa o instalador da release e roda em modo silencioso. O instalador fecha este servidor."""
    with _lock:
        if state["state"] in ("downloading", "installing") or not _asset:
            return False
        state.update(state="downloading", progress=0, error=None)
    threading.Thread(target=_apply, daemon=True, name="update").start()
    return True


def _apply():
    try:
        url, size = _asset["browser_download_url"], int(_asset.get("size") or 0)
        digest = (_asset.get("digest") or "")           # "sha256:<hex>" (quando o GitHub informa)
        dest = Path(tempfile.mkdtemp(prefix="chesthud-upd-")) / _asset["name"]
        h = hashlib.sha256()
        got = 0
        with _get(url, timeout=60) as r:
            if not _host_ok(r.geturl()):
                raise RuntimeError(i18n.t("download veio de um endereço inesperado", "download came from an unexpected address"))
            with open(dest, "wb") as f:
                while True:
                    chunk = r.read(256 * 1024)
                    if not chunk:
                        break
                    f.write(chunk)
                    h.update(chunk)
                    got += len(chunk)
                    if size:
                        _set(progress=round(got * 100 / size))
        if size and got != size:
            raise RuntimeError(i18n.t("download incompleto", "incomplete download"))
        if digest.startswith("sha256:") and digest[7:].lower() != h.hexdigest():
            raise RuntimeError(i18n.t("o arquivo baixado não confere (sha256)", "the downloaded file does not match (sha256)"))
        _set(state="installing", progress=100)
        print(f"[update] instalando {dest.name}")
        flags = 0x00000008 | 0x00000200 if os.name == "nt" else 0   # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
        subprocess.Popen([str(dest), "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/UPDATE=1"],
                         creationflags=flags, close_fds=True)
    except Exception as e:
        print("[update] falhou:", e)
        _set(state="error", error=str(e)[:160])


def start(can_apply=None):
    """Ao abrir: checa e, se tiver versão nova, já atualiza. Com o app aberto: checa a cada 2 h e instala
    quando can_apply() disser que é um bom momento (sem atrapalhar quem está olhando o HUD)."""
    if not installed():
        return

    def safe():
        try:
            return can_apply is None or bool(can_apply())
        except Exception:
            return False

    def loop():
        time.sleep(3)
        if check():
            apply()
        last = time.time()
        while True:
            time.sleep(RETRY_EVERY)
            if state["state"] in ("downloading", "installing"):
                continue
            if time.time() - last >= CHECK_EVERY:
                last = time.time()
                check()
            if state["state"] == "available" and safe():
                print("[update] versão nova e app ocioso: atualizando")
                apply()

    threading.Thread(target=loop, daemon=True, name="update-check").start()

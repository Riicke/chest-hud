# -*- coding: utf-8 -*-
"""
server.py - servidor local do Chest HUD.
Roda o watcher (via core.py), serve a interface web em web/ e expoe /api/data.
Abre a pagina no navegador padrao. Fora o ranking online (ranking.py, pode desligar),
nenhum dado do jogo sai do seu PC.
"""

import json
import os
import threading
import time
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import core
import i18n
import ranking
import skins
import updater

WEB_DIR = core.APP_DIR / "web"
PORT = 8787
MAP_CACHE = core.DATA_DIR / "map.json"
MAP_URL = "https://fortnite.gg/data/maps/br.json"


BUNDLED_MAP = WEB_DIR / "mapdata.json"
_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
       "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")


def get_map_data():
    """Dados do mapa: cache (1 dia) -> fetch ao vivo do fortnite.gg -> arquivo empacotado.

    O fetch ao vivo pode falhar (Cloudflare), por isso sempre ha' o mapdata.json local.
    """
    try:
        if MAP_CACHE.exists() and time.time() - MAP_CACHE.stat().st_mtime < 86400:
            cached = core.load_json(MAP_CACHE, None)
            if cached and cached.get("bounds"):
                return cached
    except OSError:
        pass
    try:
        req = urllib.request.Request(MAP_URL, headers={
            "User-Agent": _UA, "Accept": "application/json,*/*",
            "Accept-Language": "en-US,en;q=0.9", "Referer": "https://fortnite.gg/"})
        raw = urllib.request.urlopen(req, timeout=12).read()
        data = core.build_map_data(json.loads(raw))
        if data.get("bounds"):
            core.save_json(MAP_CACHE, data)
            return data
    except Exception:
        pass
    # fallback: dados empacotados com o app
    return core.load_json(MAP_CACHE, None) or core.load_json(BUNDLED_MAP, None)

# ----- estado em memoria -----
_lock = threading.Lock()
_config = core.load_json(core.CONFIG_FILE, {})
# Abrir o HUD sozinho quando a partida acaba. Desligado por padrão desde o fim da temporada (dez/2026):
# o app continua lendo as partidas, mas só aparece quando a pessoa abre. Dá pra ligar no sino do topo.
AUTO_OPEN_DEFAULT = False


def _auto_open():
    return bool(_config.get("auto_open", AUTO_OPEN_DEFAULT))
_demos_dir = _config.get("demos_dir", str(core.DEFAULT_DEMOS))
_hist = core.load_json(core.HISTORY_FILE, {"matches": {}, "processed": []})
_matches = _hist.get("matches", {})
_processed = _hist.get("processed", [])
_status = {"text": i18n.t("iniciando...", "starting...")}


def _persist():
    core.save_json(core.HISTORY_FILE, {"matches": _matches, "processed": _processed})


def raise_hud_window():
    """Traz a janela do HUD para o primeiro plano (Windows), furando o bloqueio de foco."""
    if os.name != "nt":
        return
    try:
        import ctypes
        from ctypes import wintypes
        u = ctypes.windll.user32
        found = []

        @ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)
        def cb(hwnd, _):
            if u.IsWindowVisible(hwnd):
                n = u.GetWindowTextLengthW(hwnd)
                if n:
                    buf = ctypes.create_unicode_buffer(n + 1)
                    u.GetWindowTextW(hwnd, buf, n + 1)
                    if "Chest HUD" in buf.value:
                        found.append(hwnd)
            return True

        u.EnumWindows(cb, 0)
        if not found:
            # a pessoa fechou a janela no X do navegador: abre de novo (o servidor continuou vigiando)
            print("[raise] janela do HUD fechada: abrindo de novo")
            open_app_window(f"http://localhost:{PORT}/")
            return

        # Truque: Windows so' deixa trocar o foco se a thread tiver recebido input;
        # um toque no ALT engana esse bloqueio.
        u.keybd_event(0x12, 0, 0, 0)        # ALT down
        u.keybd_event(0x12, 0, 2, 0)        # ALT up
        HWND_TOPMOST, HWND_NOTOPMOST, SWP = -1, -2, 0x0001 | 0x0002  # NOMOVE|NOSIZE
        raised = 0
        for hwnd in found:
            u.ShowWindow(hwnd, 3)            # SW_SHOWMAXIMIZED: abre grande, mesmo se estava minimizado/pequeno
            u.BringWindowToTop(hwnd)
            u.SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP)
            ok = u.SetForegroundWindow(hwnd)
            threading.Timer(1.5, lambda h=hwnd: u.SetWindowPos(h, HWND_NOTOPMOST, 0, 0, 0, 0, SWP)).start()
            if not ok:
                # fallback: pisca a barra de tarefas pra chamar atencao
                class FLASHWINFO(ctypes.Structure):
                    _fields_ = [("cbSize", wintypes.UINT), ("hwnd", wintypes.HWND),
                                ("dwFlags", wintypes.DWORD), ("uCount", wintypes.UINT),
                                ("dwTimeout", wintypes.DWORD)]
                fi = FLASHWINFO(ctypes.sizeof(FLASHWINFO), hwnd, 3, 6, 0)  # FLASHW_ALL
                u.FlashWindowEx(ctypes.byref(fi))
            raised += 1
        print(f"[raise] HUD trazido pra frente ({raised} janela)")
    except Exception as e:
        print("[raise] erro:", e)


def _find_hud_windows():
    import ctypes
    from ctypes import wintypes
    u = ctypes.windll.user32
    found = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _):
        if u.IsWindowVisible(hwnd):
            n = u.GetWindowTextLengthW(hwnd)
            if n:
                buf = ctypes.create_unicode_buffer(n + 1)
                u.GetWindowTextW(hwnd, buf, n + 1)
                if "Chest HUD" in buf.value:
                    found.append(hwnd)
        return True

    u.EnumWindows(cb, 0)
    return u, found


def _hud_in_front():
    """A janela do HUD é a que está em primeiro plano (a pessoa está olhando pra ela)?"""
    if os.name != "nt":
        return False
    u, found = _find_hud_windows()
    return u.GetForegroundWindow() in found


def _can_update_now():
    """Bom momento pra atualizar sozinho: ninguém olhando o HUD e nada sendo analisado."""
    busy = (_watcher.progress is not None or _status.get("upgrading")
            or _status["text"].startswith(i18n.t("analisando", "analyzing")))
    return not busy and not _hud_in_front()


GAME_EXE_PREFIX = ("fortniteclient-win64-shipping",)   # FortniteClient-Win64-Shipping(.exe / _EAC / _BE)


def _exe_of(hwnd):
    """Nome do executavel dono da janela (minusculo) ou ''."""
    import ctypes
    from ctypes import wintypes
    u, k = ctypes.windll.user32, ctypes.windll.kernel32
    pid = wintypes.DWORD()
    u.GetWindowThreadProcessId(wintypes.HWND(hwnd), ctypes.byref(pid))
    k.OpenProcess.restype = wintypes.HANDLE
    h = k.OpenProcess(0x1000, False, pid.value)            # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(520)
        n = wintypes.DWORD(520)
        if k.QueryFullProcessImageNameW(wintypes.HANDLE(h), 0, buf, ctypes.byref(n)):
            return os.path.basename(buf.value).lower()
        return ""
    finally:
        k.CloseHandle(wintypes.HANDLE(h))


def _find_window_by_exe(prefixes):
    """Primeira janela visivel (com titulo) cujo .exe comeca com um dos prefixos."""
    import ctypes
    from ctypes import wintypes
    u = ctypes.windll.user32
    hits = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _):
        if u.IsWindowVisible(hwnd) and u.GetWindowTextLengthW(hwnd) and u.GetWindow(hwnd, 4) == 0:  # sem dono
            if _exe_of(hwnd).startswith(prefixes):
                hits.append(hwnd)
        return True

    u.EnumWindows(cb, 0)
    return hits[0] if hits else None


def _force_foreground(hwnd):
    """Traz uma janela pra frente mesmo com o bloqueio de foco do Windows."""
    import ctypes
    from ctypes import wintypes
    u, k = ctypes.windll.user32, ctypes.windll.kernel32
    if u.IsIconic(hwnd):
        u.ShowWindow(hwnd, 9)                                   # SW_RESTORE
    fg = u.GetForegroundWindow()
    fg_tid = u.GetWindowThreadProcessId(fg, None) if fg else 0
    me_tid = k.GetCurrentThreadId()
    attached = bool(fg_tid and fg_tid != me_tid and u.AttachThreadInput(me_tid, fg_tid, True))
    try:
        u.keybd_event(0x12, 0, 0, 0)                            # ALT (fura o bloqueio de foco)
        u.keybd_event(0x12, 0, 2, 0)
        u.BringWindowToTop(hwnd)
        u.SetForegroundWindow(hwnd)
        u.SetActiveWindow(hwnd)
    finally:
        if attached:
            u.AttachThreadInput(me_tid, fg_tid, False)
    return u.GetForegroundWindow() == hwnd


def control_window(action, game_prefixes=GAME_EXE_PREFIX):
    """Minimiza ou fecha o HUD (controle) e devolve o foco pro Fortnite."""
    if os.name != "nt":
        return {"ok": False}
    try:
        u, found = _find_hud_windows()
        game = _find_window_by_exe(game_prefixes)
        for hwnd in found:
            if action == "minimize":
                # sem o jogo aberto: minimiza normal; com o jogo: minimiza SEM ativar a barra de tarefas
                u.ShowWindow(hwnd, 7 if game else 6)            # SW_SHOWMINNOACTIVE / SW_MINIMIZE
            elif action == "close":
                u.PostMessageW(hwnd, 0x0010, 0, 0)              # WM_CLOSE
        focused = _force_foreground(game) if game else False
        print(f"[janela] {action}: hud={len(found)} jogo={'sim' if game else 'nao'} foco_no_jogo={focused}")
        return {"ok": bool(found), "game": bool(game), "focused": focused}
    except Exception as e:
        print("[janela] erro:", e)
        return {"ok": False}


def _quit():
    print("[quit] fechando o Chest HUD")
    time.sleep(0.4)                     # deixa a resposta chegar na página
    try:
        _watcher.stop()
        with _lock:
            _persist()
    except Exception as e:
        print("[quit] erro salvando:", e)
    try:
        if os.name == "nt":
            u, found = _find_hud_windows()
            for hwnd in found:
                u.PostMessageW(hwnd, 0x0010, 0, 0)      # WM_CLOSE
    except Exception:
        pass
    time.sleep(0.3)
    os._exit(0)


def _on_match(key, match, live=False):
    with _lock:
        if match is not None:
            _matches[match.get("sessionId") or key] = match
        if key not in _processed:
            _processed.append(key)
        _persist()
        _status["text"] = _watching_text()
    if live and match is not None:
        print(f"[match] partida nova: {len(match.get('chests', []))} baus")
        try:
            skins.refresh()      # pega os trajes desta partida no log
        except Exception:
            pass
        ranking.kick()       # manda a partida nova pro ranking
        if _auto_open():
            raise_hud_window()


def _watching_text():
    name = next((m.get("playerName") for m in _matches.values() if m.get("playerName")), "?")
    return i18n.t(f"vigiando - {len(_matches)} partidas - jogador: {name}",
                  f"watching - {len(_matches)} matches - player: {name}")


def _snapshot():
    with _lock:
        return list(_matches.values())


_rev = {"n": 0}   # muda quando partidas antigas sao atualizadas (a interface re-renderiza)


def _upgrade_history():
    """Re-analisa uma vez as partidas antigas (sem KDA / skins) com o parser novo, em segundo plano."""
    time.sleep(5)
    with _lock:
        old = [(k, m) for k, m in _matches.items()
               if m.get("deaths") is None and not m.get("upgraded") and m.get("replayFile")]
        old.sort(key=lambda km: core.match_when(km[1]), reverse=True)   # mais recentes primeiro
        todo = [(k, m.get("replayFile")) for k, m in old]
    if not todo:
        return
    print(f"[upgrade] atualizando {len(todo)} partidas antigas (KDA + skins)")
    _status["upgrading"] = True
    for i, (key, fname) in enumerate(todo):
        p = core.Path(_demos_dir) / fname
        if not p.exists():
            continue
        _status["text"] = i18n.t(f"atualizando KDA e skins ({i + 1}/{len(todo)})...",
                                 f"updating KDA and skins ({i + 1}/{len(todo)})...")
        res = core.analyze_replay(p)
        if res.get("status") == "ok" and res.get("match"):
            nm = res["match"]
            nm["upgraded"] = 1
            with _lock:
                _matches.pop(key, None)
                _matches[nm.get("sessionId") or key] = nm
                _rev["n"] += 1
                if i % 5 == 4:
                    _persist()
    with _lock:
        _persist()
    _status["upgrading"] = False
    _status["text"] = i18n.t("vigiando", "watching")
    _on_status("")
    print("[upgrade] concluido")


def _on_status(text):
    if _status.get("upgrading") and not text:
        return
    if text:
        _status["text"] = text
    elif not _status["text"].startswith(i18n.t("vigiando -", "watching -")):
        _status["text"] = _watching_text()


_watcher = core.Watcher(_demos_dir, _processed, _on_match, _on_status)


CT = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
      ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
      ".ico": "image/x-icon", ".ttf": "font/ttf"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8", cache="no-store"):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/data":
            with _lock:
                payload = core.build_payload(_matches, _status["text"], _demos_dir)
                payload["rev"] = _rev["n"]
            prog = _watcher.progress
            payload["loading"] = dict(prog) if prog else None   # 1ª leitura da pasta em andamento
            payload["version"] = updater.state["current"]
            payload["update"] = updater.public_state()
            payload["autoOpen"] = _auto_open()
            # estado da pasta de replays (a tela de tutorial usa isso quando ainda não há partidas)
            try:
                d = core.Path(_demos_dir)
                payload["demosExists"] = d.is_dir()
                payload["replayCount"] = sum(1 for _ in d.glob("*.replay")) if d.is_dir() else 0
            except Exception:
                payload["demosExists"], payload["replayCount"] = False, 0
            self._send(200, json.dumps(payload, ensure_ascii=False))
            return
        if path.startswith("/skin/"):
            # /skin/<id>/<featured|icon|smallicon>.png
            parts = path.split("/")
            if len(parts) == 4 and parts[3].endswith(".png"):
                p = skins.image_path(parts[2], parts[3][:-4])
                if p:
                    self._send(200, p.read_bytes(), "image/png", "max-age=604800")
                    return
            self._send(404, "sem imagem", "text/plain; charset=utf-8")
            return
        if path == "/api/ranking":
            q = parse_qs(urlparse(self.path).query)
            mode = (q.get("mode") or ["all"])[0]
            period = (q.get("period") or ["30d"])[0]
            if q.get("fresh"):
                ranking.sync_now()          # abriu a aba: envia o pendente e busca de novo
            out = {"state": ranking.public_state(), "ranking": None, "error": None, "skinInfo": {}}
            try:
                out["ranking"] = ranking.get(mode, period)
                ids = {r.get("skin") for r in out["ranking"]["rows"]} - {None}
                skins.want(ids)
                out["skinInfo"] = skins.infos(ids)
            except Exception as e:
                out["error"] = str(e)[:200] or i18n.t("sem conexão", "no connection")
            self._send(200, json.dumps(out, ensure_ascii=False))
            return
        if path == "/lang.js":
            self._send(200, f'window.LANG = "{i18n.LANG}";', "text/javascript; charset=utf-8")
            return
        if path == "/api/map":
            data = get_map_data()
            self._send(200 if data else 503, json.dumps(data or {"error": "mapa indisponivel"}, ensure_ascii=False))
            return
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        f = (WEB_DIR / rel).resolve()
        if not str(f).startswith(str(WEB_DIR.resolve())) or not f.is_file():
            self._send(404, "nao encontrado", "text/plain; charset=utf-8")
            return
        ctype = CT.get(f.suffix.lower(), "application/octet-stream")
        # imagens fixas (ícones/tesouros) podem ficar em cache; html/js/css sempre frescos
        cache = "max-age=86400" if rel.startswith("img/") else "no-store"
        self._send(200, f.read_bytes(), ctype, cache)

    def do_POST(self):
        global _demos_dir
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b"{}"
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            data = {}
        if path == "/api/update":
            ok = updater.apply()
            self._send(200, json.dumps({"ok": ok, "update": updater.public_state()}))
            return
        if path == "/api/ranking":
            self._send(200, json.dumps(ranking.set_enabled(bool(data.get("enabled")))))
            return
        if path == "/api/settings":
            if "autoOpen" in data:
                _config["auto_open"] = bool(data.get("autoOpen"))
                core.save_json(core.CONFIG_FILE, _config)
            self._send(200, json.dumps({"ok": True, "autoOpen": _auto_open()}))
            return
        if path == "/api/quit":
            # "Fechar de vez": fecha a janela do HUD e encerra o servidor (o próximo clique no ícone abre tudo de novo)
            self._send(200, json.dumps({"ok": True}))
            threading.Thread(target=_quit, daemon=True).start()
            return
        if path == "/api/window":
            self._send(200, json.dumps(control_window(data.get("action", ""))))
            return
        if path == "/api/folder":
            newdir = (data.get("path") or "").strip()
            if newdir:
                _demos_dir = newdir
                _config["demos_dir"] = newdir
                core.save_json(core.CONFIG_FILE, _config)
                _watcher.set_demos_dir(newdir)
                _status["text"] = i18n.t("pasta alterada", "folder changed")
            self._send(200, json.dumps({"ok": True, "demosDir": str(_demos_dir)}))
            return
        self._send(404, "nao encontrado", "text/plain; charset=utf-8")


def open_app_window(url):
    """Abre como janela de app dedicada (Chrome/Edge --app): cara de programa e titulo fixo."""
    import shutil
    import subprocess
    pf = os.environ.get("ProgramFiles", r"C:\Program Files")
    pf86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
    lad = os.environ.get("LOCALAPPDATA", "")
    cands = [shutil.which("chrome.exe"), shutil.which("msedge.exe"),
             pf + r"\Google\Chrome\Application\chrome.exe",
             pf86 + r"\Google\Chrome\Application\chrome.exe",
             (lad + r"\Google\Chrome\Application\chrome.exe") if lad else None,
             pf86 + r"\Microsoft\Edge\Application\msedge.exe",
             pf + r"\Microsoft\Edge\Application\msedge.exe"]
    for exe in cands:
        if exe and os.path.exists(exe):
            try:
                subprocess.Popen([exe, f"--app={url}", "--new-window", "--start-maximized"])
                return
            except Exception:
                pass
    webbrowser.open(url)   # fallback: navegador padrao em aba normal


def main(open_browser=True):
    skins.start()
    _watcher.start()
    updater.start(_can_update_now)   # versão instalada: atualiza sozinho pelo GitHub Releases
    ranking.start(_snapshot) # ranking online de média de baús
    threading.Thread(target=_upgrade_history, daemon=True, name="upgrade").start()
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = f"http://localhost:{PORT}/"
    print(f"Chest HUD em {url}")
    if open_browser:
        threading.Timer(0.6, lambda: open_app_window(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        _watcher.stop()


if __name__ == "__main__":
    import sys
    main(open_browser="--no-browser" not in sys.argv)

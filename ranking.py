# -*- coding: utf-8 -*-
"""
ranking.py - ranking online de média de baús por partida.

O que sai do PC (só se "Participar do ranking" estiver ligado, o padrão):
  nick, skin, e de cada partida: horário, duração, modo, colocação, abates e o horário de cada baú.
O ID da conta Epic nunca é enviado: vai só um hash dele (pid), que não dá pra reverter.

"Primeiro a chegar fica com a conta": esta instalação cria uma chave secreta (DATA_DIR/ranking.json)
e o servidor só aceita partidas desta conta vindas dela.
"""

import hashlib
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.request

import core
import i18n

BASE = os.environ.get("CHESTHUD_RANKING_URL", "https://srv1577292.hstgr.cloud/chest-hud/api/v1")
STATE_FILE = core.DATA_DIR / "ranking.json"
UA = "chest-hud-ranking"
BATCH = 50
CACHE_SECONDS = 60

_lock = threading.Lock()
_wake = threading.Event()
_state = core.load_json(STATE_FILE, {})
_state.setdefault("key", secrets.token_urlsafe(32))
_state.setdefault("enabled", True)
_state.setdefault("sent", [])          # "pid|sessionId" já aceitos (ou recusados de vez) pelo servidor
# v2 manda os abates: reenvia tudo uma vez (o servidor só completa os abates das partidas que já tem)
if _state.get("v", 1) < 2:
    _state["sent"], _state["v"] = [], 2
_sent = set(_state["sent"])
status = {"state": "idle", "pending": 0, "error": None, "blocked": []}
_get_matches = None
_cache = {}


def _save():
    with _lock:
        _state["sent"] = sorted(_sent)
        core.save_json(STATE_FILE, _state)


def pid_of(epic_id):
    return hashlib.sha256(("chesthud:" + epic_id.lower()).encode()).hexdigest()


def mode_of(playlist):
    p = (playlist or "").lower()
    for k, v in (("solo", "solo"), ("duo", "duo"), ("trio", "trio"), ("squad", "squad"), ("quad", "squad")):
        if k in p:
            return v
    return "other"


# mensagens do servidor do ranking (ele responde em português) -> inglês
_EN_ERRORS = {
    "conta invalida": "invalid account", "lote invalido": "invalid batch", "nick invalido": "invalid nickname",
    "muitas contas novas deste IP": "too many new accounts from this IP",
    "conta registrada por outra instalacao": "account registered by another installation",
    "conta bloqueada": "account blocked", "muitas leituras": "too many requests",
    "filtro invalido": "invalid filter", "nao encontrado": "not found",
    "muitos envios, tente mais tarde": "too many uploads, try again later",
    "tamanho invalido": "invalid size", "json invalido": "invalid json", "erro interno": "server error",
    "sem conexão": "no connection", "sem conexão com o ranking": "can't reach the ranking",
}


def _err(msg):
    return _EN_ERRORS.get(msg, msg) if i18n.LANG == "en" else msg


def _http(method, path, body=None, timeout=15):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"User-Agent": UA, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {"error": f"HTTP {e.code}"}


def _pending():
    """Partidas ainda não enviadas, agrupadas por conta: {pid: (nome, skin, [partidas])}."""
    groups = {}
    for m in sorted(_get_matches(), key=core.match_when):
        epic = m.get("epicId")
        sid = m.get("sessionId")
        if not epic or not sid or not m.get("playerName") or (m.get("durationSeconds") or 0) < 60:
            continue
        pid = pid_of(epic)
        if f"{pid}|{sid}" in _sent:
            continue
        g = groups.setdefault(pid, [m.get("playerName"), None, []])
        g[0] = m.get("playerName")                 # nick mais recente
        g[1] = core.skin_id(m.get("skin")) or g[1]
        g[2].append({
            "id": sid,
            "ts": int(core.match_when(m).timestamp()),
            "dur": int(m.get("durationSeconds")),
            "mode": mode_of(m.get("playlist")),
            "playlist": m.get("playlist"),
            "placement": m.get("placement"),
            "kills": m.get("kills") if m.get("kills") is not None else m.get("eliminations"),
            "times": [round(c.get("timeSeconds", 0), 1)
                      for c in sorted(m.get("chests", []), key=lambda c: c.get("timeSeconds", 0))],
        })
    return groups


def my_pids():
    return {pid_of(m["epicId"]) for m in _get_matches() if m.get("epicId")}


def _sync():
    groups = _pending()
    status["pending"] = sum(len(g[2]) for pid, g in groups.items() if pid not in status["blocked"])
    if not status["pending"]:
        status["state"] = "ok"
        return True
    status["state"] = "syncing"
    for pid, (name, skin, ms) in groups.items():
        if pid in status["blocked"]:
            continue
        for i in range(0, len(ms), BATCH):
            chunk = ms[i:i + BATCH]
            code, res = _http("POST", "/matches", {"pid": pid, "key": _state["key"], "name": name,
                                                  "skin": skin, "matches": chunk})
            if code == 403:
                status["blocked"].append(pid)
                status["error"] = _err(res.get("error") or "conta bloqueada")
                break
            if code != 200:
                status["error"] = _err(res.get("error") or f"HTTP {code}")
                status["state"] = "error"
                return False
            done = set(res.get("accepted", [])) | set(res.get("duplicate", [])) | set(res.get("rejected", {}))
            _sent.update(f"{pid}|{s}" for s in done)
            status["pending"] -= len(chunk)
            _save()
    _cache.clear()
    status["state"] = "ok" if not status["blocked"] else "error"
    if not status["blocked"]:
        status["error"] = None
    return True


def _worker():
    time.sleep(15)                   # deixa o app abrir e ler os replays primeiro
    while True:
        wait = 1800
        if _state.get("enabled", True):
            try:
                with _sync_lock:
                    ok = _sync()
                wait = 1800 if ok else 300        # erro de rede: tenta de novo em 5 min
            except Exception as e:
                status["state"], status["error"] = "error", _err("sem conexão com o ranking")
                print("[ranking]", e)
                wait = 300
        else:
            status["state"] = "off"
        _wake.wait(wait)
        _wake.clear()


_sync_lock = threading.Lock()


def sync_now():
    """Aba Ranking aberta: manda já o que estiver pendente e esquece o cache, pra mostrar o ranking atualizado."""
    _cache.clear()
    if not _get_matches or not _state.get("enabled", True):
        return
    with _sync_lock:                       # não roda junto com o envio de fundo
        try:
            _sync()
        except Exception as e:
            status["state"], status["error"] = "error", _err("sem conexão com o ranking")
            print("[ranking]", e)


def kick():
    """Partida nova: envia logo (o servidor tem limite de envios, então nada de ficar insistindo)."""
    _wake.set()


def start(get_matches):
    global _get_matches
    _get_matches = get_matches
    _save()
    threading.Thread(target=_worker, daemon=True, name="ranking").start()


def public_state():
    return {"enabled": _state.get("enabled", True), "state": status["state"],
            "pending": status["pending"], "error": status["error"]}


def set_enabled(on):
    """Desligar tira a pessoa do ranking (apaga as partidas dela no servidor)."""
    _state["enabled"] = bool(on)
    errors = []
    if not on:
        for pid in my_pids():
            try:
                code, res = _http("POST", "/leave", {"pid": pid, "key": _state["key"]})
                if code != 200:
                    errors.append(_err(res.get("error") or f"HTTP {code}"))
            except Exception:
                errors.append(_err("sem conexão"))
        if not errors:
            _sent.clear()          # se religar, envia tudo de novo
        status["state"] = "off"
    else:
        status["blocked"].clear()
        status["error"] = None
        _wake.set()
    _save()
    _cache.clear()
    return {"ok": not errors, "error": errors[0] if errors else None}


def get(mode, period):
    """Ranking do servidor (cache de 1 min) + qual linha é você."""
    mine = sorted(my_pids())
    k = (mode, period)
    hit = _cache.get(k)
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return hit[1]
    # a conta "principal" é a da partida mais recente
    last = next((m for m in sorted(_get_matches(), key=core.match_when, reverse=True) if m.get("epicId")), None)
    me = pid_of(last["epicId"]) if last else (mine[0] if mine else "")
    code, res = _http("GET", f"/ranking?mode={mode}&period={period}&me={me}", timeout=10)
    if code != 200:
        raise RuntimeError(_err(res.get("error") or f"HTTP {code}"))
    _cache[k] = (time.time(), res)
    return res

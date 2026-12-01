# -*- coding: utf-8 -*-
"""
Administração do ranking. Na VPS:

  docker exec chest-ranking python admin.py top [modo] [periodo]   # ranking como o app vê
  docker exec chest-ranking python admin.py find <parte do nick>   # acha a conta (pid)
  docker exec chest-ranking python admin.py ban <pid ou início>    # tira do ranking e bloqueia
  docker exec chest-ranking python admin.py unban <pid ou início>
  docker exec chest-ranking python admin.py delete <pid ou início> # apaga conta e partidas
  docker exec chest-ranking python admin.py stats
"""
import sys
import time

import app


def resolve(c, prefix):
    rows = c.execute("SELECT pid, name FROM players WHERE pid LIKE ?", (prefix + "%",)).fetchall()
    if len(rows) != 1:
        sys.exit(f"{len(rows)} contas com esse início de pid; use mais caracteres")
    return rows[0]


def main(a):
    c = app.db()
    cmd = a[0] if a else "stats"
    if cmd == "top":
        mode = a[1] if len(a) > 1 else "all"
        period = a[2] if len(a) > 2 else "30d"
        r = app.compute(mode, period)
        for x in r["ranked"][:50]:
            print(f"{x['rank']:>4}  {x['avg']:>6.2f}  {x['n']:>4} partidas  {x['name']:<24} {x['pid'][:16]}")
        print(f"{len(r['ranked'])} no ranking, {r['players']} contas com partidas")
    elif cmd == "find":
        for pid, name, banned, n in c.execute(
                "SELECT p.pid, p.name, p.banned, (SELECT COUNT(*) FROM matches m WHERE m.pid=p.pid) "
                "FROM players p WHERE name LIKE ?", ("%" + a[1] + "%",)):
            print(f"{pid}  {name:<24} {n:>4} partidas {'BANIDO' if banned else ''}")
    elif cmd in ("ban", "unban"):
        pid, name = resolve(c, a[1])
        c.execute("UPDATE players SET banned=? WHERE pid=?", (1 if cmd == "ban" else 0, pid))
        c.commit()
        print(f"{name}: {'banido' if cmd == 'ban' else 'desbanido'} (some/volta em até 1 minuto)")
    elif cmd == "delete":
        pid, name = resolve(c, a[1])
        c.execute("DELETE FROM matches WHERE pid=?", (pid,))
        c.execute("DELETE FROM players WHERE pid=?", (pid,))
        c.commit()
        print(f"{name}: apagado")
    elif cmd == "stats":
        p = c.execute("SELECT COUNT(*), SUM(banned) FROM players").fetchone()
        m = c.execute("SELECT COUNT(*), MAX(added) FROM matches").fetchone()
        day = c.execute("SELECT COUNT(*) FROM matches WHERE added>=?", (int(time.time()) - 86400,)).fetchone()[0]
        print(f"contas: {p[0]} (banidas: {p[1] or 0})  partidas: {m[0]}  nas últimas 24h: {day}")
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])

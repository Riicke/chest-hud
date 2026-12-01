# -*- coding: utf-8 -*-
"""
i18n.py - idioma do Chest HUD: português ou inglês, pelo idioma do Windows.

Windows em português (Brasil ou Portugal) -> "pt"; qualquer outro idioma -> "en".
Dá pra forçar com a variável de ambiente CHESTHUD_LANG=pt|en (útil pra testar).
"""

import os

SUPPORTED = ("pt", "en")


def _windows_lang():
    try:
        import ctypes
        lid = ctypes.windll.kernel32.GetUserDefaultUILanguage()
        return "pt" if (lid & 0x3FF) == 0x16 else "en"    # 0x16 = LANG_PORTUGUESE
    except Exception:
        return "pt"


def detect():
    forced = (os.environ.get("CHESTHUD_LANG") or "").strip().lower()[:2]
    return forced if forced in SUPPORTED else _windows_lang()


LANG = detect()


def t(pt, en):
    """Escolhe o texto do idioma atual."""
    return en if LANG == "en" else pt

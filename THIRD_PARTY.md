# Código e arquivos de terceiros

## Código

- **chest-tracker** — https://github.com/thedackss/chest-tracker — MIT, Copyright (c) 2026 thedackss.
  Copiado em `third_party/chest-tracker/` (só `lib/` e `src/ChestTracker.Engine/`) com ajustes do
  Chest HUD para KDA, skins e colegas de esquadrão. O diff em relação ao original está em
  `third_party/chest-tracker/chest-hud-changes.patch`. O chest-tracker, por sua vez, usa:
  - **Fortnite-ChestCounter** — https://github.com/LED-N/Fortnite-ChestCounter — MIT, Copyright (c) 2026 LED-N.
  - **FortniteReplayDecompressor** — https://github.com/Shiqan/FortniteReplayDecompressor — MIT,
    Copyright (c) 2020-2026 Shiqan (`lib/FortniteReplayReader`, `lib/Unreal.Core`, `lib/Unreal.Encryption`).

  Os textos completos estão em `third_party/chest-tracker/LICENSE`,
  `third_party/chest-tracker/THIRD_PARTY_NOTICES.md` e `third_party/chest-tracker/lib/`.

- **Python** (cópia embutida no instalador) — https://www.python.org — PSF License
  (o texto vai junto, em `python/LICENSE.txt`).
- **.NET** (embutido no `ChestJson.exe`) — https://dotnet.microsoft.com — MIT.

## Fontes e imagens

- **Anton** (fonte) — SIL Open Font License 1.1, texto em `web/fonts/OFL.txt`.
- Mapa (`web/mapimg.webp`, `web/mapdata.json`), ícones de baú e imagens dos tesouros do evento:
  [fortnite.gg](https://fortnite.gg). Imagens das skins: [fortnite-api.com](https://fortnite-api.com),
  baixadas na hora pelo app.
- Fortnite, suas imagens, skins e itens são marcas e propriedade da Epic Games, Inc.
  Este projeto não é afiliado nem endossado pela Epic Games.

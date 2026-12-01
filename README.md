# Chest HUD — Fortnite

Desenvolvido por [@hen.riicke](https://www.instagram.com/hen.riicke/)

Painel gratuito que lê os **replays** do Fortnite no seu PC e mostra, assim que a partida
termina, quantos baús você abriu e quebrou, o tempo entre eles, o K/D/A, o esquadrão, o mapa
de loot e a sua evolução partida a partida.

- **Partidas**: o "lobby" da partida com você e o esquadrão, colocação, baús, K/D/A, dano,
  linha do tempo dos baús e loot. Setas ◀ ▶ (ou LT/RT no controle) para ver qualquer partida,
  e um histórico clicável com todas.
- **Mapa**: onde ficam os baús e onde você abriu cada um.
- **Carreira**: totais, médias, vitórias, K/D e o armário com as skins que você usou.
- **Tesouro**: chances reais do evento Caça ao Tesouro com base nos baús que você abriu.
- Funciona com **controle** (LB/RB abas, LT/RT partidas, A ação, B minimizar, Y fechar). As dicas
  de controle somem quando você usa mouse ou teclado, igual no jogo.
- Quando a partida acaba, a janela abre sozinha, maximizada, por cima do jogo.

Nada sai do seu PC: o app só lê os arquivos de replay e o log do Fortnite. Ele baixa da
internet apenas imagens das skins ([fortnite-api.com](https://fortnite-api.com)) e o mapa
([fortnite.gg](https://fortnite.gg)). Não mexe nos arquivos do jogo e não pede login.

## Instalar

1. Baixe o **`ChestHUD_Setup_x.y.z.exe`** na página de [Releases](https://github.com/Riicke/chest-hud/releases/latest).
2. Abra o instalador. O Windows vai mostrar um aviso azul — veja abaixo.
3. No fim, o Chest HUD abre sozinho. Deixe ele aberto enquanto joga.

Não precisa instalar Python nem .NET: vai tudo dentro do instalador (~40 MB).

**Atualizações são automáticas** (a partir da 1.0.1): ao abrir, o Chest HUD confere a última
versão aqui no GitHub e, se tiver uma nova, baixa e instala sozinho em poucos segundos. Com o
app aberto, ele confere de novo a cada 6 horas e mostra o botão **ATUALIZAR** no topo.
Requer Windows 10/11 64 bits e Chrome ou Edge (o Edge já vem no Windows).

### "O Windows protegeu o computador" — é vírus?

Não. O Windows mostra esse aviso para **todo programa novo sem certificado digital pago**
(por isso aparece "Editor desconhecido"). O código inteiro está aqui no GitHub para quem
quiser conferir.

![Clique em "Mais informações" e depois em "Executar assim mesmo"](docs/smartscreen.png)

## Ligar os replays no Fortnite

Os replays vêm desligados. Se a pasta estiver vazia, o próprio Chest HUD mostra este passo a passo:

![Tutorial: Configurações → Jogo → Replays → Gravar replays de Battle Royale](docs/tutorial.png)

**Configurações → aba Jogo → Replays → ative "Gravar replays de Battle Royale"** e deixe os de
times grandes e do Criativo desligados. O Fortnite não tem opção de qualidade de replay; gravar
só o Battle Royale é o que deixa a pasta leve (cada partida tem de 15 a 25 MB e o jogo guarda só
as últimas 100).

## Para desenvolvedores

| Pasta / arquivo | O quê |
|---|---|
| `server.py` | Servidor local (porta 8787): vigia a pasta de replays, serve `web/` e a API `/api/data`. |
| `core.py` | Leitura dos replays (via parser), histórico, estatísticas, traduções. |
| `skins.py` | Descobre a skin de cada jogador pelo log do Fortnite e baixa as imagens. |
| `updater.py` | Atualização automática pelas Releases do GitHub. |
| `web/` | A interface (HTML/CSS/JS puro). |
| `parser/ChestJson/` | Programa C# (.NET 8) que lê um replay e devolve o JSON da partida. |
| `third_party/chest-tracker/` | Motor de leitura de replays do [chest-tracker](https://github.com/thedackss/chest-tracker) (MIT), com os ajustes do Chest HUD (KDA, skins, colegas). |
| `launcher/` | `Chest HUD.exe`: liga o servidor e abre a janela. |
| `installer/` | Script do Inno Setup e `make.ps1`, que monta tudo e gera o instalador. |

Histórico e configurações ficam em `%APPDATA%\chest-hud`.

**Rodar do código:** precisa de Python 3.14 e do .NET 8 SDK.

```powershell
dotnet build parser\ChestJson -c Release
py server.py
```

**Gerar o instalador:** precisa também do [Inno Setup 6](https://jrsoftware.org/isinfo.php).
O script usa o Python de `C:\Python314` para montar uma cópia embutida.

```powershell
powershell -ExecutionPolicy Bypass -File installer\make.ps1 -Version 1.0.0
```

Abra `http://127.0.0.1:8787/?tutorial` para ver a tela de tutorial mesmo tendo partidas.

**Publicar uma atualização** (os apps instalados pegam sozinhos): gere o instalador com a versão
nova e crie uma release com a tag `vX.Y.Z` e o arquivo `ChestHUD_Setup_X.Y.Z.exe` anexado.

```powershell
powershell -ExecutionPolicy Bypass -File installer\make.ps1 -Version 1.0.2
gh release create v1.0.2 build\installer\ChestHUD_Setup_1.0.2.exe --title "Chest HUD 1.0.2" --notes "O que mudou"
```

O atualizador (`updater.py`) só roda na versão instalada; rodando do código-fonte ele fica desligado.

## Créditos e licença

Código sob a licença [MIT](LICENSE). Código e arquivos de terceiros estão listados em
[THIRD_PARTY.md](THIRD_PARTY.md).

Projeto de fã, sem vínculo com a Epic Games. Fortnite e as imagens do jogo são marcas e
propriedade da Epic Games, Inc.

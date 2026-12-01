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
- **Ranking**: ranking online de **média de baús por partida** entre todos os jogadores do Chest HUD,
  por modo (solo, dupla, trio, quarteto) e período (30 dias ou geral). Você entra sozinho, pelo nick
  do jogo, depois de 10 partidas. O Top 100 mostra também abates por partida e dá para buscar
  jogador e ordenar por qualquer coluna.
- **Tesouro**: chances reais do evento Caça ao Tesouro com base nos baús que você abriu.
- Funciona com **controle** (LB/RB abas, LT/RT partidas, A ação, B minimizar, Y fechar). As dicas
  de controle somem quando você usa mouse ou teclado, igual no jogo.
- Quando a partida acaba, a janela abre sozinha, maximizada, por cima do jogo.
- Em **português ou inglês**, conforme o idioma do Windows (instalador incluído).

O app só lê os arquivos de replay e o log do Fortnite. Não mexe nos arquivos do jogo e não pede login.
Da internet ele baixa as imagens das skins ([fortnite-api.com](https://fortnite-api.com)) e o mapa
([fortnite.gg](https://fortnite.gg)). Para o **ranking**, envia o seu nick, a skin e, de cada partida,
horário, duração, modo, colocação, abates e o momento de cada baú — nada além disso. O ID da conta Epic não
sai do PC (vai só um código derivado dele). Dá para sair do ranking na própria aba, e suas partidas
são apagadas de lá.

## Instalar

1. Baixe o **`ChestHUD_Setup_x.y.z.exe`** na página de [Releases](https://github.com/Riicke/chest-hud/releases/latest).
2. Abra o instalador. O Windows vai mostrar um aviso azul — veja abaixo.
3. No fim, o Chest HUD abre sozinho. Deixe ele aberto enquanto joga.

Não precisa instalar Python nem .NET: vai tudo dentro do instalador (~40 MB).

**Atualizações são automáticas** (a partir da 1.0.1): ao abrir, o Chest HUD confere a última
versão aqui no GitHub e, se tiver uma nova, baixa e instala sozinho em poucos segundos. Com o
app aberto, ele confere de novo a cada 2 horas e instala sozinho quando você não está olhando o HUD
(por exemplo, durante a partida); até lá aparece o botão **ATUALIZAR** no topo.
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
| `ranking.py` | Envia as partidas para o ranking online e busca o ranking. |
| `i18n.py`, `web/i18n.js` | Idioma (pt/en) pelo idioma do Windows; textos em inglês da interface. Para testar: `CHESTHUD_LANG=en`. |
| `ranking-server/` | Servidor do ranking (Python + SQLite em Docker, atrás do Traefik). Veja abaixo. |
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

## Servidor do ranking

`ranking-server/` roda numa VPS com Docker e Traefik (HTTPS automático):

```bash
# na VPS, com os arquivos em /opt/chest-ranking
mkdir -p data && chown 10001 data
docker compose up -d --build
```

Proteções: a primeira instalação que envia partidas de uma conta fica dona dela (chave secreta
local); cada partida é conferida (duração, horário, ritmo de baús) e conta uma vez só; há limites
por IP e por dia; só aparece quem tem 10 partidas no filtro. Para moderar:

```bash
docker exec chest-ranking python admin.py top          # ranking como o app vê
docker exec chest-ranking python admin.py find <nick>  # acha a conta
docker exec chest-ranking python admin.py ban <pid>    # tira do ranking e bloqueia
```

Para testar o app contra outro servidor, defina `CHESTHUD_RANKING_URL`.

## Créditos e licença

Código sob a licença [MIT](LICENSE). Código e arquivos de terceiros estão listados em
[THIRD_PARTY.md](THIRD_PARTY.md).

Projeto de fã, sem vínculo com a Epic Games. Fortnite e as imagens do jogo são marcas e
propriedade da Epic Games, Inc.

"use strict";
/* Idioma da interface: português ou inglês, pelo idioma do Windows (o servidor manda em /lang.js).
   t("texto em português", ...valores) devolve o texto no idioma do app; {0}, {1}… viram os valores.
   As chaves são o próprio texto em português; textos longos usam um apelido (TUT_TIP etc.). */
const LANG = window.LANG === "en" ? "en" : "pt";
const LOC = LANG === "en" ? "en-US" : "pt-BR";
const DEC = LANG === "en" ? "." : ",";   // separador decimal

// textos longos (chave curta) em português
const PT = {
  TUT_TIP: `<b>💡 Arquivos leves:</b> o Fortnite não tem opção de qualidade de replay — o que pesa é <b>quantos modos</b> você grava.
    Gravando só o Battle Royale, cada partida fica entre <b>15 e 25 MB</b>, e o jogo guarda só as <b>últimas 100</b> (apaga as antigas sozinho) — no máximo uns 2 GB.
    O Chest HUD guarda o resultado de cada partida, então pode apagar replays antigos sem perder nada.`,
  EV_SRC: `Chances oficiais da Epic (partida normal) · datas e tesouros: fortnite.gg/treasure-hunt · horários no seu fuso.
    Conta todo baú que o replay registrou (abertos e quebrados); se quebrar baú não valer pro evento, a chance real é um pouco menor.`,
  RK_PRIVACY: `Envia para o ranking o seu <b>nick</b>, a <b>skin</b> e, de cada partida, o horário, a duração, o modo, a colocação, os abates e quando você abriu cada baú.
    Nada além disso — o ID da sua conta Epic não sai do PC. Desligando, suas partidas são apagadas do ranking.`,
};

const EN = {
  TUT_TIP: `<b>💡 Small files:</b> Fortnite has no replay quality setting — what adds up is <b>how many modes</b> you record.
    Recording only Battle Royale, each match takes <b>15 to 25 MB</b>, and the game keeps only the <b>last 100</b> (it deletes older ones by itself) — about 2 GB at most.
    Chest HUD saves the result of every match, so you can delete old replays without losing anything.`,
  EV_SRC: `Official Epic odds (regular match) · dates and treasures: fortnite.gg/treasure-hunt · times in your time zone.
    Counts every chest the replay recorded (opened and broken); if breaking a chest doesn't count for the event, the real odds are a bit lower.`,
  RK_PRIVACY: `Sends your <b>nickname</b>, your <b>skin</b> and, for each match, the time, length, mode, placement, kills and when you opened each chest.
    Nothing else — your Epic account ID never leaves your PC. Turning it off deletes your matches from the ranking.`,

  // ---- página (index.html)
  "Desenvolvido por": "Developed by", "Instagram do desenvolvedor": "Developer's Instagram",
  "Partidas": "Matches", "Mapa": "Map", "Carreira": "Career", "Tesouro": "Treasure",
  "conectando…": "connecting…", "Baús no total": "Total chests", "Pasta de replays": "Replay folder",
  "HISTÓRICO E DETALHES": "HISTORY AND DETAILS", "LISTA DETALHADA DOS BAÚS": "DETAILED CHEST LIST",
  "Mapa de Loot": "Loot Map", "Baús no mapa": "Chests on the map", "Esta partida": "This match",
  "Armário": "Locker", "skins que você usou": "skins you've used",
  "Todos": "All", "Solo": "Solo", "Dupla": "Duos", "Trio": "Trios", "Quarteto": "Squads",
  "30 dias": "30 days", "Geral": "All time", "Tesouros da temporada": "Season treasures",
  "Abas": "Tabs", "Ação": "Action", "Minimizar": "Minimize", "Fechar": "Close",
  "Abre sozinho quando a partida acaba (clique para desligar)": "Opens by itself when a match ends (click to turn off)",
  "Não abre sozinho quando a partida acaba (clique para ligar)": "Doesn't open by itself when a match ends (click to turn on)",
  "Temporada encerrada": "Season over", "Fica na barra de tarefas, lendo as partidas, até você abrir de novo.": "Stays in the taskbar, still reading matches, until you open it again.", "ENTENDI": "GOT IT",
  "O Chest HUD não abre mais sozinho quando a partida acaba. As partidas continuam sendo lidas; para ver, é só abrir o app. Para voltar a abrir sozinho, clique no sino lá em cima.": "Chest HUD no longer opens by itself when a match ends. Matches are still read; to see them, just open the app. To make it open by itself again, click the bell at the top.",
  "Fechar o Chest HUD?": "Close Chest HUD?", "Fechar de vez": "Quit for good", "Cancelar": "Cancel",
  "Fica na barra de tarefas e volta sozinho quando a próxima partida acabar.": "Stays in the taskbar and comes back by itself when your next match ends.",
  "Encerra o Chest HUD. As próximas partidas só aparecem quando você abrir de novo.": "Shuts Chest HUD down. New matches only show up after you open it again.",
  "Chest HUD fechado": "Chest HUD closed", "Pode fechar esta janela. Para voltar, abra o Chest HUD pelo ícone.": "You can close this window. To come back, open Chest HUD from its icon.",

  // ---- atualização
  "(código-fonte)": "(source code)",
  "<span>Nova versão {0}</span><b>ATUALIZAR</b>": "<span>New version {0}</span><b>UPDATE</b>",
  "<span>Atualização falhou</span><b>TENTAR DE NOVO</b>": "<span>Update failed</span><b>TRY AGAIN</b>",
  "Você está na {0}. Atualiza em segundos e reabre sozinho.": "You're on {0}. Updates in seconds and reopens by itself.",
  "Baixando… {0}%": "Downloading… {0}%", "Instalando…": "Installing…", "Reiniciando o Chest HUD…": "Restarting Chest HUD…",
  "Atualizando o Chest HUD": "Updating Chest HUD",
  "Não feche esta janela — ela volta sozinha em alguns segundos.": "Don't close this window — it comes back by itself in a few seconds.",
  "Chest HUD — partida analisada": "Chest HUD — match analyzed",
  "{0} baús  •  {1} abertos, {2} quebrados": "{0} chests  •  {1} opened, {2} broken",

  // ---- carregamento / tutorial
  "Analisando seus replays": "Analyzing your replays",
  "Só acontece na primeira vez: o Chest HUD está lendo as partidas que já estão no seu PC.": "This only happens the first time: Chest HUD is reading the matches already on your PC.",
  "Pode jogar enquanto isso. Depois, cada partida nova aparece aqui sozinha quando acabar.": "Feel free to play meanwhile. After this, every new match shows up here by itself when it ends.",
  "{0} de {1} partidas · {2}%": "{0} of {1} matches · {2}%",
  "calculando o tempo…": "estimating time…", "falta menos de 1 minuto": "less than 1 minute left", "faltam uns {0} min": "about {0} min left",
  "Você": "You", "Pasta de replays não encontrada": "Replay folder not found", "Pasta de replays vazia": "Replay folder is empty",
  "{0} replay na pasta — analisando…": "{0} replay in the folder — analyzing…", "{0} replays na pasta — analisando…": "{0} replays in the folder — analyzing…",
  "ESCOLHER OUTRA PASTA": "CHOOSE ANOTHER FOLDER", "Lendo seus replays…": "Reading your replays…", "analisando": "analyzing",
  "{0} — as partidas aparecem aqui assim que a análise terminar.": "{0} — matches show up here as soon as the analysis is done.",
  "ATIVADO": "ON", "DESATIVADO": "OFF", "Ligue os replays do Fortnite": "Turn on Fortnite replays",
  "O Chest HUD lê os <b>replays</b> que o Fortnite grava no seu PC. Eles vêm desligados — leva 1 minuto:": "Chest HUD reads the <b>replays</b> Fortnite saves on your PC. They're off by default — it takes 1 minute:",
  "Abra as Configurações": "Open Settings", "LOJA": "SHOP", "PASSE": "PASS", "ARMÁRIO": "LOCKER",
  "Perfil": "Profile", "Configurações": "Settings", "Ajuda": "Help", "Sair": "Exit",
  "No lobby, aperte <b>Esc</b> (no controle: <b>Menu ☰</b>) e escolha a <b>engrenagem ⚙</b>.": "In the lobby, press <b>Esc</b> (on a controller: <b>Menu ☰</b>) and pick the <b>gear ⚙</b>.",
  'Aba "Jogo" → Replays': '"Game" tab → Replays', "JOGO": "GAME", "Idioma": "Language", "Região": "Region",
  "Vá na aba <b>Jogo</b> (ícone de controle) e desça até a seção <b>Replays</b>, quase no fim.": "Go to the <b>Game</b> tab (controller icon) and scroll down to the <b>Replays</b> section, near the bottom.",
  "Ligue só o Battle Royale": "Turn on Battle Royale only", "REPLAYS · GRAVAR": "REPLAYS · RECORD",
  "Times grandes": "Large teams", "Modo Criativo": "Creative mode",
  '<b>Ative</b> "Gravar replays de Battle Royale" e deixe os de times grandes e do Criativo <b>desativados</b>. Depois clique em <b>Aplicar</b>.': '<b>Turn on</b> "Record Battle Royale replays" and leave large team and Creative replays <b>off</b>. Then click <b>Apply</b>.',
  "Jogue uma partida": "Play a match", "BAÚS": "CHESTS", "partida analisada": "match analyzed",
  "Deixe o Chest HUD aberto. Quando a partida acabar, ela aparece aqui sozinha.": "Keep Chest HUD open. When the match ends, it shows up here by itself.",
  "Os nomes das opções podem mudar um pouco depois de uma atualização do jogo.": "Option names may change a little after a game update.",

  // ---- última partida
  "Partida anterior (LT / ←)": "Previous match (LT / ←)", "Próxima partida (RT / →)": "Next match (RT / →)",
  "PARTIDA <b>{0}</b> DE {1}": "MATCH <b>{0}</b> OF {1}", "ÚLTIMA PARTIDA": "LAST MATCH", "PARTIDA ANTERIOR": "PREVIOUS MATCH",
  "VITÓRIA ROYALE!": "VICTORY ROYALE!", "de {0} jogadores": "of {0} players", "colocação": "placement",
  "{0} de partida": "{0} long", "Baús vs sua média": "Chests vs your average",
  "VER TODAS AS PARTIDAS": "SEE ALL MATCHES", "VOLTAR À ÚLTIMA": "BACK TO LATEST",
  "Histórico de partidas": "Match history", "{0} partidas · clique para ver": "{0} matches · click to view",
  "Quando": "When", "Modo": "Mode", "Colocação": "Placement", "Baús": "Chests", "Dano": "Damage",
  "traje desconhecido": "unknown outfit",
  "* aliados: contagem parcial — o replay só registra os baús que eles abriram perto de você": "* teammates: partial count — the replay only records the chests they opened near you",
  "{0} vs sua média": "{0} vs your average", "{0} derrubadas · K/D {1}": "{0} knocks · K/D {1}", "atualizando…": "updating…",
  "Dano em jogadores": "Damage to players", "{0} reanimação": "{0} revive", "{0} reanimações": "{0} revives",
  "Abertos": "Opened", "Quebrados": "Broken", "Enterrados": "Buried", "Intervalo médio": "Average gap",
  "Armas": "Weapons", "Curas / escudo": "Heals / shields", "Munição": "Ammo", "Utilitários": "Utility",
  "Linha do tempo": "Timeline", "<b>{0}</b> baús": "<b>{0}</b> chests", "intervalo médio <b>{0}s</b>": "average gap <b>{0}s</b>",
  "aberto": "opened", "quebrado": "broken", "Loot dos baús": "Chest loot",
  "Esquadrão": "Squad", "Jogador": "Player", "Abriu": "Opened", "Quebr.": "Broken", "Derrub.": "Knocks",
  "Baús dos aliados são parciais (o replay só registra os que eles abriram <b>perto de você</b>). Abates e mortes são exatos; assistências o jogo só grava para você.": "Teammates' chests are partial (the replay only records the ones they opened <b>near you</b>). Kills and deaths are exact; the game only records assists for you.",
  "Quebrou": "Broke", "Tempo": "Time", "Intervalo": "Gap", "Tipo": "Type",
  "Baús por partida (recentes)": "Chests per match (recent)", "Tempo médio entre baús (menor = melhor)": "Average time between chests (lower = better)",

  // ---- carreira
  "{0} partidas analisadas  •  {1} baús no total": "{0} matches analyzed  •  {1} chests in total",
  "Média / partida": "Average / match", "Hoje": "Today", "Últimos 7 dias": "Last 7 days", "Média / dia": "Average / day",
  "Melhor partida": "Best match", "Entre baús": "Between chests", "Baús / min": "Chests / min", "Vitórias": "Wins",
  "K / D / A total": "Total K / D / A", "{0} partidas": "{0} matches", "Abates / partida": "Kills / match",
  "Derrubadas": "Knocks", "Dano médio": "Average damage", "Melhor (abates)": "Best (kills)",
  "Atualizando o KDA das partidas antigas…": "Updating KDA for older matches…",
  "{0} baús · {1} abates / partida": "{0} chests · {1} kills / match", "{0} baús / partida": "{0} chests / match",
  "As skins aparecem aqui conforme o log do Fortnite registra suas partidas.": "Skins show up here as the Fortnite log records your matches.",
  "Baús por dia (últimos 14 dias)": "Chests per day (last 14 days)",

  // ---- evento
  "1 em {0}": "1 in {0}", "agora": "now", "ENCERRADO": "ENDED", "SEMANA DOURADA": "GOLDEN WEEK", "EM ANDAMENTO": "LIVE",
  "de chance de você já ter achado o token com <b>{0}</b> baús": "chance you've already found the token with <b>{0}</b> chests",
  "({0} do HUD + {1} de antes)": "({0} from the HUD + {1} from before)", "(registrados pelo HUD desde {0})": "(recorded by the HUD since {0})",
  "{0} por baú · {1} na Hora do Tesouro": "{0} per chest · {1} during Treasure Hour",
  "Editar baús de antes do HUD": "Edit chests from before the HUD", "Somar baús de antes do HUD": "Add chests from before the HUD",
  "HORA DO TESOURO — AGORA!": "TREASURE HOUR — NOW!", "HORA DO TESOURO": "TREASURE HOUR", "termina em {0}": "ends in {0}",
  "EVENTO": "EVENT", "FIM DO EVENTO": "EVENT ENDS", "encerrado": "ended",
  "Semana Dourada: os tesouros das 5 semanas estão nos baús e o traje dourado sai 2× mais fácil": "Golden Week: treasures from all 5 weeks are in chests and the golden outfit is 2× easier to get",
  "Quantos baús você abriu na temporada ANTES de usar o HUD? (só entra na chance do token)": "How many chests did you open this season BEFORE using the HUD? (only counts toward the token odds)",
  "Baús no evento": "Chests in the event", "{0} partidas desde {1}": "{0} matches since {1}", "Baús / partida": "Chests / match",
  "Baús / hora": "Chests / hour", "~{0} min por partida com fila": "~{0} min per match incl. queue",
  "Tesouros esperados": "Expected treasures", "{0} bugigangas + {1} itens": "{0} trinkets + {1} items",
  "Marcados como achados": "Marked as found", "clique nos tesouros abaixo": "click the treasures below",
  "Hora do Tesouro": "Treasure Hour",
  "Jogando a janela inteira no seu ritmo ({0} baús/h) você abre <b>~{1} baús</b>.": "Playing the whole window at your pace ({0} chests/h) you open <b>~{1} chests</b>.",
  "Cada baú vale <b>{0}×</b> pro token, <b>{1}×</b> pros carros e <b>{2}×</b> pros trajes dourados.": "Each chest is worth <b>{0}×</b> for the token, <b>{1}×</b> for cars and <b>{2}×</b> for golden outfits.",
  "Token (Acesso à Loja Pirata)": "Token (Pirate Shop Access)", "sem o bônus seria {0}": "{0} without the boost",
  "Algum carro dourado ({0} restantes)": "Any golden car ({0} left)", "{0} por carro": "{0} per car",
  "Algum traje dourado ({0} restantes)": "Any golden outfit ({0} left)", "{0} por traje": "{0} per outfit",
  "{0} (skin que você usa)": "{0} (a skin you use)", "só ela": "this one only",
  "Dica: na Hora do Tesouro cada minuto conta 1,5× a 10×. Pouse onde tem muito baú (aba Mapa) e não perca tempo no fim da partida.": "Tip: during Treasure Hour every minute counts 1.5× to 10×. Land where there are lots of chests (Map tab) and don't waste time at the end of the match.",
  "Não há mais Horas do Tesouro anunciadas.": "No more Treasure Hours announced.",
  "Até o fim do evento": "Until the event ends", "faltam {0}": "{0} left", "Partidas por dia:": "Matches per day:", "seu ritmo": "your pace",
  "{0} partidas → <b>~{1} baús</b> a mais (fora a Hora do Tesouro).": "{0} matches → <b>~{1} more chests</b> (not counting Treasure Hour).",
  "Token daqui até o fim": "Token from now to the end", "na temporada toda: {0}": "whole season: {0}",
  "Choque de realidade": "Reality check", "baús pra ter 50% de chance do token": "chests for a 50% chance at the token",
  "partidas no seu ritmo ({0} baús cada)": "matches at your pace ({0} chests each)", "{0} anos": "{0} years", "{0} dias": "{0} days",
  "jogando {0} partidas por dia": "playing {0} matches a day",
  "baús tem <i>algum</i> tesouro (50% de chance a cada {0} baús) — quase sempre bugiganga ou tela": "chests has <i>some</i> treasure (50% chance every {0} chests) — almost always a trinket or a loading screen",
  "Abrir mais baús não “acumula” sorte: cada baú é um sorteio novo. O que muda a sua chance é a quantidade de baús — por isso a Hora do Tesouro e pousos com muitos baús fazem diferença.": "Opening more chests doesn't \"build up\" luck: every chest is a fresh roll. What changes your odds is the number of chests — that's why Treasure Hour and chest-heavy landings matter.",
  "chance de cada um já ter caído pra você · clique pra marcar o que achou": "chance each one already dropped for you · click to mark what you found",
  "SEMANA {0}": "WEEK {0}", "ATUAL": "CURRENT", "Desmarcar": "Unmark", "Marcar como achado": "Mark as found",
  "VOCÊ USA · {0}×": "YOU USE IT · {0}×", "ACHEI": "FOUND", "{0} agora · você: <b>{1}</b>": "{0} now · you: <b>{1}</b>",

  // ---- ranking
  "todos os modos": "all modes", "solo": "solo", "dupla": "duos", "trio": "trios", "quarteto": "squads",
  "sem conexão com o Chest HUD": "can't reach Chest HUD", " em {0}": " in {0}", " nos últimos 30 dias": " in the last 30 days",
  "Média de baús por partida · {0} · {1} · mínimo {2} partidas · {3} no ranking": "Average chests per match · {0} · {1} · minimum {2} matches · {3} ranked",
  "últimos 30 dias": "last 30 days", "desde o início": "all time", "Média de baús por partida": "Average chests per match",
  "VOCÊ": "YOU", "Fora do ranking": "Not in the ranking",
  'Ligue "Participar do ranking" lá embaixo para aparecer.': 'Turn on "Join the ranking" below to show up.',
  "Sem conexão": "No connection", "Carregando…": "Loading…", "SUA POSIÇÃO": "YOUR RANK", "de {0}": "of {0}",
  "<b>{0}</b> baús por partida · {1} partidas · recorde {2}": "<b>{0}</b> chests per match · {1} matches · best {2}",
  "Falta {0} partida": "{0} match to go", "Faltam {0} partidas": "{0} matches to go", "Ainda sem partidas aqui": "No matches here yet",
  "{0} de {1} partidas{2} para entrar no ranking": "{0} of {1} matches{2} to get ranked",
  "Enviando suas partidas…": "Uploading your matches…", "baús / partida": "chests / match",
  "{0} partidas · recorde {1}": "{0} matches · best {1}",
  "Não deu para carregar o ranking agora ({0}). Tenta de novo em instantes.": "Couldn't load the ranking right now ({0}). Try again in a moment.",
  "Ninguém tem {0} partidas{1} ainda. Seja o primeiro!": "Nobody has {0} matches{1} yet. Be the first!",
  "Média": "Average", "Recorde": "Best", "atualiza a cada minuto": "updates every minute",
  "Participar do ranking": "Join the ranking",
  "recorde de baús": "most chests", "partidas": "matches", "vitórias": "wins", "{0}º lugar vago": "#{0} spot open",
  "{0} partidas · recorde de {1} baús · {2} vitórias": "{0} matches · best {1} chests · {2} wins",
  "Média de baús": "Avg chests", "por partida": "per match", "Recorde de baús": "Most chests", "numa partida": "in one match",
  "jogadas": "played", "1º lugar": "#1 finishes", "você": "you",
  "Abates": "Kills", "Recorde de abates": "Most kills", "abates / partida": "kills / match",
  "recorde de {0} baús · {1} abates / partida": "best {0} chests · {1} kills / match", "{0} partidas · {1} vitórias": "{0} matches · {1} wins",
  "Ordenar por esta coluna": "Sort by this column", "Nenhum jogador com “{0}” no Top 100.": "No player matching “{0}” in the Top 100.",
  "Buscar jogador": "Search player", "Ordenar por": "Sort by",
  "Sair do ranking? Suas partidas serão apagadas do ranking online.": "Leave the ranking? Your matches will be deleted from the online ranking.",
  "Não deu para sair do ranking agora: {0}": "Couldn't leave the ranking right now: {0}",

  // ---- gráficos / mapa / pasta
  "Precisa de mais partidas": "Needs more matches", "melhorando": "improving", "piorando": "getting worse", "estável": "steady",
  "melhor {0}s": "best {0}s", "pior {0}s": "worst {0}s", "tendência: {0}": "trend: {0}",
  "mapa indisponível (sem internet?)": "map unavailable (no internet?)",
  "{0} baús posicionados nesta partida · mapa v{1}": "{0} chests placed in this match · map v{1}",
  "{0} baús no mapa · grade {1}×{2} · pouse no vermelho · mapa v{3}": "{0} chests on the map · {1}×{2} grid · land on red · map v{3}",
  "muitos baús": "lots of chests", "médio": "medium", "bom": "good",
  "{0} zona quente": "{0} hot zone", "{0} zonas quentes": "{0} hot zones",
  "Caminho da pasta de replays (Demos):": "Replay folder path (Demos):",

  // ---- evento: nomes (event.js)
  "Caça ao Tesouro": "Treasure Hunters", "Acesso à Loja Pirata": "Pirate Shop Access",
  "2 fichas da Loja de Itens": "2 Item Shop tokens", "Traje dourado": "Golden outfit", "Veículo + adesivo": "Vehicle + decal",
  "Picareta / mochila": "Pickaxe / back bling", "Música": "Jam track", "Tela de carregamento": "Loading screen",
  "Picareta": "Pickaxe", "Mochila": "Back bling",
  "Rugahand Dourado Maciço": "Solid Gold Rugahand", "Lhama Dourada (G-Class)": "Golden Llama (G-Class)",
  "Manoplas Douradas Maciças": "Solid Gold Gauntlets", "Lil Uzi Vert Dourado Maciço": "Solid Gold Lil Uzi Vert",
  "Lhama Dourada (Cadillac)": "Golden Llama (Cadillac)", "Miku Dourada Maciça": "Solid Gold Miku",
  "Lhama Dourada (Corvette)": "Golden Llama (Corvette)", "Takarabako da Miku": "Miku's Takarabako",
  "Kasane Teto Dourada Maciça": "Solid Gold Kasane Teto", "Lhama Dourada (Urus)": "Golden Llama (Urus)",
  "Alta Maré e Cortaonda Dourados": "Golden High Tide and Wavebreaker", "Capitão X Dourado Maciço": "Solid Gold Captain X",
  "Lhama Dourada – Sleek": "Golden Llama – Sleek", "Carne Assada Dourada Maciça": "Solid Gold Carne Asada",
};

function t(key, ...a){
  const s = (LANG === "en" && EN[key] != null) ? EN[key] : (PT[key] ?? key);
  return a.length ? s.replace(/\{(\d)\}/g, (m, i) => a[i] ?? "") : s;
}
// nome que vem de dados (evento): traduz se tiver tradução, senão mostra como está
const tx = s => s == null ? s : t(s);

// textos fixos do index.html: troca nós de texto e títulos que tenham tradução
function translatePage(){
  document.documentElement.lang = LANG === "en" ? "en" : "pt-BR";
  if(LANG !== "en") return;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for(let n = walk.nextNode(); n; n = walk.nextNode()){
    const k = n.nodeValue.trim();
    if(k && EN[k] != null) n.nodeValue = n.nodeValue.replace(k, EN[k]);
  }
  document.querySelectorAll("[title]").forEach(el => { const k = el.title; if(EN[k] != null) el.title = EN[k]; });
  document.querySelectorAll("[placeholder]").forEach(el => { const k = el.placeholder; if(EN[k] != null) el.placeholder = EN[k]; });
}

translatePage();   // os <script> ficam no fim do <body>: a página já existe aqui

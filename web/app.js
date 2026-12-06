"use strict";
const C = {gold:"#ffe03a", green:"#7be35a", red:"#ff5a5a", blue:"#5cc1ff",
          purple:"#c77dff", teal:"#3fe0d0", muted:"#a9c6f5"};
const RAR_COL = {C:"#c9d2de", UC:"#8be36a", R:"#6cc0ff", VR:"#cf8cff", SR:"#ffb35c", X:"#6fe8de"};   // por código de raridade
// cor de fundo por raridade (quando a série não traz cores próprias)
const RARITY_BG = {common:["#8a99aa","#3b4652"], uncommon:["#7ed321","#2b6b0f"], rare:["#4fb4ff","#173f8a"],
  epic:["#c46cff","#47167a"], legendary:["#f0952a","#7a330c"], mythic:["#f5d24a","#8b6a12"], exotic:["#64e4f0","#18607a"],
  icon:["#3ed4d4","#0f5a63"], marvel:["#ee3b3b","#6b0f13"], dc:["#5a7fdc","#1f2f6b"], gaminglegends:["#6f58f0","#1f1660"],
  shadow:["#6a6a6a","#111"], dark:["#fb22df","#520c6f"], frozen:["#a5dcff","#3d76a8"], lava:["#f08a2a","#6e1b0a"],
  slurp:["#29f1a3","#0b7f73"], starwars:["#3a3a3a","#050505"]};

let DATA = null, PAGE = "last", EXPANDED = false, SIG = "", MAP = null, MAP_MODE = "spawns", MAP_IMG = null, LAST_ID = null;
let SEL = null;   // id da partida que está sendo vista (null = a última)
let LOADED_ONCE = false, WAS_LOADING = false, LOAD_T0 = null;
// ?tutorial força a tela de "ligue os replays" (prévia / prints do README), com um caminho genérico
const FORCE_TUT = new URLSearchParams(location.search).has("tutorial");

const $ = s => document.querySelector(s);
const hms = s => s == null ? "-" : `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
const gaps = m => { const t = m.chests.map(c=>c.t).sort((a,b)=>a-b); const g=[]; for(let i=1;i<t.length;i++) g.push(+(t[i]-t[i-1]).toFixed(1)); return g; };
const avg = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
const r1 = x => Math.round(x*10)/10;
function esc(s){return String(s??"").replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

/* ---------- KDA ---------- */
const kdaText = (k, d, a, ok) => ok ? `${k ?? 0} / ${d ?? 0} / ${a == null ? "–" : a}` : null;
const kdRatio = (k, d) => (d ? (k||0)/d : (k||0)).toFixed(2).replace(".", DEC);

/* ---------- skins ---------- */
const skinUrl = (id, kind="featured") => `/skin/${id || DATA.skinDefault}/${kind}.png`;
const skinInfo = id => (id && DATA.skinInfo && DATA.skinInfo[id]) || null;
function skinColors(info){
  const cs = info && info.colors;
  if(cs && cs.length >= 2) return ["#"+cs[0].slice(0,6), "#"+cs[Math.min(2,cs.length-1)].slice(0,6)];
  return RARITY_BG[(info && info.rarity) || "rare"] || RARITY_BG.rare;
}

/* ---------- dados ---------- */
async function load(){
  try{
    const res = await fetch("/api/data",{cache:"no-store"});
    const d = await res.json();
    const sig = d.status + "|" + d.matches.length + "|" + d.replayCount + "|" + d.demosExists + "|" + d.demosDir + "|" + (d.matches.at(-1)?.id||"") + "|" + d.skinVersion + "|" + Object.keys(d.skinInfo||{}).length + "|" + d.rev + "|" + JSON.stringify(d.loading);
    DATA = d;
    if(handleUpdate(d)) return;
    renderStatus();
    renderAutoOpen();
    if(sig !== SIG){ SIG = sig; render(); }
    // partida nova = volta pra última, notifica e foca. Nunca durante a 1ª leitura do histórico
    // (nem no primeiro poll depois dela), senão cada replay antigo viraria uma notificação.
    const newLast = d.matches.at(-1)?.id || null;
    if(LOADED_ONCE && newLast && newLast !== LAST_ID && !d.loading && !WAS_LOADING){ onNewMatch(d.matches.at(-1)); }
    LAST_ID = newLast; WAS_LOADING = !!d.loading; LOADED_ONCE = true;
    if(!MAP){ fetch("/api/map").then(r=>r.json()).then(mm=>{ MAP=mm; if(PAGE==="map") renderMap(); }).catch(()=>{}); }
  }catch(e){
    // servidor fora do ar: se era uma atualização, é o instalador trocando os arquivos
    if(UPDATING) showUpdOverlay({state: "restarting", current: UPDATING.current, latest: UPDATING.latest});
  }
}

/* ---------- atualização automática (GitHub Releases) ---------- */
let BOOT_VER = null, UPDATING = null;
function handleUpdate(d){
  if(BOOT_VER === null) BOOT_VER = d.version || "";
  else if(d.version && d.version !== BOOT_VER){ location.reload(); return true; }   // voltou na versão nova
  const ver = d.version && d.version !== "dev" ? "v" + d.version : t("(código-fonte)");
  $(".brand").title = `Chest HUD ${ver}`;
  $("#brand-ver").textContent = ver;
  const u = d.update || {}, pill = $("#upd-pill");
  const show = u.state === "available" || u.state === "error";
  pill.classList.toggle("hidden", !show);
  pill.classList.toggle("err", u.state === "error");
  if(u.state === "available") pill.innerHTML = t("<span>Nova versão {0}</span><b>ATUALIZAR</b>", esc(u.latest));
  if(u.state === "error") pill.innerHTML = t("<span>Atualização falhou</span><b>TENTAR DE NOVO</b>");
  pill.title = u.state === "error" ? (u.error || "") : t("Você está na {0}. Atualiza em segundos e reabre sozinho.", u.current);
  UPDATING = (u.state === "downloading" || u.state === "installing") ? u : null;
  showUpdOverlay(UPDATING);
  return false;
}
function showUpdOverlay(u){
  const ov = $("#upd");
  ov.classList.toggle("hidden", !u);
  if(!u) return;
  const pct = u.state === "downloading" ? (u.progress || 0) : 100;
  const msg = {downloading: t("Baixando… {0}%", pct), installing: t("Instalando…"), restarting: t("Reiniciando o Chest HUD…")}[u.state] || "";
  ov.innerHTML = `<div class="upd-box">
    <img src="img/chest-big.webp" alt="">
    <h2>${t("Atualizando o Chest HUD")}</h2>
    <p class="upd-ver">${esc(u.current || "")} <span>→</span> <b>${esc(u.latest || "")}</b></p>
    <div class="ld-bar"><i style="width:${Math.max(3, pct)}%"></i></div>
    <p class="upd-msg">${msg}</p>
    <p class="ld-note">${t("Não feche esta janela — ela volta sozinha em alguns segundos.")}</p></div>`;
}
$("#upd-pill").addEventListener("click", async () => {
  try{ await fetch("/api/update", {method: "POST"}); }catch(e){}
  load();
});

function onNewMatch(m){
  const total = m.chests.length, broken = m.chests.filter(c=>c.broken).length;
  SEL = null;
  if(PAGE !== "last") setPage("last"); else render();
  $(".main").scrollTo({top:0});
  if(!DATA.autoOpen) return;     // "abrir sozinho" desligado: atualiza a tela, mas não chama atenção
  try{
    if("Notification" in window && Notification.permission === "granted"){
      const n = new Notification(t("Chest HUD — partida analisada"), {
        body:t("{0} baús  •  {1} abertos, {2} quebrados", total, total-broken, broken), icon:skinUrl(m.skin,"smallicon")});
      n.onclick = () => { window.focus(); n.close(); };
    }
  }catch(e){}
  try{ window.focus(); }catch(e){}
}

/* ---------- abrir sozinho no fim da partida (sino do topo) ---------- */
function renderAutoOpen(){
  const on = !!DATA.autoOpen, b = $("#bell-btn");
  b.classList.toggle("off", !on);
  b.title = on ? t("Abre sozinho quando a partida acaba (clique para desligar)")
               : t("Não abre sozinho quando a partida acaba (clique para ligar)");
  const note = $("#season-note");
  note.classList.toggle("hidden", on || localStorage.getItem("chesthud.seasonNote") === "ok");
  if(!note.dataset.done){
    note.dataset.done = 1;
    note.innerHTML = `<b>${t("Temporada encerrada")}</b><span>${t("O Chest HUD não abre mais sozinho quando a partida acaba. As partidas continuam sendo lidas; para ver, é só abrir o app. Para voltar a abrir sozinho, clique no sino lá em cima.")}</span>
      <button class="mc-link" id="season-ok">${t("ENTENDI")}</button>`;
    $("#season-ok").onclick = () => { localStorage.setItem("chesthud.seasonNote", "ok"); note.classList.add("hidden"); };
  }
}
$("#bell-btn").addEventListener("click", async () => {
  try{
    const r = await (await fetch("/api/settings", {method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({autoOpen: !DATA.autoOpen})})).json();
    DATA.autoOpen = r.autoOpen; renderAutoOpen();
  }catch(e){}
});

function renderStatus(){
  const st = DATA.status || "";
  $(".status").classList.toggle("live", /^(vigiando|carregando|watching|loading)/.test(st) || /analis|analyz/.test(st));
  $("#status-text").textContent = st || "—";
  $("#player-name").textContent = DATA.player || "";
  $("#chest-total").textContent = DATA.matches.reduce((a,m)=>a+m.chests.length,0).toLocaleString(LOC);
  const last = DATA.matches.at(-1), img = $("#profile-img");
  const want = last && last.skin ? skinUrl(last.skin,"smallicon") : "";
  if(img.getAttribute("src") !== want) img.setAttribute("src", want);
}

// tela cheia de carregamento: 1ª vez que o app lê a pasta (ou muitos replays de uma vez)
const fullLoading = () => !FORCE_TUT && DATA.loading && (DATA.loading.fresh || DATA.loading.total >= 10);

function render(){
  const loading = fullLoading();
  const has = DATA.matches.length > 0 && !FORCE_TUT && !loading;
  $("#empty-state").classList.toggle("hidden", has);
  for(const p of ["last","dash","map","rank","event"]) $("#page-"+p).classList.toggle("hidden", !has || PAGE!==p);
  if(loading){ renderLoading(); return; }
  if(!has){ renderEmpty(); return; }
  if(PAGE==="last") renderLast(); else if(PAGE==="dash") renderDash(); else if(PAGE==="event") renderEvent();
  else if(PAGE==="rank") renderRank(); else renderMap();
}

function setPage(key){
  if(key === "rank" && PAGE !== "rank") rkFetch(true, true);   // abriu o Ranking: envia o pendente e atualiza
  PAGE = key;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active", x.dataset.page===key));
  $(".main").scrollTo({top:0});
  render();
}

/* ---------- 1ª leitura dos replays: tela de carregamento ---------- */
function renderLoading(){
  const L = DATA.loading, el = $("#empty-state");
  if(!el.querySelector(".ld")){
    el.innerHTML = `<div class="ld">
      <img class="ld-chest" src="img/chest-big.webp" alt="">
      <h2>${t("Analisando seus replays")}</h2>
      <p class="ld-sub">${t("Só acontece na primeira vez: o Chest HUD está lendo as partidas que já estão no seu PC.")}</p>
      <div class="ld-bar"><i></i></div>
      <div class="ld-row"><b class="ld-count"></b><span class="ld-eta"></span></div>
      <p class="ld-note">${t("Pode jogar enquanto isso. Depois, cada partida nova aparece aqui sozinha quando acabar.")}</p>
    </div>`;
    LOAD_T0 = null;
  }
  const pct = L.total ? L.done / L.total : 0;
  el.querySelector(".ld-bar i").style.width = Math.max(2, pct * 100) + "%";
  el.querySelector(".ld-count").textContent = t("{0} de {1} partidas · {2}%", L.done, L.total, Math.round(pct * 100));
  // tempo restante pelo ritmo desde que a tela abriu
  const now = Date.now();
  if(!LOAD_T0 || L.done < LOAD_T0.done) LOAD_T0 = {t: now, done: L.done};
  const dd = L.done - LOAD_T0.done, dt = (now - LOAD_T0.t) / 1000;
  let eta = t("calculando o tempo…");
  if(dd >= 2 && dt > 3){
    const s = (L.total - L.done) * dt / dd;
    eta = s < 60 ? t("falta menos de 1 minuto") : t("faltam uns {0} min", Math.round(s / 60));
  }
  el.querySelector(".ld-eta").textContent = eta;
}

/* ---------- sem partidas: tutorial dos replays ---------- */
function renderEmpty(){
  const n = FORCE_TUT ? 0 : DATA.replayCount || 0, ok = FORCE_TUT || DATA.demosExists;
  const demosDir = FORCE_TUT ? `C:\\Users\\${t("Você")}\\AppData\\Local\\FortniteGame\\Saved\\Demos` : DATA.demosDir;
  const busy = n > 0;   // tem replay na pasta: só falta terminar de analisar
  const folder = `<div class="tut-folder ${ok ? (n ? "ok" : "warn") : "bad"}">
      <span class="dot"></span>
      <div><b>${!ok ? t("Pasta de replays não encontrada") : n ? t(n>1 ? "{0} replays na pasta — analisando…" : "{0} replay na pasta — analisando…", n) : t("Pasta de replays vazia")}</b>
      <small>${esc(demosDir || "")}</small></div>
      <button class="mc-link" id="tut-folder-btn">${t("ESCOLHER OUTRA PASTA")}</button></div>`;
  if(busy){
    $("#empty-state").innerHTML = `<div class="tut"><div class="tut-head">
      <img src="img/chest-big.webp" alt=""><div><h2>${t("Lendo seus replays…")}</h2>
      <p>${t("{0} — as partidas aparecem aqui assim que a análise terminar.", esc(DATA.status || t("analisando")))}</p></div></div>${folder}</div>`;
  } else {
    // ilustrações feitas em HTML/CSS (leves): imitam as telas do jogo, sem prints
    const tg = (label, on, rec) => `<div class="fx-row ${rec?"rec":""}"><span>${label}</span><i class="fx-tg ${on?"on":""}">${on?t("ATIVADO"):t("DESATIVADO")}</i></div>`;
    $("#empty-state").innerHTML = `<div class="tut">
      <div class="tut-head"><img src="img/chest-big.webp" alt="">
        <div><h2>${t("Ligue os replays do Fortnite")}</h2>
        <p>${t("O Chest HUD lê os <b>replays</b> que o Fortnite grava no seu PC. Eles vêm desligados — leva 1 minuto:")}</p></div></div>
      <div class="tut-steps">
        <div class="tut-step"><div class="tut-n">1</div><h4>${t("Abra as Configurações")}</h4>
          <div class="fx fx-1"><div class="fx-top"><span>${t("LOJA")}</span><span>${t("PASSE")}</span><span>${t("ARMÁRIO")}</span><i class="fx-menu">☰</i></div>
            <div class="fx-drop"><span>${t("Perfil")}</span><span class="hl">⚙ ${t("Configurações")}</span><span>${t("Ajuda")}</span><span>${t("Sair")}</span></div></div>
          <p>${t("No lobby, aperte <b>Esc</b> (no controle: <b>Menu ☰</b>) e escolha a <b>engrenagem ⚙</b>.")}</p></div>
        <div class="tut-step"><div class="tut-n">2</div><h4>${t('Aba "Jogo" → Replays')}</h4>
          <div class="fx fx-2"><div class="fx-tabs"><i>🖥</i><i>🔊</i><i>♿</i><i>🖱</i><i class="hl">🎮<em>${t("JOGO")}</em></i><i>👤</i></div>
            <div class="fx-list"><span>${t("Idioma")}</span><span>${t("Região")}</span><span class="sec">REPLAYS ▼</span></div></div>
          <p>${t("Vá na aba <b>Jogo</b> (ícone de controle) e desça até a seção <b>Replays</b>, quase no fim.")}</p></div>
        <div class="tut-step"><div class="tut-n">3</div><h4>${t("Ligue só o Battle Royale")}</h4>
          <div class="fx fx-3"><div class="fx-sec">${t("REPLAYS · GRAVAR")}</div>
            ${tg("Battle Royale", true, true)}${tg(t("Times grandes"), false)}${tg(t("Modo Criativo"), false)}</div>
          <p>${t('<b>Ative</b> "Gravar replays de Battle Royale" e deixe os de times grandes e do Criativo <b>desativados</b>. Depois clique em <b>Aplicar</b>.')}</p></div>
        <div class="tut-step"><div class="tut-n">4</div><h4>${t("Jogue uma partida")}</h4>
          <div class="fx fx-4"><div class="fx-hud"><img src="img/chest.png" alt=""><b>27</b><small>${t("BAÚS")}</small></div><div class="fx-ok">✔ ${t("partida analisada")}</div></div>
          <p>${t("Deixe o Chest HUD aberto. Quando a partida acabar, ela aparece aqui sozinha.")}</p></div>
      </div>
      <div class="tut-tip">${t("TUT_TIP")}</div>
      ${folder}
      <p class="tut-note">${t("Os nomes das opções podem mudar um pouco depois de uma atualização do jogo.")}</p>
    </div>`;
  }
  $("#tut-folder-btn").addEventListener("click", () => $("#folder-btn").click());
}

/* ---------- partida selecionada ---------- */
function curMatch(){
  const ms = DATA.matches;
  return (SEL && ms.find(x=>x.id===SEL)) || ms.at(-1);
}
function selectMatch(id){
  SEL = id === DATA.matches.at(-1)?.id ? null : id;
  if(PAGE !== "last") setPage("last"); else { $(".main").scrollTo({top:0}); render(); }
}
function stepMatch(dir){
  if(!DATA || !DATA.matches.length) return;
  const ms = DATA.matches, i = ms.indexOf(curMatch()) + dir;
  if(PAGE !== "last" || (i >= 0 && i < ms.length)) selectMatch(ms[Math.max(0, Math.min(ms.length-1, i))].id);
}
const ddmm = d => { const dd = String(d.getDate()).padStart(2,"0"), mm = String(d.getMonth()+1).padStart(2,"0"); return LANG === "en" ? `${mm}/${dd}` : `${dd}/${mm}`; };
const hhmm = d => `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;

/* ---------- tiles de stat ---------- */
// Se as plaquinhas (baús/KDA/nome) de dois personagens se encostam, empilha as dos aliados.
// Usa offset* (ignora a animação de entrada), então o resultado é o layout final.
function fitTags() {
  const stage = $("#stage");
  if (!stage || !stage.offsetWidth) return;
  stage.classList.remove("crowd", "crowd2");
  if (!stage.offsetHeight) return;  // aba escondida: mede quando aparecer
  // cada pedacinho da plaquinha (baús, KDA, nome, skin) vira um retângulo; compara só entre personagens diferentes
  const boxes = () => [...stage.querySelectorAll(".ped")].map(p =>
    [...p.querySelectorAll(".tag-count,.tag-kda,.tag-name,.tag-skin")].map(e => e.getBoundingClientRect()).filter(r => r.width));
  const touch = (a, b) => a.left < b.right + 6 && b.left < a.right + 6 && a.top < b.bottom && b.top < a.bottom;
  const hits = ps => ps.some((A, i) => ps.slice(i + 1).some(B => A.some(a => B.some(b => touch(a, b)))));
  for (const level of ["crowd", "crowd2"]) {
    if (!hits(boxes())) break;
    stage.classList.add(level);
  }
}
window.addEventListener("resize", () => requestAnimationFrame(fitTags));
// a animação de entrada mexe nas posições: remede quando cada personagem termina de subir
document.addEventListener("animationend", e => { if (e.target.classList?.contains("ped")) fitTags(); });
// a fonte FN só carrega quando é usada e muda a largura das plaquinhas: remede quando chegar
document.fonts?.addEventListener?.("loadingdone", () => requestAnimationFrame(fitTags));

function st(label, value, color, sub, big, delay){
  const isNum = typeof value === "number";
  const dec = isNum && !Number.isInteger(value);
  const v = isNum ? `<div class="st-v count" data-to="${value}" data-dec="${dec?1:0}">0</div>` : `<div class="st-v str">${value}</div>`;
  const s = sub ? `<div class="st-s" style="color:${sub[0]}">${sub[1]}</div>` : "";
  return `<div class="st ${big?"big":""}" style="--c:${color};--d:${delay||0}s"><div><div class="st-l">${label}</div>${s}</div>${v}</div>`;
}

function animateCounts(scope){
  scope.querySelectorAll(".count").forEach(n=>{
    const to = parseFloat(n.dataset.to)||0, dec = n.dataset.dec==="1";
    const dur = 700, t0 = performance.now();
    (function step(t){
      const k = Math.min(1,(t-t0)/dur), e = 1-Math.pow(1-k,3), v = to*e;
      n.textContent = dec ? v.toFixed(1) : Math.round(v);
      if(k<1) requestAnimationFrame(step);
    })(t0);
  });
}

/* ---------- Última Partida (lobby) ---------- */
function renderLast(){
  const ms = DATA.matches, m = curMatch();
  const idx = ms.indexOf(m), isLatest = idx === ms.length-1;
  const total = m.chests.length;
  const broken = m.chests.filter(c=>c.broken).length;
  const buried = m.chests.filter(c=>c.kindId === "buried-chest").length;
  const avgAll = r1(avg(ms.map(x=>x.chests.length)));
  const delta = r1(total-avgAll);
  const g = gaps(m), gAvg = g.length ? r1(avg(g)) : null;
  const when = new Date(m.when);
  const win = m.placement === 1;

  // card da partida
  const scale = Math.max(total, avgAll, 1) * 1.2;
  $("#match-card").innerHTML = `
    <div class="mc-nav">
      <button class="mc-arrow" data-step="-1" ${idx===0?"disabled":""} title="${t("Partida anterior (LT / ←)")}">‹</button>
      <div class="mc-count">${t("PARTIDA <b>{0}</b> DE {1}", idx+1, ms.length)}</div>
      <button class="mc-arrow" data-step="1" ${isLatest?"disabled":""} title="${t("Próxima partida (RT / →)")}">›</button>
    </div>
    <div class="mc-kicker ${isLatest?"":"old"}">${isLatest ? t("ÚLTIMA PARTIDA") : t("PARTIDA ANTERIOR")}</div>
    ${win ? `<div class="mc-royale">${t("VITÓRIA ROYALE!")}</div>` : ""}
    <div class="mc-place ${win?"win":""}"><small>#</small>${m.placement ?? "-"}</div>
    <div class="mc-of">${m.players ? t("de {0} jogadores", m.players) : t("colocação")}</div>
    <div class="mc-mode">${esc(m.playlist)}</div>
    <div class="mc-meta">${when.toLocaleString(LOC,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})} · ${t("{0} de partida", hms(m.duration))}</div>
    <div class="xp">
      <div class="xp-top"><span>${t("Baús vs sua média")}</span><b>${total} / ${avgAll}</b></div>
      <div class="xp-bar"><i class="${total>=avgAll?"over":""}" data-w="${total/scale*100}"></i><em style="left:${avgAll/scale*100}%"></em></div>
    </div>
    <div class="mc-links">
      <button class="mc-link" id="mc-all">${t("VER TODAS AS PARTIDAS")}</button>
      ${isLatest ? "" : `<button class="mc-link y" id="mc-latest">${t("VOLTAR À ÚLTIMA")} <span class="gp-x">X</span></button>`}
    </div>`;
  $("#match-card").querySelectorAll(".mc-arrow").forEach(b=>b.addEventListener("click",()=>stepMatch(+b.dataset.step)));
  $("#mc-all").addEventListener("click",()=>{
    const main = $(".main"), top = $("#history-card").getBoundingClientRect().top - $(".topbar").offsetHeight - 12;
    main.scrollTo({top: main.scrollTop + top});
  });
  $("#mc-latest")?.addEventListener("click",()=>selectMatch(ms.at(-1).id));

  // histórico: todas as partidas, mais nova primeiro
  const best = Math.max(...ms.map(x=>x.chests.length));
  $("#history-card").innerHTML = `<h3>${t("Histórico de partidas")} <span class="h3-sub">${t("{0} partidas · clique para ver", ms.length)}</span></h3>
    <div class="hist"><table><thead><tr><th>#</th><th>${t("Quando")}</th><th>${t("Modo")}</th><th>${t("Colocação")}</th><th>${t("Baús")}</th><th>K / D / A</th><th>${t("Dano")}</th><th>Skin</th></tr></thead>
    <tbody>${ms.map((x,i)=>{
      const d = new Date(x.when), n = x.chests.length, info = skinInfo(x.skin);
      return `<tr class="${x===m?"sel":""}" data-id="${esc(x.id)}">
        <td class="mono">${i+1}</td><td>${ddmm(d)} <span class="mono">${hhmm(d)}</span></td>
        <td class="h-mode">${esc(x.playlist)}</td>
        <td class="num ${x.placement===1?"gold":""}">${x.placement===1?"👑 #1":x.placement!=null?"#"+x.placement:"–"}</td>
        <td class="num ${n===best?"gold":""}">${n}</td>
        <td class="num">${x.hasKda ? kdaText(x.kills,x.deaths,x.assists,true) : "–"}</td>
        <td class="num">${x.damage ?? "–"}</td>
        <td class="h-skin"><img src="${skinUrl(x.skin,"smallicon")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${info?esc(info.name):""}</td></tr>`;
    }).reverse().join("")}</tbody></table></div>`;
  $("#history-card").querySelectorAll("tbody tr").forEach(tr=>tr.addEventListener("click",()=>selectMatch(tr.dataset.id)));
  const selRow = $("#history-card tr.sel"), hist = $("#history-card .hist");
  if(selRow && hist) hist.scrollTop = Math.max(0, selRow.offsetTop - hist.clientHeight/2);

  // squad no palco
  const me = {name: DATA.player || t("Você"), total, skin: m.skin, me: true, kda: kdaText(m.kills, m.deaths, m.assists, m.hasKda)};
  const squad = m.mates.map(t=>({name:t.name, total:t.total, skin:t.skin, me:false, kda: kdaText(t.kills, t.deaths, null, t.deaths != null)}));
  squad.splice(Math.floor(squad.length/2), 0, me);
  const n = squad.length;
  $("#stage").innerHTML = squad.map((p,i)=>{
    const k = i - (n-1)/2;
    const info = skinInfo(p.skin);
    const [c1] = skinColors(info);
    const known = !!p.skin;
    const style = `--k:${k};--h:${p.me?.94:.8};--z:${p.me?6:5-Math.round(Math.abs(k))};--d:${i*.08}s;--rc:${c1};--rcl:${c1}`;
    return `<div class="ped ${p.me?"me":""} ${known?"":"unknown"}" style="${style}">
      <div class="plate"></div>
      <img class="skin" src="${skinUrl(p.skin)}" alt="" onerror="this.style.visibility='hidden'">
      <div class="tag">
        <div class="tag-row">
          <div class="tag-count"><img src="img/chest.png" alt="">${p.total}<small>${p.me?t("BAÚS"):t("BAÚS")+"*"}</small></div>
          ${p.kda ? `<div class="tag-kda"><small>K/D/A</small>${p.kda}</div>` : ""}
        </div>
        <div class="tag-name">${esc(p.name).slice(0,20)}</div>
        <div class="tag-skin">${info ? esc(info.name) : (known ? "" : t("traje desconhecido"))}</div>
      </div>
    </div>`;
  }).join("");
  $("#stage").style.setProperty("--n", n);
  requestAnimationFrame(fitTags);
  document.fonts?.ready.then(() => requestAnimationFrame(fitTags));
  $("#stage-note").textContent = m.mates.length
    ? t("* aliados: contagem parcial — o replay só registra os baús que eles abriram perto de você") : "";

  // coluna de stats
  $("#stat-col").innerHTML =
    st(t("Baús"), total, C.gold, [delta>=0?C.green:C.red, t("{0} vs sua média", `${delta>=0?"+":""}${delta}`)], true, 0) +
    st("K / D / A", m.hasKda ? kdaText(m.kills, m.deaths, m.assists, true) : (m.kills ?? "-"), C.red,
       m.hasKda ? [C.muted, t("{0} derrubadas · K/D {1}", m.knocks ?? 0, kdRatio(m.kills, m.deaths))] : [C.muted, t("atualizando…")], true, .06) +
    st(t("Dano em jogadores"), m.damage ?? "-", C.red, m.revives ? [C.muted, t(m.revives===1 ? "{0} reanimação" : "{0} reanimações", m.revives)] : null, false, .12) +
    st(t("Abertos"), total-broken, C.blue, null, false, .18) +
    st(t("Quebrados"), broken, C.blue, null, false, .24) +
    st(t("Enterrados"), buried, C.teal, null, false, .30) +
    st(t("Intervalo médio"), gAvg != null ? gAvg+"s" : "-", C.purple, null, false, .36);

  // visão da partida
  const dur = m.duration || Math.max(1,...m.chests.map(c=>c.t));
  const ticks = [0,.25,.5,.75,1].map(f=>`<div class="tick" style="left:${f*100}%"></div><div class="tlabel" style="left:${f*100}%">${hms(dur*f)}</div>`).join("");
  const marks = m.chests.map(c=>`<div class="mk ${c.broken?"broken":""}" style="left:${Math.min(100,c.t/dur*100)}%" title="${hms(c.t)} ${esc(c.kind)}"></div>`).join("");
  const cats = {weapon:0,heal:0,ammo:0,util:0};
  m.chests.forEach(c=>c.loot.forEach(l=>cats[l.cat]++));
  const totIt = Object.values(cats).reduce((a,b)=>a+b,0)||1;
  const catDef = [["weapon",t("Armas"),C.blue],["heal",t("Curas / escudo"),C.teal],["ammo",t("Munição"),C.gold],["util",t("Utilitários"),C.purple]];
  $("#overview-card").innerHTML = `<h3>${t("Linha do tempo")}</h3>
    <div class="timeline"><div class="axis"></div>${ticks}${marks}</div>
    <div class="legend"><span>${t("<b>{0}</b> baús", total)}</span><span>${t("intervalo médio <b>{0}s</b>", gAvg ?? "-")}</span>
      <span class="lg"><i class="ds"></i> ${t("aberto")}</span><span class="lg"><i class="ds o"></i> ${t("quebrado")}</span></div>
    <div class="loot"><h3 style="margin:18px 0 6px">${t("Loot dos baús")}</h3>
    ${catDef.map(([k,lbl,col])=>`<div class="lrow"><div class="lname">${lbl}</div>
      <div class="bar"><i style="background:${col}" data-w="${cats[k]/totIt*100}"></i></div><div class="lval">${cats[k]}</div></div>`).join("")}</div>`;

  // esquadrão (tabela)
  const dash = v => v == null ? "–" : v;
  const rows = [[DATA.player||t("Você"), total, total-broken, broken, m.skin, true, m.kills, m.hasKda ? m.deaths : null, m.assists, m.knocks]]
    .concat(m.mates.map(t=>[t.name, t.total, t.open, t.broken, t.skin, false, t.kills, t.deaths, null, t.knocks]));
  $("#squad-card").innerHTML = `<h3>${t("Esquadrão")} ${m.mates.length ? "" : "<span class='h3-sub'>solo</span>"}</h3>
    <div class="squad"><table><thead><tr><th>${t("Jogador")}</th><th>${t("Baús")}</th><th>${t("Abriu")}</th><th>${t("Quebr.")}</th><th class="sep">K</th><th>D</th><th>A</th><th>${t("Derrub.")}</th></tr></thead>
    <tbody>${rows.map(([nm,t,o,b,sk,isMe,k,d,a,kn])=>`<tr class="${isMe?"me":""}">
      <td><img src="${skinUrl(sk,"smallicon")}" alt="" onerror="this.style.visibility='hidden'">${esc(nm).slice(0,20)}</td>
      <td class="num">${t}</td><td class="num">${o}</td><td class="num">${b}</td>
      <td class="num sep">${dash(k)}</td><td class="num">${dash(d)}</td><td class="num">${dash(a)}</td><td class="num">${dash(kn)}</td></tr>`).join("")}</tbody></table></div>
    ${m.mates.length ? `<p class="squad-note">⚠ ${t("Baús dos aliados são parciais (o replay só registra os que eles abriram <b>perto de você</b>). Abates e mortes são exatos; assistências o jogo só grava para você.")}</p>` : ""}`;

  // lista detalhada
  let prev = null;
  const trs = m.chests.map((c,i)=>{
    const gap = prev==null ? "-" : `+${r1(c.t-prev)}s`; prev = c.t;
    const loot = c.loot.slice(0,4).map(l=>`<span class="rar" style="color:${RAR_COL[l.rar]||"#fff"}">${esc(l.name)}</span>`).join(", ");
    return `<tr><td class="mono">${i+1}</td><td class="mono">${hms(c.t)}</td><td class="mono">${gap}</td>
      <td>${esc(c.kind)}</td><td><span class="pill">${c.broken?t("Quebrou"):t("Abriu")}</span></td><td>${loot}</td></tr>`;
  }).join("");
  $("#detail-body").innerHTML = `<table><thead><tr><th>#</th><th>${t("Tempo")}</th><th>${t("Intervalo")}</th><th>${t("Tipo")}</th><th>${t("Ação")}</th><th>Loot</th></tr></thead><tbody>${trs}</tbody></table>`;
  $("#detail-card").classList.toggle("open", EXPANDED);

  // gráficos
  const recent = ms.slice(-12);
  $("#last-charts").innerHTML =
    chartCard(t("Baús por partida (recentes)"), barChart(recent.map(x=>x.chests.length), recent.map(x=>ddmm(new Date(x.when))), C.blue)) +
    chartCard(t("Tempo médio entre baús (menor = melhor)"), lineChart(recent.map(x=>{const gg=gaps(x);return gg.length?r1(avg(gg)):null;}).filter(v=>v!=null)));

  const scope = $("#page-last");
  animateCounts(scope);
  requestAnimationFrame(()=>scope.querySelectorAll(".bar i, .xp-bar i").forEach(i=>i.style.width=Math.min(100,i.dataset.w)+"%"));
}

/* ---------- Carreira ---------- */
function renderDash(){
  const ms = DATA.matches;
  const total = ms.reduce((a,m)=>a+m.chests.length,0);
  const broken = ms.reduce((a,m)=>a+m.chests.filter(c=>c.broken).length,0);
  const n = ms.length;
  const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = {};
  ms.forEach(m=>{const k=dayKey(new Date(m.when)); byDay[k]=(byDay[k]||0)+m.chests.length;});
  const today = new Date();
  const todayN = byDay[dayKey(today)]||0;
  let weekN=0; for(let i=0;i<7;i++){const d=new Date(today);d.setDate(today.getDate()-i);weekN+=byDay[dayKey(d)]||0;}
  const active = Object.values(byDay).filter(v=>v>0);
  const allGaps = ms.flatMap(gaps);
  const cpms = ms.filter(m=>m.duration).map(m=>m.chests.length/(m.duration/60));
  const wins = ms.filter(m=>m.placement===1).length;
  $("#dash-sub").textContent = t("{0} partidas analisadas  •  {1} baús no total", n, total);

  $("#dash-kpis").innerHTML =
    st(t("Baús no total"), total, C.gold, null, true) + st(t("Partidas"), n, C.blue) + st(t("Média / partida"), r1(total/n), C.green) +
    st(t("Hoje"), todayN, C.blue) + st(t("Últimos 7 dias"), weekN, C.purple) + st(t("Média / dia"), active.length?r1(avg(active)):"-", C.teal) +
    st(t("Melhor partida"), Math.max(...ms.map(m=>m.chests.length)), C.gold) + st(t("Quebrados"), total?Math.round(100*broken/total)+"%":"-", C.blue) +
    st(t("Entre baús"), allGaps.length?r1(avg(allGaps))+"s":"-", C.purple) + st(t("Baús / min"), cpms.length?r1(avg(cpms)):"-", C.teal) +
    st(t("Vitórias"), wins, C.gold);

  // KDA (só partidas já analisadas com KDA)
  const kms = ms.filter(m=>m.hasKda);
  const K = kms.reduce((a,m)=>a+(m.kills||0),0), D = kms.reduce((a,m)=>a+(m.deaths||0),0);
  const A = kms.reduce((a,m)=>a+(m.assists||0),0), KN = kms.reduce((a,m)=>a+(m.knocks||0),0);
  const dmg = kms.filter(m=>m.damage!=null).map(m=>m.damage);
  $("#dash-kda").innerHTML = kms.length
    ? st(t("K / D / A total"), `${K} / ${D} / ${A}`, C.red, [C.muted, t("{0} partidas", kms.length)], true) +
      st("K/D", kdRatio(K, D), C.red) + st(t("Abates / partida"), r1(K/kms.length), C.red) +
      st(t("Derrubadas"), KN, C.purple) + st(t("Dano médio"), dmg.length?Math.round(avg(dmg)):"-", C.gold) +
      st(t("Melhor (abates)"), Math.max(...kms.map(m=>m.kills||0)), C.gold)
    : `<p class="sub">${t("Atualizando o KDA das partidas antigas…")}</p>`;

  // armário: skins usadas
  const by = {};
  for(const m of ms){ if(!m.skin) continue; const g = by[m.skin] ??= {n:0, c:0, last:0, k:0, kn:0}; g.n++; g.c += m.chests.length; g.last = Math.max(g.last, Date.parse(m.when)); if(m.hasKda){ g.k += m.kills||0; g.kn++; } }
  const ids = Object.keys(by).sort((a,b)=>by[b].n-by[a].n || by[b].last-by[a].last);
  $("#locker").innerHTML = ids.length ? ids.map(id=>{
    const info = skinInfo(id), [c1,c2] = skinColors(info), g = by[id];
    return `<div class="item" style="--c1:${c1};--c2:${c2}" title="${esc(info?.seriesName || info?.rarityName || "")}">
      <img src="${skinUrl(id,"icon")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <div class="it-badge">${g.n}×</div>
      <div class="it-band"><div class="it-name">${esc(info?.name || id.replace(/^(cid_|character_)/,"").replace(/_/g," "))}</div>
      <div class="it-meta">${g.kn ? t("{0} baús · {1} abates / partida", r1(g.c/g.n), r1(g.k/g.kn)) : t("{0} baús / partida", r1(g.c/g.n))}</div></div><div class="it-rar"></div></div>`;
  }).join("") : `<p class="sub">${t("As skins aparecem aqui conforme o log do Fortnite registra suas partidas.")}</p>`;

  const days=[]; for(let i=13;i>=0;i--){const d=new Date(today);d.setDate(today.getDate()-i);days.push(d);}
  const effVals = ms.slice(-20).map(m=>{const g=gaps(m);return g.length?r1(avg(g)):null;}).filter(v=>v!=null);
  $("#dash-charts").innerHTML =
    chartCard(t("Baús por dia (últimos 14 dias)"), barChart(days.map(d=>byDay[dayKey(d)]||0), days.map(ddmm), C.blue)) +
    chartCard(t("Tempo médio entre baús (menor = melhor)"), lineChart(effVals));
  animateCounts($("#page-dash"));
}

/* ---------- Caça ao Tesouro ---------- */
// Probabilidade de achar pelo menos 1 em n baús: 1-(1-p)^n. Cada baú é um sorteio independente.
const EV_PACES = [5, 10, 15, 20, 30];
const EV_FOUND_KEY = "chesthud.treasureFound", EV_EXTRA_KEY = "chesthud.treasureExtraChests";
let EV_PACE = null;   // partidas por dia na projeção (null = seu ritmo atual)
const evFound = () => { try { return JSON.parse(localStorage.getItem(EV_FOUND_KEY)) || {}; } catch(e){ return {}; } };
const evExtra = () => Math.max(0, parseInt(localStorage.getItem(EV_EXTRA_KEY) || "0", 10) || 0);
const atLeastOne = (p, n) => n > 0 && p > 0 ? 1 - Math.exp(n * Math.log1p(-p)) : 0;
const fmtN = n => Math.round(n).toLocaleString(LOC);
const oneIn = p => p > 0 ? t("1 em {0}", fmtN(1/p)) : "—";
function pct(p){
  const v = p*100;
  const s = v >= 99.5 ? ">99" : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(2) : v > 0 ? "<0.01" : "0";
  return s.replace(".", DEC) + "%";
}
function dur(ms){
  if(ms <= 0) return t("agora");
  const m = Math.floor(ms/60000), d = Math.floor(m/1440), h = Math.floor(m%1440/60), mm = m%60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(mm).padStart(2,"0")}min` : `${mm}min`;
}
const evWhen = ts => new Date(ts).toLocaleString(LOC,{weekday:"short", day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
const evHour = ts => new Date(ts).toLocaleTimeString(LOC,{hour:"2-digit", minute:"2-digit"});

// chance por baú deste tesouro no instante t (partida normal, sem Hora do Tesouro)
function evItemP(item, w, t){
  const E = EVENT;
  if(t < E.start || t >= E.end) return 0;
  const inWeek = t >= E.weekStarts[w] && (w+1 >= E.weekStarts.length || t < E.weekStarts[w+1]);
  if(!inWeek && t < E.golden) return 0;     // fora da semana dele, só volta na Semana Dourada
  if(item.kind === "outfit") return 1/(t >= E.golden ? E.odds.outfitGolden : E.odds.outfit);
  return 1/E.odds[item.kind];
}

function evStats(){
  const E = EVENT, now = Date.now();
  const ms = DATA.matches.filter(m => { const t = Date.parse(m.when); return t >= E.start && t < E.end; });
  const times = ms.flatMap(m => { const t0 = Date.parse(m.when); return m.chests.map(c => t0 + (c.t||0)*1000); });
  const base = ms.length ? ms : DATA.matches;
  const perMatch = base.length ? base.reduce((a,m)=>a+m.chests.length,0)/base.length : 0;
  // ritmo: partidas por dia ativo (últimos 7 dias) e tempo real por partida (fila + lobby + jogo)
  const recent = DATA.matches.filter(m => now - Date.parse(m.when) < 7*864e5);
  const days = new Set(recent.map(m => new Date(m.when).toDateString()));
  const perDay = days.size ? recent.length/days.size : 0;
  const starts = DATA.matches.map(m => Date.parse(m.when)).sort((a,b)=>a-b);
  const cyc = []; for(let i=1;i<starts.length;i++){ const d = (starts[i]-starts[i-1])/60000; if(d > 5 && d < 45) cyc.push(d); }
  cyc.sort((a,b)=>a-b);
  const cycleMin = cyc.length ? cyc[Math.floor(cyc.length/2)] : (avg(base.map(m=>m.duration||0))/60 + 4) || 24;
  const first = ms.length ? Math.min(...ms.map(m=>Date.parse(m.when))) : null;
  return {now, ms, times, perMatch, perDay, cycleMin, perHour: perMatch*60/cycleMin, first, extra: evExtra()};
}

function evCyclePace(dir){
  const s = evStats();
  const cur = EV_PACE ?? Math.max(1, Math.round(s.perDay));
  const opts = [...new Set([...EV_PACES, Math.max(1, Math.round(s.perDay))])].sort((a,b)=>a-b);
  let i = opts.indexOf(cur); i = (i + dir + opts.length) % opts.length;
  EV_PACE = opts[i]; renderEvent();
}

function renderEvent(){
  const E = EVENT, S = evStats(), now = S.now, found = evFound();
  const nHud = S.times.length, nAll = nHud + S.extra;
  const pTok = 1/E.odds.token;
  const tokNow = atLeastOne(pTok, nAll);
  const th = E.treasureHours.find(h => h.end > now);
  const live = th && now >= th.start;
  const ended = now >= E.end;

  // tesouro por tesouro: chance de já ter achado com os seus baús (pelo horário de cada baú)
  // quantas partidas você jogou com cada skin (pelo nome), pra destacar a versão dourada dela
  const used = {}; for(const m of DATA.matches){ const nm = (skinInfo(m.skin)?.name || "").toLowerCase(); if(nm) used[nm] = (used[nm]||0)+1; }
  const usedCount = re => Object.entries(used).reduce((a,[nm,c]) => a + (new RegExp(re).test(nm) ? c : 0), 0);
  let expItems = 0, nFound = 0, mainItem = null;
  const items = E.weeks.flatMap((wk, w) => wk.items.map((it, j) => {
    const id = `w${w+1}-${it.kind}`;
    let logq = 0; for(const t of S.times){ const p = evItemP(it, w, t); if(p) logq += Math.log1p(-p); }
    const had = 1 - Math.exp(logq);
    expItems += had;
    const isFound = !!found[id]; if(isFound) nFound++;
    const uses = it.match ? usedCount(it.match) : 0, isMain = uses > 0;
    const o = {...it, id, w, had, isFound, isMain, uses, pNow: evItemP(it, w, Math.min(Math.max(now, E.start), E.end-1))};
    if(isMain && !isFound && (!mainItem || uses > mainItem.uses)) mainItem = o;   // a skin sua que você mais usa
    return o;
  }));
  const left = k => items.filter(i => i.kind === k && !i.isFound);
  const expGizmo = nHud / E.odds.gizmo;

  // ---- hero ----
  const firstTxt = S.first ? ddmm(new Date(S.first)) : "—";
  $("#ev-hero").innerHTML = `
    <div class="ev-token"><img src="${E.token.img}" alt=""></div>
    <div class="ev-main">
      <div class="ev-kicker">${tx(E.name).toUpperCase()} · ${ended ? t("ENCERRADO") : now >= E.golden ? t("SEMANA DOURADA") : t("EM ANDAMENTO")}</div>
      <div class="ev-title">${tx(E.token.name)} <small>${tx(E.token.sub)}</small></div>
      <div class="ev-big">${pct(tokNow)}</div>
      <div class="ev-bigsub">${t("de chance de você já ter achado o token com <b>{0}</b> baús", fmtN(nAll))}
        ${S.extra ? t("({0} do HUD + {1} de antes)", fmtN(nHud), fmtN(S.extra)) : t("(registrados pelo HUD desde {0})", firstTxt)}</div>
      <div class="ev-odds">${t("{0} por baú · {1} na Hora do Tesouro", oneIn(pTok), oneIn(pTok*E.boost.token))}
        <button class="ev-btn" id="ev-extra">${S.extra ? t("Editar baús de antes do HUD") : t("Somar baús de antes do HUD")}</button></div>
    </div>
    <div class="ev-clocks">
      ${th ? `<div class="ev-clock ${live?"live":""}"><span>${live ? t("HORA DO TESOURO — AGORA!") : t("HORA DO TESOURO")}</span>
        <b>${live ? t("termina em {0}", dur(th.end-now)) : dur(th.start-now)}</b><em>${evWhen(th.start)} – ${evHour(th.end)}</em></div>` : ""}
      <div class="ev-clock"><span>${ended ? t("EVENTO") : t("FIM DO EVENTO")}</span><b>${ended ? t("encerrado") : dur(E.end-now)}</b><em>${evWhen(E.end)}</em></div>
      ${now >= E.golden && !ended ? `<div class="ev-gold">${t("Semana Dourada: os tesouros das 5 semanas estão nos baús e o traje dourado sai 2× mais fácil")}</div>` : ""}
    </div>`;
  $("#ev-extra").onclick = () => {
    const v = prompt(t("Quantos baús você abriu na temporada ANTES de usar o HUD? (só entra na chance do token)"), S.extra || "");
    if(v !== null){ localStorage.setItem(EV_EXTRA_KEY, String(Math.max(0, parseInt(v,10) || 0))); renderEvent(); }
  };

  // ---- KPIs ----
  $("#ev-kpis").innerHTML =
    st(t("Baús no evento"), nHud, C.gold, [C.muted, t("{0} partidas desde {1}", S.ms.length, firstTxt)], true, 0) +
    st(t("Baús / partida"), r1(S.perMatch), C.blue, null, false, .04) +
    st(t("Baús / hora"), Math.round(S.perHour), C.teal, [C.muted, t("~{0} min por partida com fila", Math.round(S.cycleMin))], false, .08) +
    st(t("Tesouros esperados"), r1(expItems + expGizmo), C.purple, [C.muted, t("{0} bugigangas + {1} itens", r1(expGizmo), r1(expItems))], false, .12) +
    st(t("Marcados como achados"), `${nFound} / ${items.length}`, C.green, [C.muted, t("clique nos tesouros abaixo")], false, .16);

  // ---- Hora do Tesouro ----
  if(th){
    const mins = (th.end - Math.max(now, th.start))/60000;
    const n = S.perHour * mins/60;
    const tokTH = atLeastOne(pTok*E.boost.token, n), tokNorm = atLeastOne(pTok, n);
    const cars = left("car").length, outs = left("outfit").length;
    const carTH = atLeastOne(E.boost.car/E.odds.car, n*cars);
    const outTH = atLeastOne(E.boost.outfit/E.odds.outfitGolden, n*outs);
    const mainTH = mainItem && !mainItem.isFound ? atLeastOne(E.boost.outfit/E.odds.outfitGolden, n) : null;
    $("#ev-hour").innerHTML = `<h3>${t("Hora do Tesouro")} <span class="h3-sub">${evWhen(th.start)} – ${evHour(th.end)}</span></h3>
      <p class="ev-p">${t("Jogando a janela inteira no seu ritmo ({0} baús/h) você abre <b>~{1} baús</b>.", Math.round(S.perHour), fmtN(n))}
        ${t("Cada baú vale <b>{0}×</b> pro token, <b>{1}×</b> pros carros e <b>{2}×</b> pros trajes dourados.", E.boost.token, E.boost.car, E.boost.outfit)}</p>
      ${evRow(t("Token (Acesso à Loja Pirata)"), tokTH, t("sem o bônus seria {0}", pct(tokNorm)), E.token.img)}
      ${cars ? evRow(t("Algum carro dourado ({0} restantes)", cars), carTH, t("{0} por carro", oneIn(E.boost.car/E.odds.car)), "img/event/prize-urus.webp") : ""}
      ${outs ? evRow(t("Algum traje dourado ({0} restantes)", outs), outTH, t("{0} por traje", oneIn(E.boost.outfit/E.odds.outfitGolden)), "img/event/25303.jpg") : ""}
      ${mainTH != null ? evRow(t("{0} (skin que você usa)", tx(mainItem.name)), mainTH, t("só ela"), mainItem.img, true) : ""}
      <p class="ev-tip">${t("Dica: na Hora do Tesouro cada minuto conta 1,5× a 10×. Pouse onde tem muito baú (aba Mapa) e não perca tempo no fim da partida.")}</p>`;
  } else {
    $("#ev-hour").innerHTML = `<h3>${t("Hora do Tesouro")}</h3><p class="ev-p">${t("Não há mais Horas do Tesouro anunciadas.")}</p>`;
  }

  // ---- Projeção até o fim ----
  const pace = EV_PACE ?? Math.max(1, Math.round(S.perDay));
  const daysLeft = Math.max(0, (E.end - now)/864e5);
  const futMatches = pace * daysLeft, fut = futMatches * S.perMatch;
  const carsL = left("car").length;
  const opts = [...new Set([...EV_PACES, Math.max(1, Math.round(S.perDay))])].sort((a,b)=>a-b);
  $("#ev-proj").innerHTML = `<h3>${t("Até o fim do evento")} <span class="h3-sub">${ended ? t("encerrado") : t("faltam {0}", dur(E.end-now))}</span></h3>
    <div class="ev-pace">${t("Partidas por dia:")} ${opts.map(o=>`<button class="ev-chip ${o===pace?"on":""}" data-pace="${o}">${o}${o===Math.max(1,Math.round(S.perDay))?`<small>${t("seu ritmo")}</small>`:""}</button>`).join("")}<span class="btn-a">A</span></div>
    <p class="ev-p">${t("{0} partidas → <b>~{1} baús</b> a mais (fora a Hora do Tesouro).", fmtN(futMatches), fmtN(fut))}</p>
    ${evRow(t("Token daqui até o fim"), atLeastOne(pTok, fut), t("na temporada toda: {0}", pct(atLeastOne(pTok, nAll + fut))), E.token.img)}
    ${carsL ? evRow(t("Algum carro dourado ({0} restantes)", carsL), atLeastOne(1/E.odds.car, fut*carsL), "", "img/event/prize-g-class-2.webp") : ""}
    ${mainItem && !mainItem.isFound ? evRow(t("{0} (skin que você usa)", tx(mainItem.name)), atLeastOne(1/E.odds.outfitGolden, fut), "", mainItem.img, true) : ""}`;
  document.querySelectorAll("#ev-proj .ev-chip").forEach(b => b.onclick = () => { EV_PACE = +b.dataset.pace; renderEvent(); });

  // ---- choque de realidade ----
  const need = p => Math.log(0.5)/Math.log1p(-p);
  const n50 = need(pTok), m50 = n50/(S.perMatch||1), d50 = m50/(pace||1);
  const nAny = Math.log(0.5)/Math.log1p(-1/21);
  $("#ev-real").innerHTML = `<h3>${t("Choque de realidade")}</h3>
    <div class="ev-real">
      <div><b>${fmtN(n50)}</b><span>${t("baús pra ter 50% de chance do token")}</span></div>
      <div><b>${fmtN(m50)}</b><span>${t("partidas no seu ritmo ({0} baús cada)", r1(S.perMatch))}</span></div>
      <div><b>${d50 >= 365 ? t("{0} anos", r1(d50/365).toString().replace(".", DEC)) : t("{0} dias", fmtN(d50))}</b><span>${t("jogando {0} partidas por dia", pace)}</span></div>
      <div><b>${t("1 em {0}", 21)}</b><span>${t("baús tem <i>algum</i> tesouro (50% de chance a cada {0} baús) — quase sempre bugiganga ou tela", fmtN(nAny))}</span></div>
    </div>
    <p class="ev-tip">${t("Abrir mais baús não “acumula” sorte: cada baú é um sorteio novo. O que muda a sua chance é a quantidade de baús — por isso a Hora do Tesouro e pousos com muitos baús fazem diferença.")}</p>`;

  // ---- tesouros por semana ----
  $("#ev-found-sub").textContent = t("chance de cada um já ter caído pra você · clique pra marcar o que achou");
  $("#ev-weeks").innerHTML = E.weeks.map((wk, w) => {
    const start = ddmm(new Date(E.weekStarts[w]));
    const cur = now >= E.weekStarts[w] && (w+1 >= E.weekStarts.length || now < E.weekStarts[w+1]);
    return `<div class="ev-week ${cur?"cur":""}">
      <div class="ev-wh" style="background-image:url(${wk.crew})"><b>${t("SEMANA {0}", w+1)}</b><span>${start}${cur?" · "+t("ATUAL"):""}</span></div>
      ${items.filter(i=>i.w===w).map(i => `
        <button class="ev-item k-${i.kind} ${i.isFound?"found":""} ${i.isMain?"main":""}" data-id="${i.id}" title="${i.isFound?t("Desmarcar"):t("Marcar como achado")}">
          <img src="${i.img}" alt="" loading="lazy">
          <div class="ev-it">
            <div class="ev-in">${esc(tx(i.name))}</div>
            <div class="ev-ik">${tx(i.sub || E.kinds[i.kind])}${i.isMain?` <em>${t("VOCÊ USA · {0}×", i.uses)}</em>`:""}</div>
            <div class="ev-io">${i.isFound ? "✔ " + t("ACHEI") : t("{0} agora · você: <b>{1}</b>", oneIn(i.pNow), pct(i.had))}</div>
          </div>
        </button>`).join("")}
    </div>`;
  }).join("");
  document.querySelectorAll("#ev-weeks .ev-item").forEach(b => b.onclick = () => {
    const f = evFound(); if(f[b.dataset.id]) delete f[b.dataset.id]; else f[b.dataset.id] = Date.now();
    localStorage.setItem(EV_FOUND_KEY, JSON.stringify(f)); renderEvent();
  });
  $("#ev-src").innerHTML = t("EV_SRC");
  animateCounts($("#page-event"));
}

function evRow(label, p, sub, img, hl){
  return `<div class="ev-row ${hl?"hl":""}"><img src="${img}" alt=""><div class="ev-rl"><b>${esc(label)}</b><span>${sub||""}</span></div>
    <div class="ev-rp">${pct(p)}</div><div class="ev-bar"><i style="width:${Math.max(0.8, Math.min(100, p*100))}%"></i></div></div>`;
}

/* ---------- Ranking online ---------- */
const RK = {mode: "all", period: "30d", res: null, key: "", t: 0, busy: false, sort: "avg", q: ""};
// colunas do Top 100 (todas ordenáveis; o # continua sendo a posição no ranking de baús)
const RK_COLS = [
  {k: "avg",   label: "Média de baús",     sub: "por partida"},
  {k: "best",  label: "Recorde de baús",   sub: "numa partida"},
  {k: "kpm",   label: "Abates",            sub: "por partida"},
  {k: "bestk", label: "Recorde de abates", sub: "numa partida"},
  {k: "n",     label: "Partidas",          sub: "jogadas"},
  {k: "wins",  label: "Vitórias",          sub: "1º lugar"},
];
const RK_MODES = ["all", "solo", "duo", "trio", "squad"];
const RK_MODE_NAME = {all: t("todos os modos"), solo: t("solo"), duo: t("dupla"), trio: t("trio"), squad: t("quarteto")};
const fmt1 = v => (Math.round(v*10)/10).toLocaleString(LOC, {minimumFractionDigits: 1, maximumFractionDigits: 1});

async function rkFetch(force, fresh){
  const key = RK.mode + "|" + RK.period;
  if(RK.busy || (!force && RK.key === key && Date.now() - RK.t < 60000)) return;
  RK.busy = true;
  try{
    const r = await fetch(`/api/ranking?mode=${RK.mode}&period=${RK.period}${fresh ? "&fresh=1" : ""}`, {cache: "no-store"});
    const res = await r.json();
    if(key === RK.mode + "|" + RK.period){ RK.res = res; RK.key = key; RK.t = Date.now(); }
  }catch(e){ RK.res = {error: t("sem conexão com o Chest HUD")}; }
  RK.busy = false;
  if(PAGE === "rank") renderRank();
  if(RK.key !== RK.mode + "|" + RK.period) rkFetch(true);   // trocou o filtro enquanto carregava
}
function rkSet(kind, v){
  RK[kind] = v;
  document.querySelectorAll(`#rk-${kind} .seg-btn`).forEach(b => b.classList.toggle("active", b.dataset.v === v));
  renderRank();
}
function rkCycle(dir){ rkSet("mode", RK_MODES[(RK_MODES.indexOf(RK.mode) + dir + RK_MODES.length) % RK_MODES.length]); }
document.querySelectorAll("#rk-mode .seg-btn").forEach(b => b.addEventListener("click", () => rkSet("mode", b.dataset.v)));
document.querySelectorAll("#rk-period .seg-btn").forEach(b => b.addEventListener("click", () => rkSet("period", b.dataset.v)));
function rkSort(k){
  RK.sort = k;
  document.querySelectorAll("#rk-sort .rk-chip").forEach(b => b.classList.toggle("on", b.dataset.k === k));
  rkTable();
}
document.querySelectorAll("#rk-sort .rk-chip").forEach(b => b.addEventListener("click", () => rkSort(b.dataset.k)));
$("#rk-search").addEventListener("input", e => { RK.q = e.target.value.trim().toLowerCase(); rkTable(); });
const fmtK = v => v == null ? "–" : fmt1(v);   // abates: "–" pra quem ainda não mandou (app antigo)

// só a tabela (a busca redesenha só ela, sem perder o foco do campo)
function rkTable(){
  const fresh = RK.key === RK.mode + "|" + RK.period;
  const R = fresh ? RK.res : null, rk = R && R.ranking, me = rk && rk.me;
  const where = `${RK.mode === "all" ? "" : t(" em {0}", RK_MODE_NAME[RK.mode])}${RK.period === "30d" ? t(" nos últimos 30 dias") : ""}`;
  const all = (rk && rk.rows) || [];
  $("#rk-upd").textContent = rk ? t("atualiza a cada minuto") : "";
  let body;
  if(R && R.error && !rk) body = `<p class="sub">${t("Não deu para carregar o ranking agora ({0}). Tenta de novo em instantes.", esc(R.error))}</p>`;
  else if(!rk) body = `<p class="sub">${t("Carregando…")}</p>`;
  else if(!all.length) body = `<p class="sub">${t("Ninguém tem {0} partidas{1} ainda. Seja o primeiro!", rk.min, where)}</p>`;
  else {
    const k = RK.sort;
    const rows = all.filter(r => !RK.q || r.name.toLowerCase().includes(RK.q))
      .sort((a, b) => k === "avg" ? a.rank - b.rank : ((b[k] ?? -1) - (a[k] ?? -1)) || a.rank - b.rank);
    const cell = (r, c) => c.k === "avg" ? `<span class="rk-avg">${fmt1(r.avg)}</span>`
      : c.k === "kpm" ? fmtK(r.kpm) : (r[c.k] ?? "–") || (c.k === "wins" ? "–" : 0);
    body = rows.length ? `<div class="hist rk-list"><table><thead><tr><th class="c">#</th><th>${t("Jogador")}</th>
      ${RK_COLS.map(c => `<th class="c sortable ${c.k === k ? "on" : ""}" data-k="${c.k}" title="${t("Ordenar por esta coluna")}">${t(c.label)}<small>${t(c.sub)}</small></th>`).join("")}</tr></thead><tbody>
    ${rows.map(r => `<tr class="${me && me.id === r.id ? "sel" : ""}"><td class="num c ${r.rank <= 3 ? "gold" : ""}">${r.rank}</td>
      <td><div class="rk-name"><img src="${skinUrl(r.skin, "smallicon")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(r.name)}</span>${me && me.id === r.id ? `<em>${t("você")}</em>` : ""}</div></td>
      ${RK_COLS.map(c => `<td class="num c ${c.k === k ? "on" : ""}">${cell(r, c)}</td>`).join("")}</tr>`).join("")}
    </tbody></table></div>` : `<p class="sub">${t("Nenhum jogador com “{0}” no Top 100.", esc(RK.q))}</p>`;
  }
  $("#rk-table").innerHTML = body;
  $("#rk-table").querySelectorAll("th.sortable").forEach(th => th.addEventListener("click", () => rkSort(th.dataset.k)));
}

function renderRank(){
  rkFetch(false);
  const fresh = RK.key === RK.mode + "|" + RK.period;
  const R = fresh ? RK.res : null, rk = R && R.ranking, st = (RK.res && RK.res.state) || {}, me = rk && rk.me;
  const off = st.enabled === false;
  const rkInfo = id => (R && R.skinInfo && R.skinInfo[id]) || skinInfo(id);
  const where = `${RK.mode === "all" ? "" : t(" em {0}", RK_MODE_NAME[RK.mode])}${RK.period === "30d" ? t(" nos últimos 30 dias") : ""}`;
  $("#rk-sub").textContent = rk
    ? t("Média de baús por partida · {0} · {1} · mínimo {2} partidas · {3} no ranking", RK_MODE_NAME[RK.mode],
        RK.period === "30d" ? t("últimos 30 dias") : t("desde o início"), rk.min, rk.total)
    : t("Média de baús por partida");

  // estatística com rótulo (deixa claro o que é baú, partida ou vitória)
  const stat = (v, label, cls = "") => `<div class="rk-st ${cls}"><b>${v}</b><span>${label}</span></div>`;
  const statsOf = r => stat(fmt1(r.avg), t("baús / partida"), "gold") + stat(r.best, t("recorde de baús")) +
    stat(fmtK(r.kpm), t("abates / partida"), "red") + stat(r.n, t("partidas")) + stat(r.wins || 0, t("vitórias"));

  // card "você"
  let you;
  if(off){
    you = `<div class="rk-you off"><div class="rk-you-l">${t("VOCÊ")}</div><b class="rk-you-msg">${t("Fora do ranking")}</b>
      <span class="rk-you-sub">${t('Ligue "Participar do ranking" lá embaixo para aparecer.')}</span>`;
  } else if(!rk){
    you = `<div class="rk-you"><div class="rk-you-l">${t("VOCÊ")}</div><b class="rk-you-msg rk-wait">${R && R.error ? t("Sem conexão") : t("Carregando…")}</b>`;
  } else if(me && me.rank){
    you = `<div class="rk-you"><div class="rk-you-l">${t("SUA POSIÇÃO")}</div>
      <div class="rk-you-pos"><small>#</small>${me.rank}<em>${t("de {0}", rk.total)}</em></div>
      <div class="rk-stats">${statsOf(me)}</div>`;
  } else {
    const n = (me && me.n) || 0, need = rk.min;
    you = `<div class="rk-you"><div class="rk-you-l">${t("VOCÊ")}</div>
      <b class="rk-you-msg">${n ? t(need - n > 1 ? "Faltam {0} partidas" : "Falta {0} partida", need - n) : t("Ainda sem partidas aqui")}</b>
      <div class="xp-bar"><i style="width:${Math.min(100, n / need * 100)}%"></i></div>
      <span class="rk-you-sub">${t("{0} de {1} partidas{2} para entrar no ranking", n, need, where)}</span>`;
  }
  if(!off && st.state === "syncing") you += `<p class="rk-sync">${t("Enviando suas partidas…")}${st.pending ? " " + t("faltam {0}", st.pending) : ""}</p>`;
  you += `</div>`;

  // pódio (2º, 1º, 3º)
  const rows = (rk && rk.rows) || [];
  const medal = ["ouro", "prata", "bronze"];
  const pod = [1, 0, 2].map(i => [i + 1, rows[i]]).map(([pos, r]) => {
    if(!r) return `<div class="rk-pod vacant p${pos}"><div class="rk-medal ${medal[pos - 1]}">${pos}</div><span>${t("{0}º lugar vago", pos)}</span></div>`;
    const info = rkInfo(r.skin), [c1, c2] = skinColors(info);
    return `<div class="rk-pod p${r.rank} ${me && me.id === r.id ? "me" : ""}" style="--c1:${c1};--c2:${c2}">
      <div class="rk-pod-art"><img src="${skinUrl(r.skin)}" alt="" onerror="this.style.visibility='hidden'"></div>
      <div class="rk-medal ${medal[r.rank - 1]}">${r.rank}</div>
      <div class="rk-pod-info"><div class="rk-pod-name">${esc(r.name)}</div>
        <div class="rk-pod-avg">${fmt1(r.avg)}<small>${t("baús / partida")}</small></div>
        <div class="rk-pod-n">${t("recorde de {0} baús · {1} abates / partida", r.best, fmtK(r.kpm))}<br>${t("{0} partidas · {1} vitórias", r.n, r.wins || 0)}</div></div></div>`;
  }).join("");
  $("#rk-top").innerHTML = you + (rows.length ? `<div class="rk-podium">${pod}</div>` : "");

  rkTable();

  // participar
  $("#rk-opt").innerHTML = `<label class="rk-switch"><input type="checkbox" id="rk-on" ${off ? "" : "checked"}><i></i>
      <b>${t("Participar do ranking")}</b></label>
    <p>${t("RK_PRIVACY")}
      ${st.error && !off ? `<br><span class="rk-err">⚠ ${esc(st.error)}</span>` : ""}</p>`;
  $("#rk-on").onchange = async e => {
    const on = e.target.checked;
    if(!on && !confirm(t("Sair do ranking? Suas partidas serão apagadas do ranking online."))){ e.target.checked = true; return; }
    try{
      const r = await (await fetch("/api/ranking", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({enabled: on})})).json();
      if(!r.ok && r.error) alert(t("Não deu para sair do ranking agora: {0}", r.error));
    }catch(err){}
    RK.t = 0;
    setTimeout(() => rkFetch(true), on ? 5000 : 300);
  };
}

/* ---------- gráficos ---------- */
function chartCard(title,svg){return `<div class="panel chart-card"><h3>${title}</h3>${svg}</div>`;}

function barChart(vals,labels,color){
  const W=560,H=240,pl=38,pr=12,pt=20,pb=30, iw=W-pl-pr, ih=H-pt-pb;
  const mx=Math.max(1,...vals), bw=iw/vals.length;
  let g="";
  for(let i=0;i<=4;i++){const y=pt+ih*i/4;g+=`<line x1="${pl}" y1="${y}" x2="${W-pr}" y2="${y}" stroke="rgba(255,255,255,.09)"/><text x="${pl-6}" y="${y+3}" text-anchor="end" fill="#7f9fd6" font-size="9">${Math.round(mx*(1-i/4))}</text>`;}
  let bars="",vl="",lb="";
  vals.forEach((v,i)=>{
    const bh=ih*(v/mx), x=pl+i*bw+5, y=pt+ih-bh, ww=bw-10, col=(v===mx&&v>0)?C.gold:color;
    if(v>0){bars+=`<path d="M${x+4} ${y} L${x+ww} ${y} L${x+ww-4} ${pt+ih} L${x} ${pt+ih} Z" fill="${col}"/>`;
      vl+=`<text x="${x+ww/2}" y="${y-6}" text-anchor="middle" fill="#fff" font-size="11" font-family="FN,Impact" >${v}</text>`;}
    lb+=`<text x="${pl+i*bw+bw/2}" y="${H-10}" text-anchor="middle" fill="#7f9fd6" font-size="9">${labels[i]}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}">${g}${bars}${vl}${lb}</svg>`;
}

function lineChart(vals){
  const W=560,H=240,pl=42,pr=14,pt=28,pb=26, iw=W-pl-pr, ih=H-pt-pb;
  if(vals.length<2) return `<svg viewBox="0 0 ${W} ${H}"><text x="${W/2}" y="${H/2}" text-anchor="middle" fill="#7f9fd6" font-size="12">${t("Precisa de mais partidas")}</text></svg>`;
  const mn=Math.min(...vals), mx=Math.max(...vals), rng=(mx-mn)||1, step=iw/(vals.length-1);
  const pts=vals.map((v,i)=>[pl+i*step, pt+ih*((v-mn)/rng)]);
  let grid="";for(let i=0;i<=3;i++){const y=pt+ih*i/3;grid+=`<line x1="${pl}" y1="${y}" x2="${W-pr}" y2="${y}" stroke="rgba(255,255,255,.08)"/>`;}
  const line=pts.map((p,i)=>(i?"L":"M")+p[0]+" "+p[1]).join(" ");
  const area=`M${pl} ${pt+ih} `+pts.map(p=>`L${p[0]} ${p[1]}`).join(" ")+` L${pts.at(-1)[0]} ${pt+ih} Z`;
  const dots=pts.map(p=>`<rect x="${p[0]-4}" y="${p[1]-4}" width="8" height="8" transform="rotate(45 ${p[0]} ${p[1]})" fill="${C.gold}"/>`).join("");
  const trend = vals.at(-1)<vals[0]?t("melhorando"):vals.at(-1)>vals[0]?t("piorando"):t("estável");
  return `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.blue}" stop-opacity=".4"/><stop offset="1" stop-color="${C.blue}" stop-opacity="0"/></linearGradient></defs>
    ${grid}<path d="${area}" fill="url(#ag)"/><path d="${line}" fill="none" stroke="${C.blue}" stroke-width="2.6" stroke-linejoin="round"/>${dots}
    <text x="${pl}" y="${pt-12}" fill="${C.green}" font-size="10" font-weight="700">${t("melhor {0}s", mn)}</text>
    <text x="${pl}" y="${pt+ih+18}" fill="${C.red}" font-size="10" font-weight="700">${t("pior {0}s", mx)}</text>
    <text x="${W-pr}" y="${pt-12}" text-anchor="end" fill="#a9c6f5" font-size="10" font-weight="700">${t("tendência: {0}", trend)}</text></svg>`;
}

/* ---------- Mapa de Loot ---------- */
function heatColor(ratio){
  if(ratio >= 0.60) return ["255,48,52", 0.62];    // vermelho: pouse aqui
  if(ratio >= 0.40) return ["255,122,36", 0.46];   // laranja: bom pouso
  if(ratio >= 0.26) return ["255,200,80", 0.26];   // amarelo fraco
  return [null, 0];                                 // só o número sobre o mapa
}

function renderMap(){
  const cv = $("#map-canvas");
  if(!MAP || !MAP.bounds){ $("#map-sub").textContent = t("mapa indisponível (sem internet?)"); return; }
  const b = MAP.bounds, tr = MAP.transform;
  const aspect = (b[3]-b[1])/(b[2]-b[0]);
  const cardW = (cv.parentElement.clientWidth || 800) - 32;
  const maxH = Math.max(320, window.innerHeight - 290);
  let W = Math.max(420, cardW), H = W*aspect;
  if(H > maxH){ H = maxH; W = H/aspect; }
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
  cv.style.width = W+"px"; cv.style.height = H+"px";
  const g = cv.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H);
  const mToPx = (mx,my)=>[(mx-b[0])/(b[2]-b[0])*W, (my-b[1])/(b[3]-b[1])*H];
  const wToM  = (wx,wy)=>[tr.px[0]*wx+tr.px[1]*wy+tr.px[2], tr.py[0]*wx+tr.py[1]*wy+tr.py[2]];

  if(MAP_IMG && MAP_IMG.complete && MAP_IMG.naturalWidth){ g.drawImage(MAP_IMG, 0, 0, W, H); }
  else { g.fillStyle = "#0b1e5a"; g.fillRect(0,0,W,H); }

  if(MAP_MODE === "spawns"){ renderSpawnGrid(g,W,H,b); return; }

  g.fillStyle = "rgba(8,10,16,.30)"; g.fillRect(0,0,W,H);
  const m = curMatch();
  const pts = m.chests.filter(c=>c.x!=null);
  for(const c of pts){ const [mx,my]=wToM(c.x,c.y); const [x,y]=mToPx(mx,my);
    g.beginPath(); g.arc(x,y,4.5,0,7);
    if(c.broken){ g.strokeStyle=C.gold; g.lineWidth=2; g.stroke(); }
    else { g.fillStyle=C.gold; g.shadowColor=C.gold; g.shadowBlur=9; g.fill(); g.shadowBlur=0; } }
  g.textAlign="center"; g.font='13px FN, Impact, sans-serif';
  g.shadowColor="rgba(0,0,0,.9)"; g.shadowBlur=4;
  for(const p of (MAP.pois||[])){ const [x,y]=mToPx(p.coords[0],p.coords[1]);
    g.fillStyle="rgba(255,255,255,.85)"; g.beginPath(); g.arc(x,y,2,0,7); g.fill();
    g.fillStyle=p.land?"rgba(210,216,230,.9)":"#ffffff";
    g.fillText(p.name, x, y-7); }
  g.shadowBlur=0;
  $("#map-sub").textContent = t("{0} baús posicionados nesta partida · mapa v{1}", pts.length, MAP.version);
  $("#map-legend").innerHTML = `<span class="lg"><i class="ds"></i> ${t("aberto")}</span><span class="lg"><i class="ds o"></i> ${t("quebrado")}</span>`;
}

function renderSpawnGrid(g,W,H,b){
  const chests = MAP.chests || [];
  const bw = b[2]-b[0], bh = b[3]-b[1];
  const COLS = 9, ROWS = Math.max(1, Math.round(COLS * bh/bw));
  const counts = Array.from({length:ROWS}, ()=>new Array(COLS).fill(0));
  for(const c of chests){
    const cx = Math.min(COLS-1, Math.max(0, Math.floor((c[0]-b[0])/bw*COLS)));
    const cy = Math.min(ROWS-1, Math.max(0, Math.floor((c[1]-b[1])/bh*ROWS)));
    counts[cy][cx]++;
  }
  const mx = Math.max(1, ...counts.flat());
  const cellW = W/COLS, cellH = H/ROWS;
  g.fillStyle = "rgba(8,10,16,.22)"; g.fillRect(0,0,W,H);
  let redCells = 0;
  const fontPx = Math.round(Math.min(cellW,cellH) * 0.4);
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const n = counts[r][c], x = c*cellW, y = r*cellH, ratio = n/mx;
    const [col,alpha] = heatColor(ratio);
    if(col){ g.fillStyle = `rgba(${col},${alpha})`; g.fillRect(x,y,cellW,cellH); }
    if(ratio >= 0.60 && n>0) redCells++;
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
    g.strokeRect(Math.round(x)+.5, Math.round(y)+.5, Math.round(cellW), Math.round(cellH));
    if(n>0){
      g.fillStyle = "#ffffff"; g.textAlign="center"; g.textBaseline="middle";
      g.font = `${fontPx}px FN, Impact, sans-serif`;
      g.shadowColor = "rgba(0,0,0,.92)"; g.shadowBlur = 5;
      g.fillText(String(n), x+cellW/2, y+cellH/2+1);
      g.shadowBlur = 0;
    }
  }
  g.textBaseline = "alphabetic";
  $("#map-sub").textContent = t("{0} baús no mapa · grade {1}×{2} · pouse no vermelho · mapa v{3}", chests.length, COLS, ROWS, MAP.version);
  $("#map-legend").innerHTML =
    `<span class="lg"><i class="sq" style="background:#ff3034"></i> ${t("muitos baús")}</span>`+
    `<span class="lg"><i class="sq" style="background:#ff7824"></i> ${t("médio")}</span>`+
    `<span class="lg"><i class="sq" style="background:#ffc448"></i> ${t("bom")}</span>`+
    `<span class="lg">${t(redCells===1 ? "{0} zona quente" : "{0} zonas quentes", redCells)}</span>`;
}

/* ---------- interação ---------- */
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{
  try{ if("Notification" in window && Notification.permission==="default") Notification.requestPermission(); }catch(e){}
  setPage(b.dataset.page);
}));
function toggleDetail(){
  EXPANDED = !EXPANDED;
  $("#detail-card").classList.toggle("open", EXPANDED);
  if(EXPANDED) setTimeout(()=>$("#detail-card").scrollIntoView({behavior:"smooth", block:"start"}), 60);
}
$("#detail-toggle").addEventListener("click", toggleDetail);
function setMapMode(mode){
  MAP_MODE = mode;
  document.querySelectorAll("#map-seg .seg-btn").forEach(x=>x.classList.toggle("active", x.dataset.mode===mode));
  renderMap();
}
document.querySelectorAll("#map-seg .seg-btn").forEach(b=>b.addEventListener("click",()=>setMapMode(b.dataset.mode)));
let _rz; window.addEventListener("resize",()=>{clearTimeout(_rz);_rz=setTimeout(()=>{if(PAGE==="map")renderMap();},150);});
$("#folder-btn").addEventListener("click",async()=>{
  const p = prompt(t("Caminho da pasta de replays (Demos):"), DATA?.demosDir||"");
  if(p){await fetch("/api/folder",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:p})}); SIG=""; load();}
});

/* ---------- Controle (Xbox / gamepad) ---------- */
const GP_PAGES = ["last", "map", "dash", "rank", "event"];
let gpPrev = [], gpOn = false;
function gpTab(dir){ const i = GP_PAGES.indexOf(PAGE); setPage(GP_PAGES[(i+dir+GP_PAGES.length)%GP_PAGES.length]); }
function gpAction(){
  if(PAGE==="last") toggleDetail();
  else if(PAGE==="map") setMapMode(MAP_MODE==="spawns" ? "last" : "spawns");
  else if(PAGE==="event") evCyclePace(1);
  else if(PAGE==="rank") rkCycle(1);
}
function winCmd(action){ fetch("/api/window",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})}).catch(()=>{}); }

/* ---------- fechar: minimizar (volta na próxima partida) ou fechar de vez ---------- */
let ASK = false;
function askClose(){
  ASK = true;
  const el = $("#ask-close");
  el.innerHTML = `<div class="upd-box ask-box">
    <img src="img/chest-big.webp" alt="">
    <h2>${t("Fechar o Chest HUD?")}</h2>
    <div class="ask-opts">
      <button class="ask-opt" id="ask-min"><span class="gp a">A</span><b>${t("Minimizar")}</b>
        <small>${DATA && DATA.autoOpen ? t("Fica na barra de tarefas e volta sozinho quando a próxima partida acabar.") : t("Fica na barra de tarefas, lendo as partidas, até você abrir de novo.")}</small></button>
      <button class="ask-opt quit" id="ask-quit"><span class="gp y">Y</span><b>${t("Fechar de vez")}</b>
        <small>${t("Encerra o Chest HUD. As próximas partidas só aparecem quando você abrir de novo.")}</small></button>
    </div>
    <button class="mc-link" id="ask-cancel"><span class="gp b">B</span> ${t("Cancelar")}</button></div>`;
  el.classList.remove("hidden");
  $("#ask-min").onclick = () => closeChoice("minimize");
  $("#ask-quit").onclick = () => closeChoice("quit");
  $("#ask-cancel").onclick = () => closeChoice(null);
  el.onclick = e => { if(e.target === el) closeChoice(null); };
}
async function closeChoice(choice){
  ASK = false;
  $("#ask-close").classList.add("hidden");
  if(choice === "minimize") winCmd("minimize");
  else if(choice === "quit"){
    try{ await fetch("/api/quit", {method: "POST"}); }catch(e){}
    try{ window.close(); }catch(e){}
    // se a janela não fechar sozinha, avisa que o app já foi encerrado
    setTimeout(() => { document.body.innerHTML = `<div class="upd"><div class="upd-box"><h2>${t("Chest HUD fechado")}</h2>
      <p class="upd-msg">${t("Pode fechar esta janela. Para voltar, abra o Chest HUD pelo ícone.")}</p></div></div>`; }, 800);
  }
}
$("#close-btn").addEventListener("click", askClose);
window.addEventListener("keydown", e => { if(ASK && e.key === "Escape") closeChoice(null); });

/* controle x mouse/teclado: as dicas de controle só aparecem enquanto você usa o controle */
let INPUT = null, _mm = 0, _mmT = 0;
function setInput(mode){
  if(INPUT === mode) return;
  INPUT = mode;
  document.body.classList.toggle("kbm", mode === "kbm");
}
window.addEventListener("mousemove", e => {
  const now = performance.now();
  if(now - _mmT > 400) _mm = 0;            // ignora tremidinha: precisa mexer de verdade
  _mmT = now; _mm += Math.abs(e.movementX) + Math.abs(e.movementY);
  if(_mm > 14) setInput("kbm");
}, {passive:true});
for(const ev of ["mousedown", "wheel", "keydown", "touchstart"]) window.addEventListener(ev, () => setInput("kbm"), {passive:true});
setInput("kbm");                              // o navegador só mostra o controle depois do 1º botão

function gpLoop(){
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for(const p of pads){ if(p){ gp = p; break; } }
  if(gp){
    if(!gpOn){ gpOn = true; $("#gp-hint").classList.add("on"); }
    const b = gp.buttons.map(x=>x.pressed);
    // o controle é do sistema todo: se o foco está no Fortnite (ou em outra janela), o HUD ignora os botões
    if(!document.hasFocus() || document.hidden){ gpPrev = b; requestAnimationFrame(gpLoop); return; }
    if(b.some(x=>x) || gp.axes.some(a=>Math.abs(a) > 0.35)) setInput("pad");
    const hit = i => b[i] && !gpPrev[i];
    if(hit(5) || hit(15)) gpTab(1);       // RB / D-pad direita
    if(hit(4) || hit(14)) gpTab(-1);      // LB / D-pad esquerda
    if(ASK){                              // pergunta de fechar aberta: A minimiza, Y fecha de vez, B cancela
      if(hit(0)) closeChoice("minimize"); else if(hit(3) || hit(9)) closeChoice("quit"); else if(hit(1)) closeChoice(null);
      gpPrev = b; requestAnimationFrame(gpLoop); return;
    }
    if(hit(0)) gpAction();                // A
    if(hit(6)) stepMatch(-1);             // LT: partida anterior
    if(hit(7)) stepMatch(1);              // RT: próxima partida
    if(hit(2) && SEL) selectMatch(DATA.matches.at(-1).id);  // X: volta pra última
    if(hit(1)) winCmd("minimize");        // B
    if(hit(3) || hit(9)) askClose();      // Y / Start: pergunta se minimiza ou fecha de vez
    const main = $(".main"); let dy = 0;
    const ay = gp.axes[1] || 0;
    if(Math.abs(ay) > 0.2) dy += ay * 26;
    if(b[13]) dy += 18; if(b[12]) dy -= 18;
    if(dy && main){ main.style.scrollBehavior = "auto"; main.scrollBy(0, dy); main.style.scrollBehavior = ""; }
    const ry = gp.axes[3] || 0;           // stick direito -> lista detalhada
    if(Math.abs(ry) > 0.2){ const db = $("#detail-body"); if(db && EXPANDED) db.scrollBy(0, ry*24); }
    gpPrev = b;
  } else if(gpOn){ gpOn = false; $("#gp-hint").classList.remove("on"); }
  requestAnimationFrame(gpLoop);
}
window.addEventListener("keydown", e => {
  if(PAGE !== "last" || e.target.closest?.("input,textarea")) return;
  if(e.key === "ArrowLeft") stepMatch(-1);
  else if(e.key === "ArrowRight") stepMatch(1);
});
window.addEventListener("gamepadconnected", () => { gpOn = true; $("#gp-hint").classList.add("on"); });
requestAnimationFrame(gpLoop);

// (a permissão de notificação só é pedida quando a pessoa clica numa aba, nunca ao abrir o app)

MAP_IMG = new Image();
MAP_IMG.onload = () => { if(PAGE === "map") renderMap(); };
MAP_IMG.src = "/mapimg.webp";

// a fonte do Fortnite-like precisa carregar antes de desenhar o mapa
document.fonts && document.fonts.load('20px "FN"').then(()=>{ if(DATA && PAGE==="map") renderMap(); });

// abrir direto numa aba: http://127.0.0.1:8787/#event
if(GP_PAGES.includes(location.hash.slice(1))){
  PAGE = location.hash.slice(1);
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active", x.dataset.page===PAGE));
}
load();
setInterval(load, 3000);

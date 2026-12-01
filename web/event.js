"use strict";
/* Caça ao Tesouro (Treasure Hunters) — fim do Capítulo, nov/dez 2026.
   Chances oficiais: https://www.epicgames.com/help/c-34254770/c-33726977/a14361627
   Datas e lista de tesouros: https://fortnite.gg/treasure-hunt  (horários em UTC) */
const EVENT = {
  name: "Caça ao Tesouro",
  start:  Date.parse("2026-11-01T03:00:00Z"),
  golden: Date.parse("2026-11-28T14:00:00Z"),   // Semana Dourada: tesouros de todas as semanas voltam aos baús
  end:    Date.parse("2026-12-05T19:00:00Z"),   // evento de fim de capítulo
  weekStarts: ["2026-11-01T03:00:00Z","2026-11-08T14:00:00Z","2026-11-15T14:00:00Z","2026-11-22T14:00:00Z","2026-11-28T14:00:00Z"].map(Date.parse),
  // Horas do Tesouro que ainda vão acontecer (as passadas não entram na conta)
  treasureHours: [{start: Date.parse("2026-12-05T16:00:00Z"), end: Date.parse("2026-12-05T18:20:00Z")}],
  // chance por baú (1 em N) numa partida normal
  odds: {token: 137500, outfit: 1562500, outfitGolden: 781250, car: 7813, back: 568, jam: 391, loading: 272, gizmo: 127},
  // multiplicadores na Hora do Tesouro
  boost: {token: 1.5, outfit: 7.5, car: 10},
  token: {name: "Acesso à Loja Pirata", sub: "2 fichas da Loja de Itens", img: "img/event/token.webp"},
  kinds: {outfit: "Traje dourado", car: "Veículo + adesivo", back: "Picareta / mochila", jam: "Música", loading: "Tela de carregamento"},
  weeks: [
    {crew: "img/event/crew-1.webp", items: [
      {kind: "outfit", name: "Rugahand Dourado Maciço", img: "img/event/24988.jpg", match: "rugahand"},
      {kind: "car", name: "Lhama Dourada (G-Class)", img: "img/event/prize-g-class.webp"},
      {kind: "back", name: "Manoplas Douradas Maciças", img: "img/event/25027.jpg", sub: "Picareta"},
      {kind: "jam", name: "NO TRESPASSING", img: "img/event/25144.jpg"},
      {kind: "loading", name: "Plunder in Paradise", img: "img/event/25089.jpg"}]},
    {crew: "img/event/crew-2.webp", items: [
      {kind: "outfit", name: "Lil Uzi Vert Dourado Maciço", img: "img/event/25181.jpg", match: "lil uzi"},
      {kind: "car", name: "Lhama Dourada (Cadillac)", img: "img/event/prize-cadillac.webp"},
      {kind: "back", name: "Diamond and Gold", img: "img/event/25182.jpg", sub: "Mochila"},
      {kind: "jam", name: "London", img: "img/event/25185.jpg"},
      {kind: "loading", name: "So Kawaii", img: "img/event/25183.jpg"}]},
    {crew: "img/event/crew-3.webp", items: [
      {kind: "outfit", name: "Miku Dourada Maciça", img: "img/event/25271.jpg", match: "miku"},
      {kind: "car", name: "Lhama Dourada (Corvette)", img: "img/event/prize-corvette.webp"},
      {kind: "back", name: "Takarabako da Miku", img: "img/event/25262.jpg", sub: "Mochila"},
      {kind: "jam", name: "PPPP", img: "img/event/25274.jpg"},
      {kind: "loading", name: "May Fortune Find You", img: "img/event/25272.jpg"}]},
    {crew: "img/event/crew-4.webp", items: [
      {kind: "outfit", name: "Kasane Teto Dourada Maciça", img: "img/event/25303.jpg", match: "kasane teto"},
      {kind: "car", name: "Lhama Dourada (Urus)", img: "img/event/prize-urus.webp"},
      {kind: "back", name: "Alta Maré e Cortaonda Dourados", img: "img/event/25304.jpg", sub: "Mochila"},
      {kind: "jam", name: "Wellerman", img: "img/event/25302.jpg"},
      {kind: "loading", name: "Oscar's Wraps", img: "img/event/25305.jpg"}]},
    {crew: "img/event/crew-5.webp", items: [
      {kind: "outfit", name: "Capitão X Dourado Maciço", img: "img/event/25343.jpg", match: "capitão x|captain x"},
      {kind: "car", name: "Lhama Dourada – Sleek", img: "img/event/prize-g-class-2.webp"},
      {kind: "back", name: "Carne Assada Dourada Maciça", img: "img/event/25344.jpg", sub: "Mochila"},
      {kind: "jam", name: "I Follow Rivers (Remix)", img: "img/event/25347.jpg"},
      {kind: "loading", name: "Jones and the Straw Hats", img: "img/event/25345.jpg"}]},
  ],
};

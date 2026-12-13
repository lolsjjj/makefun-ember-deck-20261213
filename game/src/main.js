// Ember Deck — a complete roguelike deckbuilder in the browser.
// 48 cards · 14 enemy types · 3 acts · 45 branching rooms · 12 relics · 6 potions
// · 8 mystery events · elites & act bosses · shops, campfires, treasure.
// Climb the Ashen Stair: read enemy intents, spend 3 Energy a turn, draft a deck
// from rewards, and kill the Ashen Sovereign on floor 45. Mouse + keyboard
// (1–9 play card, Space end turn, Q/W/R potions, D deck, M mute). No network.
import { CARDS, STARTER_DECK, CARD_COUNT, upgraded, rewardPool } from './cards.js';
import { ENEMIES, ENEMY_COUNT, ACT_NAMES, RELICS, POTIONS, pickEncounter, makeFoe } from './enemies.js';
import { genActMap, nodeById, ROOM_ICONS, ROOM_NAMES, EVENTS, TOTAL_ROOMS } from './map.js';
import { playCard, enemyPhase, startPlayerTurn, newBattle, battleWon, intentOf, shuffle, dealDamage } from './combat.js';
import { sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = parseInt(params.get('seed') || '1', 10) || 1;
function rng() { // mulberry32 — deterministic per seed, so ?seed= replays a run
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const pick = a => a[Math.floor(rng() * a.length)];
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let S; // whole run state
function freshPlayer() {
  return { hp: 72, maxHp: 72, block: 0, gold: 99, deck: STARTER_DECK.map(i => CARDS[i]),
           relics: [], potions: [0, 1], str: 0, weak: 0, vuln: 0, burn: 0, nextStr: 0, phoenixUsed: false };
}
function newRun() {
  S = { screen: 'title', act: 1, map: genActMap(rng, 1), here: null, P: freshPlayer(),
        B: null, target: 0, log: [], kills: 0, floors: 0, started: Date.now(),
        reward: null, shop: null, event: null, modal: null, pickMode: null, over: null, muted: false };
}
newRun();

function score() {
  const secs = Math.floor(((S.over?.at || Date.now()) - S.started) / 1000);
  return Math.max(0, S.floors * 120 + S.kills * 30 + S.P.gold + S.P.hp * 2
    + S.P.deck.length * 5 + (S.over?.win ? 2000 : 0) - Math.floor(secs / 10));
}
function clock() {
  const s = Math.floor(((S.over?.at || Date.now()) - S.started) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function log(html) { S.log.push(html); if (S.log.length > 4) S.log.shift(); }
function gainRelic(name) {
  const r = name ? RELICS.find(r => r[0] === name)
                 : pick(RELICS.filter(r => !S.P.relics.includes(r[0]))) || RELICS[0];
  if (!S.P.relics.includes(r[0])) {
    S.P.relics.push(r[0]);
    if (r[0] === 'Ember Heart') { S.P.maxHp += 10; S.P.hp = Math.min(S.P.maxHp, S.P.hp + 10); }
    log(`Relic gained: <b>${r[1]} ${r[0]}</b> — ${r[2]}`);
  }
  return r;
}
function gainPotion() {
  if (S.P.potions.length >= 3) { log('Potion belt full — flask left behind.'); return null; }
  const i = Math.floor(rng() * POTIONS.length);
  S.P.potions.push(i); log(`Potion gained: <b>${POTIONS[i][1]} ${POTIONS[i][0]}</b>`);
  return i;
}
function gainGold(n) {
  const got = Math.round(n * (S.P.relics.includes('Lucky Coin') ? 1.25 : 1));
  S.P.gold += got; return got;
}

/* ---------------- run flow ---------------- */
function availableNodes() {
  if (S.screen !== 'map') return [];
  if (!S.here) return S.map[0];
  const here = nodeById(S.map, S.here);
  return here.next.map(id => nodeById(S.map, id)).filter(Boolean);
}
function enterNode(node) {
  S.here = node.id; node.done = true; S.floors++;
  sfx.click();
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') startCombat(node.type);
  else if (node.type === 'shop') { S.screen = 'shop'; genShop(); }
  else if (node.type === 'rest') S.screen = 'rest';
  else if (node.type === 'event') { S.screen = 'event'; S.event = pick(EVENTS); }
  else if (node.type === 'treasure') S.screen = 'treasure';
  render();
}
function startCombat(kind) {
  const floor = nodeById(S.map, S.here).floor;
  const foes = pickEncounter(S.act, kind, rng, floor + (S.act - 1) * 15);
  S.B = newBattle(S.P, foes, rng);
  S.target = 0; S.screen = 'combat'; S.combatKind = kind;
  log(kind === 'boss' ? `👑 <b>${foes[0].name}</b> rises from the pyre!`
      : kind === 'elite' ? `💀 Elite — <b>${foes[0].name}</b> blocks the stair.`
      : `⚔️ ${foes.map(f => `<b>${f.name}</b>`).join(', ')} ambush you!`);
  log('Read the intent bubbles, then play cards. <b>Space</b> ends your turn.');
}
function afterCombat() {
  const kind = S.combatKind;
  S.kills += S.B.foes.length;
  if (S.P.relics.includes('Vampire Fang')) S.P.hp = Math.min(S.P.maxHp, S.P.hp + 2);
  const gold = gainGold(kind === 'boss' ? 120 : kind === 'elite' ? 55 + Math.floor(rng() * 30) : 18 + Math.floor(rng() * 22));
  const cards = rewardPool(rng, kind !== 'fight');
  if (S.P.relics.includes('Scholar\'s Lens')) cards.push(rewardPool(rng, true)[0]);
  S.reward = { gold, cards, kind, relic: null, potion: null };
  if (kind === 'elite' || kind === 'boss') S.reward.relic = gainRelic();
  if (rng() < 0.4) S.reward.potion = gainPotion();
  S.screen = 'reward'; S.B = null;
  sfx.coin();
}
function finishRoom() { // reward claimed / shop left / event done → map, next act, or victory
  const here = nodeById(S.map, S.here);
  if (here.type === 'boss') {
    if (S.act >= 3) return gameOver(true);
    S.act++; S.map = genActMap(rng, S.act); S.here = null;
    S.P.hp = Math.min(S.P.maxHp, S.P.hp + Math.round(S.P.maxHp * 0.3));
    log(`🌅 <b>Act ${['I', 'II', 'III'][S.act - 1]} — ${ACT_NAMES[S.act - 1]}</b>. You recover 30% HP.`);
  }
  S.screen = 'map'; render();
}
function gameOver(win) {
  S.over = { win, at: Date.now() }; S.screen = 'end'; S.B = null;
  win ? sfx.win() : sfx.lose();
  render();
}
function checkDeath() {
  if (S.P.hp > 0) return false;
  if (S.P.relics.includes('Phoenix Egg') && !S.P.phoenixUsed) {
    S.P.phoenixUsed = true; S.P.hp = Math.round(S.P.maxHp * 0.3);
    log('🥚 The <b>Phoenix Egg</b> cracks — you rise at 30% HP!');
    sfx.heal(); return false;
  }
  gameOver(false); return true;
}

/* ---------------- combat actions ---------------- */
function doPlayCard(i) {
  if (S.screen !== 'combat' || !S.B) return;
  const card = S.B.hand[i];
  if (!card) return;
  if (card.cost > S.B.energy) { log(`Not enough Energy for <b>${card.name}</b> (needs ${card.cost}).`); render(); return; }
  const events = playCard(S.B, S.P, i, S.target, rng);
  narrate(events);
  if (S.B.foes[S.target]?.hp <= 0) S.target = Math.max(0, S.B.foes.findIndex(f => f.hp > 0));
  if (checkDeath()) return;
  if (battleWon(S.B)) return afterCombat(), render();
  render();
}
function doEndTurn() {
  if (S.screen !== 'combat' || !S.B) return;
  sfx.turn();
  narrate(enemyPhase(S.B, S.P, rng));
  if (checkDeath()) return;
  if (battleWon(S.B)) return afterCombat(), render();
  startPlayerTurn(S.B, S.P, rng, false);
  log(`— Turn ${S.B.turn}: 3 Energy, fresh hand. —`);
  render();
}
function narrate(events) {
  for (const e of events || []) {
    if (e.t === 'card') sfx.card();
    else if (e.t === 'hit') { sfx.hit(); log(`Hit <b>${e.foe.name}</b> for <b>${e.lost}</b>.`); }
    else if (e.t === 'kill') { sfx.death(); log(`💀 <b>${e.foe.name}</b> crumbles to ash!`); }
    else if (e.t === 'block') { sfx.block(); log(`Gained <b>${e.n} Block</b>.`); }
    else if (e.t === 'heal') { sfx.heal(); log(`Healed <b>${e.n} HP</b>.`); }
    else if (e.t === 'gold') { sfx.coin(); log(`Found <b>${e.n} Gold</b>.`); }
    else if (e.t === 'hurt') { sfx.hurt(); log(`<b>${e.foe.name}</b> hits you for <b>${e.lost}</b>${e.raw > e.lost ? ` (${e.raw - e.lost} blocked)` : ''}.`); }
    else if (e.t === 'burn') log(`🔥 <b>${e.foe.name}</b> burns for <b>${e.lost}</b>.`);
    else if (e.t === 'playerburntick') log(`🔥 You burn for <b>${e.lost}</b>.`);
    else if (e.t === 'foeblock') log(`<b>${e.foe.name}</b> braces (+${e.n} Block).`);
    else if (e.t === 'foebuff') log(`<b>${e.foe.name}</b> grows stronger (+${e.n} Strength).`);
    else if (e.t === 'debuff') log(`🌀 <b>${e.foe.name}</b> weakens you (−25% damage).`);
    else if (e.t === 'playerburn') log(`🔥 <b>${e.foe.name}</b> sets you ablaze (Burn ${e.n}).`);
    else if (e.t === 'thorns') log(`🌵 Thorn Mail bites <b>${e.foe.name}</b> back for 3.`);
  }
}
function usePotion(slot) {
  if (S.screen !== 'combat' || !S.B) return;
  const idx = S.P.potions[slot];
  if (idx === undefined) return;
  S.P.potions.splice(slot, 1);
  const foe = S.B.foes[S.target]?.hp > 0 ? S.B.foes[S.target] : S.B.foes.find(f => f.hp > 0);
  if (idx === 0 && foe) { dealDamage(foe, 20); log(`🧪 Fire Flask scorches <b>${foe.name}</b> for 20!`); sfx.hit(); }
  if (idx === 1) { S.P.block += 15; log('🫗 Stone Tonic: +15 Block.'); sfx.block(); }
  if (idx === 2) { S.B.energy += 2; log('💨 Swift Draught: +2 Energy.'); }
  if (idx === 3) { S.P.hp = Math.min(S.P.maxHp, S.P.hp + 12); log('🧴 Mending Salve: healed 12.'); sfx.heal(); }
  if (idx === 4) { S.P.str += 2; log('😤 Fury Elixir: +2 Strength.'); }
  if (idx === 5) { S.B.foes.forEach(f => { f.weak += 2; f.vuln += 2; }); log('❄️ Frost Bomb chills every foe.'); }
  if (battleWon(S.B)) return afterCombat(), render();
  render();
}

/* ---------------- rooms ---------------- */
function genShop() {
  const price = c => ({ common: 45, uncommon: 75, rare: 130 }[c.rarity] || 45) + Math.floor(rng() * 15);
  S.shop = { cards: rewardPool(rng, true).map(c => ({ card: c, price: price(c), sold: false })),
             potionPrice: 40, relicPrice: 150, removePrice: 75, relicSold: false };
}
function applyEventFx(fx) {
  if (fx.gold) { if (fx.gold > 0) gainGold(fx.gold); else S.P.gold = Math.max(0, S.P.gold + fx.gold); }
  if (fx.hp) S.P.hp = Math.max(1, Math.min(S.P.maxHp, S.P.hp + fx.hp));
  if (fx.maxhp) S.P.maxHp += fx.maxhp;
  if (fx.relic) gainRelic();
  if (fx.potion) for (let i = 0; i < fx.potion; i++) gainPotion();
  if (fx.nextStr) S.P.nextStr += fx.nextStr;
  if (fx.gamble) { if (rng() < 0.5) { gainGold(120); log('🎲 The ghost bows — you win 120 Gold!'); } else { S.P.gold = Math.max(0, S.P.gold - 40); log('🎲 The house remembers. −40 Gold.'); } }
  if (fx.upgrade) { const i = Math.floor(rng() * S.P.deck.length); if (!S.P.deck[i].up) S.P.deck[i] = upgraded(S.P.deck[i]); log(`📚 <b>${S.P.deck[i].name}</b> upgraded!`); }
  if (fx.remove && S.P.deck.length > 5) { const [gone] = S.P.deck.splice(Math.floor(rng() * S.P.deck.length), 1); log(`Gave up <b>${gone.name}</b>. Deck thins to ${S.P.deck.length}.`); }
}

/* ---------------- rendering ---------------- */
const cardHtml = (c, attrs = '', cls = '') => `
  <button class="card r-${c.rarity} ${cls}" ${attrs} title="${esc(c.name)} — ${esc(c.type)}">
    <span class="cost">${c.cost}</span>
    <div class="cname">${esc(c.name)}</div>
    <div class="ctype">${c.type}</div>
    <div class="art" style="background:radial-gradient(circle at 50% 35%,${c.hue},#170d24)">${c.icon}</div>
    <div class="text">${c.text}</div>
    <span class="rar">${c.rarity}</span>
  </button>`;
const chips = (u, isHero) => `<div class="chips">
  ${u.block > 0 ? `<span class="chip block">🛡️ ${u.block} Block</span>` : ''}
  ${u.str > 0 ? `<span class="chip str">💪 ${u.str} Str</span>` : ''}
  ${u.burn > 0 ? `<span class="chip burn">🔥 ${u.burn} Burn</span>` : ''}
  ${u.weak > 0 ? `<span class="chip weak">🌀 ${u.weak} Weak</span>` : ''}
  ${u.vuln > 0 ? `<span class="chip vuln">🎯 ${u.vuln} Vuln</span>` : ''}
  ${isHero && !u.block && !u.str && !u.burn && !u.weak ? '<span class="chip">no status</span>' : ''}</div>`;
const hpBar = u => `<div class="hpbar"><div class="hpfill" style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></div>
  <div class="hpnum">${u.hp} / ${u.maxHp}</div></div>`;

function hudHtml() {
  const P = S.P;
  const relics = P.relics.map(n => { const r = RELICS.find(r => r[0] === n); return `<span class="relic" title="${esc(r[0])}: ${esc(r[2])}">${r[1]}</span>`; }).join('');
  const pots = [0, 1, 2].map(i => P.potions[i] !== undefined
    ? `<button class="potion" data-act="potion" data-i="${i}" title="${POTIONS[P.potions[i]][0]}: ${POTIONS[P.potions[i]][2]} (key ${'QWR'[i]})">${POTIONS[P.potions[i]][1]}</button>`
    : '<span class="potion empty">·</span>').join('');
  return `<div id="hud">
    <div class="logo">🔥 EMBER DECK<small>48 CARDS · 14 FOES · 45 ROOMS</small></div>
    <div class="hstat"><span>❤️</span><div class="hpwrap">${hpBar(P)}</div></div>
    <div class="hstat">🛡️ ${P.block}<span class="lab">BLOCK</span></div>
    <div class="hstat">🪙 ${P.gold}<span class="lab">GOLD</span></div>
    <div class="hstat">🎴 ${P.deck.length}<span class="lab">DECK</span></div>
    <div class="relics" title="Relics">${relics || '<span class="lab" style="font-size:10px;color:var(--dim)">no relics</span>'}</div>
    <div class="relics">${pots}</div>
    <div class="spacer"></div>
    <div class="hstat"><span class="lab">ACT ${['I', 'II', 'III'][S.act - 1]}</span> ${S.floors}/${TOTAL_ROOMS}</div>
    <div class="hstat">⏱<span id="clock">${clock()}</span></div>
    <div class="hstat">★ ${score()}</div>
    <button class="hbtn" data-act="deck">🎴 Deck (D)</button>
    <button class="hbtn" data-act="help">? Help</button>
    <button class="hbtn" data-act="mute">${S.muted ? '🔇' : '🔊'}</button>
  </div>`;
}
function mapHtml() {
  const W = 224, H = 548, rows = S.map, avail = new Set(availableNodes().map(n => n.id));
  const pos = n => ({ x: n.cols === 1 ? W / 2 : 34 + (W - 68) * n.col / (n.cols - 1),
                      y: H - 26 - n.floor * ((H - 56) / 14) });
  let edges = '', nodes = '';
  for (const row of rows) for (const n of row) for (const id of n.next) {
    const a = pos(n), b = pos(nodeById(rows, id));
    edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${n.done ? '#39c2a5' : '#5a4470'}" stroke-width="${n.done ? 2.4 : 1.6}" stroke-dasharray="${n.done ? '' : '4 3'}"/>`;
  }
  for (const row of rows) for (const n of row) {
    const p = pos(n);
    const cls = n.id === S.here ? 'here' : avail.has(n.id) ? 'next' : n.done ? 'done' : 'locked';
    nodes += `<g class="mapnode ${cls}" data-act="node" data-id="${n.id}">
      <circle cx="${p.x}" cy="${p.y}" r="${n.type === 'boss' ? 18 : 15}"/>
      <text x="${p.x}" y="${p.y + 1}">${ROOM_ICONS[n.type]}</text>
      <title>Floor ${n.floor + 1} — ${ROOM_NAMES[n.type]}</title></g>`;
  }
  return `<div id="mapPanel">
    <h2>🗺️ ACT ${['I', 'II', 'III'][S.act - 1]} — ${esc(ACT_NAMES[S.act - 1].toUpperCase())}</h2>
    <div class="sub">45-room branching climb · floor ${S.floors}/${TOTAL_ROOMS} · boss 👑 at the top</div>
    <svg id="mapSvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${edges}${nodes}</svg>
    <div class="legend"><b>⚔️</b> battle <b>💀</b> elite <b>❓</b> mystery <b>🛒</b> merchant<br>
    <b>🔥</b> campfire <b>🎁</b> treasure <b>👑</b> act boss — pick a glowing room</div>
  </div>`;
}
function stageHtml() {
  const P = S.P, B = S.B;
  let actors = `<div class="actor hero" style="left:5%">
      <span class="fig">🧝</span><div class="shadow"></div>
      <div class="nameplate"><div class="nm">You, the Ember Knight</div>${hpBar(P)}${chips(P, true)}</div></div>`;
  if (B) {
    const spots = B.foes.length === 1 ? [56] : B.foes.length === 2 ? [46, 68] : [40, 58, 76];
    actors += B.foes.map((f, i) => {
      const it = intentOf(f);
      return `<div class="actor foe ${i === S.target && f.hp > 0 ? 'targeted' : ''} ${f.hp <= 0 ? 'dead' : ''}"
        style="left:${spots[i]}%" data-act="target" data-i="${i}" title="Click to target ${esc(f.name)}">
        ${f.hp > 0 ? `<div class="intent">${it.icon} ${it.shown}<small>INTENT · ${esc(it.label)}</small></div>` : ''}
        <span class="fig">${f.icon}</span><div class="shadow"></div>
        <div class="nameplate"><div class="nm">${esc(f.name)}${f.def.tier !== 'normal' ? ' ★' : ''}</div>${hpBar(f)}${chips(f)}</div></div>`;
    }).join('');
  }
  const incoming = B ? B.foes.filter(f => f.hp > 0).reduce((sum, f) => {
    const it = intentOf(f);
    return sum + ((it.kind === 'attack' || it.kind === 'heavy') ? it.shown : 0);
  }, 0) : 0;
  const banner = S.screen === 'combat'
    ? `<div id="banner"><div class="big">${S.combatKind === 'boss' ? '👑 BOSS' : S.combatKind === 'elite' ? '💀 ELITE' : '⚔️ BATTLE'} — TURN ${B.turn}</div>
       <div class="small">Act ${['I', 'II', 'III'][S.act - 1]} · ${esc(ACT_NAMES[S.act - 1])} · floor ${S.floors}/${TOTAL_ROOMS} · incoming <b style="color:#ffb35c">⚔️ ${incoming}</b> vs your 🛡️ ${P.block} Block · click a foe to target it</div></div>`
    : S.screen === 'map'
    ? `<div id="banner"><div class="big">🗺️ CHOOSE YOUR NEXT ROOM</div>
       <div class="small">Glowing rooms on the map are reachable — elites guard relics, campfires heal or upgrade</div></div>` : '';
  return `<div id="stage"><div class="scene"></div><div class="floorline"></div>
    ${banner}<div id="actors">${actors}</div>
    <div id="log">${S.log.map(l => `<div>${l}</div>`).join('') || '<div>The stair smells of ash and gold.</div>'}</div>
    ${overlayHtml()}</div>`;
}
function handHtml() {
  const B = S.B;
  if (S.screen !== 'combat' || !B) {
    return `<div id="handbar">
      <div id="energy"><div class="orb">3</div><div class="lab">ENERGY / TURN</div></div>
      <div class="pile"><div class="stack">🎴</div><div class="lab">DECK <b>${S.P.deck.length}</b> cards</div></div>
      <div id="hand"><div style="align-self:center;color:var(--dim);font-size:14.5px;text-align:center;line-height:1.7">
        Draft from <b style="color:var(--gold)">${CARD_COUNT} cards</b> · out-read <b style="color:var(--gold)">${ENEMY_COUNT} enemy types</b> ·
        climb <b style="color:var(--gold)">45 rooms</b> across 3 acts<br>
        <span class="kbd">1–9</span> play card · <span class="kbd">Space</span> end turn · <span class="kbd">Q/W/R</span> potion · <span class="kbd">D</span> deck · <span class="kbd">M</span> mute</div></div>
      <div class="pile"><div class="stack">🏆</div><div class="lab">RELICS <b>${S.P.relics.length}/12</b></div></div>
    </div>`;
  }
  const hand = B.hand.map((c, i) =>
    cardHtml(c, `data-act="card" data-i="${i}"`, c.cost > B.energy ? 'cant' : '')).join('');
  return `<div id="handbar">
    <div id="energy"><div class="orb">${B.energy}</div><div class="lab">ENERGY</div></div>
    <div class="pile"><div class="stack">🎴</div><div class="lab">DRAW <b>${B.draw.length}</b></div></div>
    <div id="hand">${hand || '<div style="align-self:center;color:var(--dim)">Hand empty — end your turn.</div>'}</div>
    <div class="pile"><div class="stack">♻️</div><div class="lab">DISCARD <b>${B.discard.length}</b> · EXH ${B.exhaust.length}</div></div>
    <button id="endTurn" data-act="end">END<br>TURN ⏭</button>
  </div>`;
}
function overlayHtml() {
  const P = S.P;
  if (S.modal === 'deck' || S.pickMode) {
    const title = S.pickMode === 'remove' ? '🗑️ Choose a card to REMOVE from your deck'
      : S.pickMode === 'upgrade' ? '🔨 Choose a card to UPGRADE (+3 numbers)'
      : `🎴 Your deck — ${P.deck.length} cards`;
    return `<div class="overlay"><div class="sheet"><h2>${title}</h2>
      <p>Drafted from ${CARD_COUNT} cards across 4 rarities. A thin deck draws its best cards more often.</p>
      <div class="deckgrid">${P.deck.map((c, i) => cardHtml(c, `data-act="deckcard" data-i="${i}"`)).join('')}</div>
      <button class="ghostbtn" data-act="close">Close (Esc)</button></div></div>`;
  }
  if (S.modal === 'help') return `<div class="overlay"><div class="sheet"><h2>🔥 How to climb</h2>
    <p><b>Goal:</b> cross 3 acts and 45 rooms, then kill <b>The Ashen Sovereign 👑</b>. Death ends the run — every seed is a new stair.</p>
    <p><b>Combat:</b> 3 Energy a turn, draw 5. Enemy <b>intent bubbles</b> show exactly what happens when you end your turn — block the 💥 heavy hits, race the 🛡️ turtles. <b>🔥 Burn</b> ticks each round, <b>🌀 Weak</b> cuts damage 25%, <b>🎯 Vulnerable</b> adds 50%, <b>💪 Strength</b> adds to every hit.</p>
    <p><b>Deckbuilding:</b> after each fight draft 1 of 3 cards (or skip). Elites and bosses drop <b>relics</b>; merchants sell cards, potions, relics and card removal; campfires heal 30% or upgrade a card.</p>
    <p><span class="kbd">1–9</span> play · <span class="kbd">Space</span> end turn · <span class="kbd">Q/W/R</span> potions · <span class="kbd">D</span> deck · <span class="kbd">M</span> mute</p>
    <button class="bigbtn" data-act="close">Back to the stair</button></div></div>`;
  if (S.screen === 'title') return `<div class="overlay"><div class="sheet">
    <div style="font-size:52px">🔥🎴👑</div><h1>EMBER DECK</h1>
    <p>A roguelike deckbuilder up a burning stair. Read enemy intents, spend <b>3 Energy</b> a turn,
    draft a deck that snowballs, and face <b>The Ashen Sovereign</b> on floor 45.</p>
    <div class="featgrid">
      <div class="feat"><div class="n">${CARD_COUNT}</div><div class="t">cards · 4 rarities</div></div>
      <div class="feat"><div class="n">${ENEMY_COUNT}</div><div class="t">enemy types</div></div>
      <div class="feat"><div class="n">45</div><div class="t">rooms · 3 acts</div></div>
      <div class="feat"><div class="n">12</div><div class="t">relics</div></div>
      <div class="feat"><div class="n">6</div><div class="t">potions</div></div>
      <div class="feat"><div class="n">8</div><div class="t">mystery events</div></div>
    </div>
    <p>⚔️ battles · 💀 elites guard relics · 🛒 merchants · 🔥 campfires heal/upgrade · ❓ events · 🎁 treasure · 👑 3 act bosses</p>
    <button class="bigbtn" data-act="start">▶ Begin the climb</button>
    <button class="ghostbtn" data-act="help">How to play</button>
    <p style="font-size:12px">Mouse + keyboard · sound on (M to mute) · seed in the URL replays a run</p>
  </div></div>`;
  if (S.screen === 'reward' && S.reward) {
    const r = S.reward;
    return `<div class="overlay"><div class="sheet"><h2>${r.kind === 'boss' ? '👑 BOSS FELLED!' : r.kind === 'elite' ? '💀 ELITE SLAIN!' : '⚔️ VICTORY!'}</h2>
      <p>Spoils: <b>🪙 ${r.gold} Gold</b>${r.relic ? ` · relic <b>${r.relic[1]} ${r.relic[0]}</b>` : ''}${r.potion !== null && r.potion !== undefined ? ` · potion <b>${POTIONS[r.potion][1]} ${POTIONS[r.potion][0]}</b>` : ''} · HP ${P.hp}/${P.maxHp} · deck ${P.deck.length} cards</p>
      <p><b>Draft 1 card</b> into your deck — or skip to stay lean:</p>
      <div class="choices">${r.cards.map((c, i) => cardHtml(c, `data-act="reward" data-i="${i}"`)).join('')}</div>
      <button class="ghostbtn" data-act="skip">Skip — keep the deck at ${P.deck.length}</button></div></div>`;
  }
  if (S.screen === 'shop' && S.shop) {
    const sh = S.shop;
    return `<div class="overlay"><div class="sheet"><h2>🛒 The Merchant of Ashes</h2>
      <p>“Cards, flasks, shiny things. You have <b>🪙 ${P.gold} Gold</b> and a deck of ${P.deck.length}.”</p>
      <div class="shoprow">${sh.cards.map((it, i) => `<div class="shopitem">
        ${cardHtml(it.card, `data-act="buycard" data-i="${i}"`, it.sold || P.gold < it.price ? 'cant' : '')}
        <div class="price">${it.sold ? 'SOLD' : `🪙 ${it.price}`}</div></div>`).join('')}</div>
      <div>
        <button class="ghostbtn" data-act="buypotion">🧪 Random potion — 🪙 ${sh.potionPrice}</button>
        <button class="ghostbtn" data-act="buyrelic">${sh.relicSold ? '🏆 Relic SOLD' : `🏆 Mystery relic — 🪙 ${sh.relicPrice}`}</button>
        <button class="ghostbtn" data-act="buyremove">🗑️ Remove a card — 🪙 ${sh.removePrice}</button>
      </div>
      <button class="bigbtn" data-act="leave">Leave the shop →</button></div></div>`;
  }
  if (S.screen === 'rest') return `<div class="overlay"><div class="sheet"><h2>🔥 Campfire</h2>
    <p>The stair is quiet here. HP <b>${P.hp}/${P.maxHp}</b> · deck <b>${P.deck.length} cards</b>. Choose one:</p>
    <div class="choices">
      <button class="choicebox" data-act="heal"><div class="ic">💤</div><div class="ct">Rest</div>
        <div class="cd">Heal ${Math.round(P.maxHp * 0.3)} HP (30% of max). Safe, simple, alive.</div></button>
      <button class="choicebox" data-act="smith"><div class="ic">🔨</div><div class="ct">Smith</div>
        <div class="cd">Upgrade a card: +3 to its numbers, forever. Greedy decks win runs.</div></button>
    </div></div></div>`;
  if (S.screen === 'event' && S.event) return `<div class="overlay"><div class="sheet">
    <div style="font-size:48px">${S.event.icon}</div><h2>${esc(S.event.title)}</h2><p>${esc(S.event.text)}</p>
    <div class="choices">${S.event.choices.map(([label], i) =>
      `<button class="choicebox" data-act="event" data-i="${i}"><div class="ct">${esc(label)}</div></button>`).join('')}</div>
    </div></div>`;
  if (S.screen === 'treasure') return `<div class="overlay"><div class="sheet">
    <div style="font-size:54px">🎁</div><h2>Treasure of the Stair</h2>
    <p>A chest of black iron, warm to the touch. Inside: <b>gold, a relic, and a flask</b> — the stair provides, this once.</p>
    <button class="bigbtn" data-act="treasure">Open it 🪙🏆🧪</button></div></div>`;
  if (S.screen === 'end' && S.over) {
    const win = S.over.win;
    return `<div class="overlay"><div class="sheet">
      <div style="font-size:56px">${win ? '👑🔥🏆' : '💀🕯️'}</div>
      <h1>${win ? 'THE SOVEREIGN FALLS' : 'THE STAIR CLAIMS YOU'}</h1>
      <p>${win ? 'Forty-five rooms, three acts, one deck of embers — the pyre is yours.' : `You fell on floor ${S.floors} of ${TOTAL_ROOMS}, in Act ${['I', 'II', 'III'][S.act - 1]}. The ash keeps your deck.`}</p>
      <div class="featgrid">
        <div class="feat"><div class="n">${score()}</div><div class="t">final score</div></div>
        <div class="feat"><div class="n">${S.floors}/45</div><div class="t">rooms climbed</div></div>
        <div class="feat"><div class="n">${S.kills}</div><div class="t">foes slain</div></div>
        <div class="feat"><div class="n">${P.deck.length}</div><div class="t">cards drafted</div></div>
        <div class="feat"><div class="n">${P.relics.length}/12</div><div class="t">relics held</div></div>
        <div class="feat"><div class="n">${clock()}</div><div class="t">run time</div></div>
      </div>
      <p>Deck: ${P.deck.slice(0, 14).map(c => esc(c.name)).join(' · ')}${P.deck.length > 14 ? ` · +${P.deck.length - 14} more` : ''}</p>
      <button class="bigbtn" data-act="again">↻ New run, new stair</button>
      <button class="ghostbtn" data-act="deck">View final deck</button></div></div>`;
  }
  return '';
}
function render() {
  $app.innerHTML = hudHtml() + `<div id="mid">${mapHtml()}${stageHtml()}</div>` + handHtml();
}
setInterval(() => { const el = document.getElementById('clock'); if (el && !SHOT) el.textContent = clock(); }, 1000);

/* ---------------- input ---------------- */
$app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, i = +el.dataset.i;
  if (act === 'start') { S.screen = 'map'; log('🗺️ Pick a glowing room on the map to begin Act I.'); sfx.click(); render(); }
  else if (act === 'again') { seed = (Date.now() % 100000) + 1; newRun(); S.screen = 'map'; render(); }
  else if (act === 'node') { const n = nodeById(S.map, el.dataset.id); if (n && availableNodes().includes(n)) enterNode(n); }
  else if (act === 'card') doPlayCard(i);
  else if (act === 'end') doEndTurn();
  else if (act === 'target') { if (S.B?.foes[i]?.hp > 0) { S.target = i; sfx.click(); render(); } }
  else if (act === 'potion') usePotion(i);
  else if (act === 'reward') { const c = S.reward.cards[i]; S.P.deck.push(c); log(`🎴 Drafted <b>${c.name}</b> — deck now ${S.P.deck.length} cards.`); sfx.card(); finishRoom(); }
  else if (act === 'skip') { log('Skipped the draft — lean deck, sharp draws.'); finishRoom(); }
  else if (act === 'buycard') { const it = S.shop.cards[i]; if (!it.sold && S.P.gold >= it.price) { S.P.gold -= it.price; it.sold = true; S.P.deck.push(it.card); log(`🛒 Bought <b>${it.card.name}</b>.`); sfx.coin(); render(); } }
  else if (act === 'buypotion') { if (S.P.gold >= S.shop.potionPrice && S.P.potions.length < 3) { S.P.gold -= S.shop.potionPrice; gainPotion(); sfx.coin(); render(); } }
  else if (act === 'buyrelic') { if (!S.shop.relicSold && S.P.gold >= S.shop.relicPrice) { S.P.gold -= S.shop.relicPrice; S.shop.relicSold = true; gainRelic(); sfx.coin(); render(); } }
  else if (act === 'buyremove') { if (S.P.gold >= S.shop.removePrice) { S.P.gold -= S.shop.removePrice; S.pickMode = 'remove'; render(); } }
  else if (act === 'leave') finishRoom();
  else if (act === 'heal') { const n = Math.round(S.P.maxHp * 0.3); S.P.hp = Math.min(S.P.maxHp, S.P.hp + n); log(`🔥 Rested at the campfire, healed <b>${n} HP</b>.`); sfx.heal(); finishRoom(); }
  else if (act === 'smith') { S.pickMode = 'upgrade'; render(); }
  else if (act === 'event') { applyEventFx(S.event.choices[i][1]); log(`${S.event.icon} ${esc(S.event.choices[i][0])}.`); sfx.click(); finishRoom(); }
  else if (act === 'treasure') { const g = gainGold(70); gainRelic(); gainPotion(); log(`🎁 Treasure: <b>${g} Gold</b>, a relic and a flask!`); sfx.coin(); finishRoom(); }
  else if (act === 'deck') { S.modal = 'deck'; render(); }
  else if (act === 'help') { S.modal = 'help'; render(); }
  else if (act === 'mute') { S.muted = toggleMute(); render(); }
  else if (act === 'close') { S.modal = null; S.pickMode = null; render(); }
  else if (act === 'deckcard') {
    if (S.pickMode === 'remove' && S.P.deck.length > 5) { const [gone] = S.P.deck.splice(i, 1); log(`🗑️ Removed <b>${gone.name}</b> — deck now ${S.P.deck.length}.`); }
    else if (S.pickMode === 'upgrade' && !S.P.deck[i].up) { S.P.deck[i] = upgraded(S.P.deck[i]); log(`🔨 Upgraded to <b>${S.P.deck[i].name}</b>!`); sfx.block(); }
    const wasPick = S.pickMode; S.pickMode = null; S.modal = null;
    if (wasPick === 'upgrade' && S.screen === 'rest') finishRoom(); else render();
  }
});
document.addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '9') doPlayCard(+e.key - 1);
  else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (S.screen === 'combat') doEndTurn();
    else if (S.screen === 'title') { S.screen = 'map'; render(); }
  }
  else if (e.key === 'q' || e.key === 'Q') usePotion(0);
  else if (e.key === 'w' || e.key === 'W') usePotion(1);
  else if (e.key === 'r' || e.key === 'R') usePotion(2);
  else if (e.key === 'd' || e.key === 'D') { S.modal = S.modal === 'deck' ? null : 'deck'; render(); }
  else if (e.key === 'm' || e.key === 'M') { S.muted = toggleMute(); render(); }
  else if (e.key === 'Escape') { S.modal = null; S.pickMode = null; render(); }
});

/* ---------------- deterministic screenshot states (?shot=…&seed=1) ---------------- */
function shotState(kind) {
  // A rich mid-run tableau, built through the same state the real game uses.
  S.act = 2; S.map = genActMap(rng, 2);
  S.P.deck = [...STARTER_DECK.map(i => CARDS[i]),
    CARDS[24], CARDS[30], CARDS[15], CARDS[36], CARDS[28], upgraded(CARDS[6]), CARDS[41], CARDS[33]]; // 18 cards
  S.P.hp = 54; S.P.maxHp = 82; S.P.gold = 187;
  S.P.relics = ['Ember Heart', 'Bronze Bell', 'Whetstone', 'War Banner'];
  S.P.potions = [0, 2, 5];
  S.floors = 22; S.kills = 31; S.started = Date.now() - 11 * 60 * 1000 - 4000;
  // mark a believable path up the Act II map
  let cur = S.map[0][1];
  for (let f = 0; f <= 6; f++) { cur.done = true; S.here = cur.id; cur = nodeById(S.map, cur.next[0]); }
  cur.done = true; S.here = cur.id;
  if (kind === 'start') { S.screen = 'title'; S.act = 1; S.map = genActMap(rng, 1); S.here = null;
    S.P = freshPlayer(); S.floors = 0; S.kills = 0; S.started = Date.now(); return; }
  if (kind === 'end') {
    S.act = 3; S.map = genActMap(rng, 3);
    S.map.flat().forEach(n => n.done = true);
    S.here = S.map[14][0].id; S.floors = 45; S.kills = 68;
    S.P.hp = 37; S.P.gold = 214; S.P.relics.push('Sovereign\'s Crown', 'Phoenix Egg');
    S.over = { win: true, at: S.started + 24 * 60 * 1000 }; S.screen = 'end'; return;
  }
  if (kind === 'reward') {
    S.combatKind = 'elite';
    S.reward = { gold: 84, kind: 'elite', relic: RELICS[9], potion: 0,
                 cards: [CARDS[44], CARDS[35], CARDS[29], CARDS[47]] };
    S.P.relics.push('Scholar\'s Lens');
    S.log = ['💀 <b>Gloom Matriarch</b> crumbles to ash!', 'Relic gained: <b>🔍 Scholar\'s Lens</b> — rewards offer 4 choices.'];
    S.screen = 'reward'; return;
  }
  // default 'play': mid-combat cover — deck, hand, energy, intents AND map all on screen
  const foes = [makeFoe(ENEMIES[6], rng, 22), makeFoe(ENEMIES[5], rng, 22), makeFoe(ENEMIES[7], rng, 22)];
  foes[0].moveIdx = 2; foes[1].moveIdx = 0; foes[2].moveIdx = 2;
  S.B = newBattle(S.P, foes, rng);
  foes[0].hp = 41; foes[0].maxHp = 64; foes[0].vuln = 2;   // Rust Knight → 💥 Heavy 17
  foes[1].hp = 33; foes[1].maxHp = 46; foes[1].burn = 3; foes[1].vuln = 1; // Ember Cultist → 🔥 Burn
  foes[2].hp = 28; foes[2].maxHp = 48; foes[2].block = 6; foes[2].weak = 1; foes[2].vuln = 1; // Venom Widow → ⚔️ 12
  S.P.block = 11; S.P.str = 2; S.B.energy = 3; S.B.turn = 4; S.target = 0;
  S.B.hand = [CARDS[40], CARDS[24], CARDS[1], CARDS[36], CARDS[13], CARDS[30]]; // Dragonheart…Chain Lightning
  S.B.draw = S.P.deck.slice(0, 9); S.B.discard = S.P.deck.slice(9, 12); S.B.exhaust = [CARDS[3]];
  S.combatKind = 'elite'; S.screen = 'combat';
  S.log = ['💀 Elite floor — <b>Rust Knight</b> winds up a <b>💥 Heavy 17</b>.',
           '🔥 Ember Cultist burns for 3. Your move: 3 Energy, 6 cards.'];
}
if (SHOT) shotState(SHOT);
render();

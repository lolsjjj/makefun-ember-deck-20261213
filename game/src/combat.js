// Ember Deck combat engine — energy, block, Burn / Weak / Vulnerable / Strength,
// telegraphed enemy intents, draw/discard/exhaust piles. Pure state transitions:
// main.js owns rendering, this module owns the maths, so every number on screen
// (intent badges, damage previews, HP bars) comes from one place.
export function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Damage a card hit will actually deal to a foe (Strength, Weak, Vulnerable).
export function hitDamage(base, attacker, defender) {
  let d = base + (attacker.str || 0);
  if (attacker.weak > 0) d = Math.floor(d * 0.75);
  if (defender.vuln > 0) d = Math.floor(d * 1.5);
  return Math.max(0, d);
}
// Apply damage through Block. Returns HP actually lost.
export function dealDamage(target, amount) {
  const blocked = Math.min(target.block || 0, amount);
  target.block = (target.block || 0) - blocked;
  const lost = amount - blocked;
  target.hp = Math.max(0, target.hp - lost);
  return lost;
}
export function intentOf(foe) {
  const [kind, value, label] = foe.def.moves[foe.moveIdx % foe.def.moves.length];
  const icon = { attack: '⚔️', heavy: '💥', block: '🛡️', buff: '💪', debuff: '🌀', burn: '🔥' }[kind];
  const shown = (kind === 'attack' || kind === 'heavy')
    ? value + foe.str : value;
  return { kind, value, icon, label, shown };
}
// Play one card from hand. B = battle, P = player, fx events pushed for UI/sound.
export function playCard(B, P, handIdx, targetIdx, rng) {
  const card = B.hand[handIdx];
  if (!card || card.cost > B.energy) return null;
  B.energy -= card.cost;
  B.hand.splice(handIdx, 1);
  const fx = card.fx, events = [{ t: 'card', card }];
  const foes = B.foes.filter(f => f.hp > 0);
  const targets = fx.aoe ? foes : [B.foes[targetIdx] && B.foes[targetIdx].hp > 0 ? B.foes[targetIdx] : foes[0]].filter(Boolean);
  if (fx.dmg) {
    for (const foe of targets) {
      for (let h = 0; h < (fx.hits || 1); h++) {
        if (foe.hp <= 0) break;
        const lost = dealDamage(foe, hitDamage(fx.dmg, P, foe));
        events.push({ t: 'hit', foe, lost });
        if (foe.hp <= 0) events.push({ t: 'kill', foe });
      }
    }
  }
  for (const foe of targets) {
    if (fx.burn) foe.burn += fx.burn;
    if (fx.weak) foe.weak += fx.weak;
    if (fx.vuln) foe.vuln += fx.vuln;
  }
  if (fx.block) { P.block += fx.block; events.push({ t: 'block', n: fx.block }); }
  if (fx.str) { P.str += fx.str; events.push({ t: 'str', n: fx.str }); }
  if (fx.energy) B.energy += fx.energy;
  if (fx.heal) { P.hp = Math.min(P.maxHp, P.hp + fx.heal); events.push({ t: 'heal', n: fx.heal }); }
  if (fx.self) { P.hp = Math.max(1, P.hp - fx.self); events.push({ t: 'self', n: fx.self }); }
  if (fx.gold) { P.gold += fx.gold; events.push({ t: 'gold', n: fx.gold }); }
  if (fx.draw) drawCards(B, fx.draw, rng);
  (fx.exhaust ? B.exhaust : B.discard).push(card);
  B.played++;
  return events;
}
export function drawCards(B, n, rng) {
  for (let i = 0; i < n; i++) {
    if (B.hand.length >= 10) return;
    if (!B.draw.length) {
      if (!B.discard.length) return;
      B.draw = shuffle(rng, B.discard); B.discard = [];
    }
    B.hand.push(B.draw.pop());
  }
}
// End of player turn: discard hand, then every living foe executes its intent.
// Burn ticks at the start of the foe's action; statuses decay after acting.
export function enemyPhase(B, P, rng) {
  const events = [];
  B.discard.push(...B.hand); B.hand = [];
  for (const foe of B.foes) {
    if (foe.hp <= 0) continue;
    if (foe.burn > 0) {
      const lost = dealDamage(foe, foe.burn);
      events.push({ t: 'burn', foe, lost });
      foe.burn = Math.max(0, foe.burn - 1);
      if (foe.hp <= 0) { events.push({ t: 'kill', foe }); continue; }
    }
    const it = intentOf(foe);
    if (it.kind === 'attack' || it.kind === 'heavy') {
      const raw = hitDamage(it.value, foe, P);
      const lost = dealDamage(P, raw);
      events.push({ t: 'hurt', foe, lost, raw });
      if (P.relics.includes('Thorn Mail') && lost >= 0) { dealDamage(foe, 3); events.push({ t: 'thorns', foe }); }
    } else if (it.kind === 'block') { foe.block += it.value; events.push({ t: 'foeblock', foe, n: it.value }); }
    else if (it.kind === 'buff') { foe.str += it.value; events.push({ t: 'foebuff', foe, n: it.value }); }
    else if (it.kind === 'debuff') { P.weak += 1; events.push({ t: 'debuff', foe }); }
    else if (it.kind === 'burn') { P.burn += it.value; events.push({ t: 'playerburn', foe, n: it.value }); }
    foe.moveIdx++;
    foe.weak = Math.max(0, foe.weak - 1);
    foe.vuln = Math.max(0, foe.vuln - 1);
  }
  // player Burn ticks as the new turn opens; Block and Weak decay
  if (P.burn > 0 && P.hp > 0) {
    const lost = dealDamage(P, P.burn);
    events.push({ t: 'playerburntick', lost });
    P.burn = Math.max(0, P.burn - 1);
  }
  P.weak = Math.max(0, P.weak - 1);
  return events;
}
export function startPlayerTurn(B, P, rng, first) {
  P.block = first && P.relics.includes('Bronze Bell') ? 8 : 0;
  B.energy = 3 + (P.relics.includes('Sovereign\'s Crown') ? 1 : 0)
           + (first && P.relics.includes('Kindled Core') ? 1 : 0);
  B.turn++;
  drawCards(B, 5 + (first && P.relics.includes('Ashen Boots') ? 1 : 0), rng);
}
export function newBattle(P, foes, rng) {
  const B = { foes, draw: shuffle(rng, P.deck), hand: [], discard: [], exhaust: [],
              energy: 3, turn: 0, played: 0 };
  P.block = 0; P.str = (P.relics.includes('Whetstone') ? 1 : 0) + (P.nextStr || 0); P.nextStr = 0;
  P.weak = 0; P.vuln = 0; P.burn = 0;
  if (P.relics.includes('War Banner')) foes.forEach(f => f.vuln += 1);
  startPlayerTurn(B, P, rng, true);
  return B;
}
export const battleWon = B => B.foes.every(f => f.hp <= 0);

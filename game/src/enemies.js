// Ember Deck bestiary — 14 original enemy types (10 regular, 3 elite, 1 final boss
// plus 2 act bosses drawn from the elite tier), each with a telegraphed intent
// cycle: attack / heavy / block / buff / debuff / summon-lite. Intents are shown
// to the player before they resolve — planning around them is the game.
// Tuple: [name, icon, hp, act, tier, moves]  move: [kind, value, label]
const M = {
  atk: v => ['attack', v, `Attack ${v}`],
  heavy: v => ['heavy', v, `Heavy ${v}`],
  blk: v => ['block', v, `Block ${v}`],
  buf: v => ['buff', v, `Strength +${v}`],
  dbf: v => ['debuff', v, `Weaken you`],
  brn: v => ['burn', v, `Burn ${v}`],
};
const T = [
  ['Ash Imp', '👺', 26, 1, 'normal', [M.atk(6), M.atk(8), M.blk(6)]],
  ['Cinder Rat', '🐀', 22, 1, 'normal', [M.atk(5), M.atk(5), M.atk(9)]],
  ['Moss Golem', '🗿', 44, 1, 'normal', [M.blk(10), M.atk(9), M.heavy(14)]],
  ['Thorn Sprite', '🧚', 24, 1, 'normal', [M.dbf(1), M.atk(7), M.atk(7)]],
  ['Grave Hound', '🐺', 34, 1, 'normal', [M.atk(8), M.buf(2), M.atk(10)]],
  ['Ember Cultist', '🧙', 38, 2, 'normal', [M.brn(2), M.atk(9), M.buf(2)]],
  ['Rust Knight', '🤖', 56, 2, 'normal', [M.atk(11), M.blk(12), M.heavy(17)]],
  ['Venom Widow', '🕷️', 40, 2, 'normal', [M.atk(8), M.dbf(1), M.atk(12)]],
  ['Storm Djinn', '🧞', 48, 2, 'normal', [M.atk(10), M.atk(10), M.heavy(18)]],
  ['Obsidian Brute', '🦍', 72, 3, 'normal', [M.heavy(16), M.blk(14), M.atk(13)]],
  ['Pyre Warden', '👹', 92, 1, 'elite', [M.atk(11), M.brn(3), M.heavy(19), M.blk(12)]],
  ['Gloom Matriarch', '🦇', 104, 2, 'elite', [M.dbf(1), M.atk(13), M.buf(3), M.heavy(21)]],
  ['Iron Revenant', '💀', 128, 3, 'elite', [M.blk(18), M.heavy(22), M.atk(15), M.buf(2)]],
  ['The Ashen Sovereign', '👑', 210, 3, 'boss', [M.atk(15), M.brn(3), M.heavy(26), M.blk(20), M.buf(3), M.dbf(1)]],
];
export const ENEMIES = T.map(([name, icon, hp, act, tier, moves], i) => ({ id: i, name, icon, hp, act, tier, moves }));
export const ENEMY_COUNT = ENEMIES.length; // 14
export const ACT_NAMES = ['The Ashen Stair', 'The Drowned Vaults', 'The Sovereign\'s Pyre'];
export const ACT_BOSSES = [10, 11, 13]; // Pyre Warden, Gloom Matriarch, Ashen Sovereign

export function makeFoe(def, rng, floor) {
  const scale = 1 + floor * 0.045;
  const hp = Math.round(def.hp * scale * (0.92 + rng() * 0.16));
  return { def, name: def.name, icon: def.icon, hp, maxHp: hp, block: 0,
           burn: 0, weak: 0, vuln: 0, str: 0, moveIdx: Math.floor(rng() * def.moves.length),
           intent: null };
}
export function pickEncounter(act, kind, rng, floor) {
  if (kind === 'boss') return [makeFoe(ENEMIES[ACT_BOSSES[act - 1]], rng, floor)];
  if (kind === 'elite') {
    const pool = ENEMIES.filter(e => e.tier === 'elite' && e.act <= act);
    return [makeFoe(pool[Math.floor(rng() * pool.length)], rng, floor)];
  }
  const pool = ENEMIES.filter(e => e.tier === 'normal' && e.act <= act);
  const n = floor < 2 ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2); // 1–3 foes
  return Array.from({ length: n }, () => makeFoe(pool[Math.floor(rng() * pool.length)], rng, floor));
}
// 12 relics — passive run-long bonuses, won from elites, bosses, shops and events.
export const RELICS = [
  ['Ember Heart', '❤️‍🔥', '+10 Max HP, heal 10 now.'],
  ['Bronze Bell', '🔔', 'Start each fight with 8 Block.'],
  ['Whetstone', '🪨', 'Start each fight with 1 Strength.'],
  ['Lucky Coin', '🪙', 'Earn 25% more Gold.'],
  ['Ashen Boots', '🥾', 'Draw 1 extra card on turn 1.'],
  ['Vampire Fang', '🦷', 'Heal 2 HP after every fight.'],
  ['War Banner', '🚩', 'Enemies start with 1 Vulnerable.'],
  ['Kindled Core', '🔆', '+1 Energy on turn 1 of each fight.'],
  ['Thorn Mail', '🌵', 'Attackers take 3 damage back.'],
  ['Scholar\'s Lens', '🔍', 'Card rewards offer 4 choices.'],
  ['Phoenix Egg', '🥚', 'Once per run, revive at 30% HP.'],
  ['Sovereign\'s Crown', '👑', '+1 Energy every turn.'],
];
// 6 potions — one-use, thrown from the HUD (click a flask, or press Q/W/E).
export const POTIONS = [
  ['Fire Flask', '🧪', 'Deal 20 damage to the targeted enemy.'],
  ['Stone Tonic', '🫗', 'Gain 15 Block.'],
  ['Swift Draught', '💨', 'Gain 2 Energy and draw 2.'],
  ['Mending Salve', '🧴', 'Heal 12 HP.'],
  ['Fury Elixir', '😤', 'Gain 2 Strength this fight.'],
  ['Frost Bomb', '❄️', 'Apply 2 Weak and 2 Vulnerable to ALL enemies.'],
];

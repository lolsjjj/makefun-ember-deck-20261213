// Ember Deck map generation — 3 acts × 15 floors = a 45-room branching climb.
// Each act is a layered graph: 3–4 rooms per floor wired to 1–2 rooms above,
// with guaranteed rest before the boss, an elite band mid-act, and shops,
// events and treasure sprinkled by weight. Room types: fight, elite, event,
// shop, rest, treasure, boss.
export const ROOM_ICONS = { fight: '⚔️', elite: '💀', event: '❓', shop: '🛒', rest: '🔥', treasure: '🎁', boss: '👑', start: '🚩' };
export const ROOM_NAMES = { fight: 'Battle', elite: 'Elite', event: 'Mystery', shop: 'Merchant', rest: 'Campfire', treasure: 'Treasure', boss: 'Boss', start: 'Trailhead' };
export const FLOORS_PER_ACT = 15;
export const TOTAL_ROOMS = 45;

function roomType(rng, floor) {
  if (floor === FLOORS_PER_ACT - 1) return 'boss';
  if (floor === FLOORS_PER_ACT - 2) return 'rest';
  if (floor === 0) return 'fight';
  const r = rng();
  if (floor >= 5 && r < 0.16) return 'elite';
  if (r < 0.30) return 'event';
  if (r < 0.40) return 'shop';
  if (r < 0.50) return 'rest';
  if (r < 0.56) return 'treasure';
  return 'fight';
}
export function genActMap(rng, act) {
  const rows = [];
  for (let f = 0; f < FLOORS_PER_ACT; f++) {
    const n = f === FLOORS_PER_ACT - 1 ? 1 : 3 + Math.floor(rng() * 2); // 3–4 wide, 1 boss
    rows.push(Array.from({ length: n }, (_, i) => ({
      id: `${act}-${f}-${i}`, floor: f, col: i, cols: n,
      type: roomType(rng, f), next: [], done: false,
    })));
  }
  for (let f = 0; f < FLOORS_PER_ACT - 1; f++) {
    for (const node of rows[f]) {
      const above = rows[f + 1];
      const near = above.filter(a => Math.abs(a.col / Math.max(1, a.cols - 1) - node.col / Math.max(1, node.cols - 1)) < 0.55);
      const picks = new Set();
      picks.add(near[Math.floor(rng() * near.length)] || above[0]);
      if (rng() < 0.45 && near.length > 1) picks.add(near[Math.floor(rng() * near.length)]);
      node.next = [...picks].map(a => a.id);
    }
    // guarantee every room above is reachable from somewhere below
    for (const a of rows[f + 1]) {
      if (!rows[f].some(n => n.next.includes(a.id))) {
        const below = rows[f][Math.min(rows[f].length - 1, a.col)];
        if (!below.next.includes(a.id)) below.next.push(a.id);
      }
    }
  }
  return rows;
}
export function nodeById(rows, id) {
  for (const row of rows) for (const n of row) if (n.id === id) return n;
  return null;
}
// 8 mystery events — two choices each, real trade-offs, resolved in main.js.
export const EVENTS = [
  { icon: '🗿', title: 'The Weeping Statue', text: 'A stone face weeps molten gold. It whispers: “Take, and be lighter.”',
    choices: [['Take 90 Gold, lose 6 HP', { gold: 90, hp: -6 }], ['Pray: heal 12 HP', { hp: 12 }]] },
  { icon: '📚', title: 'Burning Library', text: 'Pages flutter like moths. One book still holds its words.',
    choices: [['Study: upgrade a random card', { upgrade: 1 }], ['Salvage: gain 60 Gold', { gold: 60 }]] },
  { icon: '🧌', title: 'Toll Troll', text: '“Coin or card, little ember. The bridge decides nothing — I do.”',
    choices: [['Pay 50 Gold', { gold: -50 }], ['Give up a random card', { remove: 1 }]] },
  { icon: '🌋', title: 'Ember Spring', text: 'The water glows. It smells of iron and second chances.',
    choices: [['Bathe: heal 20 HP', { hp: 20 }], ['Drink deep: +6 Max HP, lose 4 HP', { maxhp: 6, hp: -4 }]] },
  { icon: '🎲', title: 'The Gambler\'s Ghost', text: '“One roll. The house is dead, but the house remembers.”',
    choices: [['Gamble: 50% win 120 Gold, else lose 40', { gamble: 1 }], ['Walk away', {}]] },
  { icon: '🪦', title: 'Unmarked Grave', text: 'Something glints under the ash. Something else watches.',
    choices: [['Dig: gain a relic, lose 8 HP', { relic: 1, hp: -8 }], ['Leave it be: heal 6 HP', { hp: 6 }]] },
  { icon: '🦉', title: 'The Cartographer Owl', text: '“I have mapped every stair. For a price, one is yours.”',
    choices: [['Buy a potion + 40 Gold worth of maps', { potion: 1, gold: 40 }], ['Ask the way: draw strength (+1 Str next fight)', { nextStr: 1 }]] },
  { icon: '⚗️', title: 'Alchemist\'s Cart', text: 'Bottles clink. “No refunds. No questions. Mostly no explosions.”',
    choices: [['Buy 2 potions for 45 Gold', { potion: 2, gold: -45 }], ['Trade a card for a relic', { remove: 1, relic: 1 }]] },
];

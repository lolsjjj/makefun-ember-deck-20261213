// Ember Deck card pool — 48 original cards across 4 rarities (4 starter, 20 common,
// 16 uncommon, 8 rare). fx keys are read by combat.js: dmg/hits/aoe, block, draw,
// energy, heal, burn (damage over time), weak (-25% dealt), vuln (+50% taken),
// str (permanent +damage), exhaust, self (self damage), gold.
const T = [
  // ---- starter (4) ----
  ['Ember Jab', 1, 'Attack', 'starter', '🔥', 'Deal <b>6</b> damage.', { dmg: 6 }],
  ['Ash Guard', 1, 'Skill', 'starter', '🛡️', 'Gain <b>5</b> Block.', { block: 5 }],
  ['Spark Toss', 0, 'Attack', 'starter', '✨', 'Deal <b>3</b> damage. Draw <b>1</b>.', { dmg: 3, draw: 1 }],
  ['Kindle', 1, 'Skill', 'starter', '🕯️', 'Gain <b>1</b> Energy. Draw <b>1</b>. Exhaust.', { energy: 1, draw: 1, exhaust: 1 }],
  // ---- common (20) ----
  ['Cinder Cut', 1, 'Attack', 'common', '🗡️', 'Deal <b>8</b> damage.', { dmg: 8 }],
  ['Twin Fangs', 1, 'Attack', 'common', '🐺', 'Deal <b>4</b> damage <b>twice</b>.', { dmg: 4, hits: 2 }],
  ['Stone Skin', 1, 'Skill', 'common', '🪨', 'Gain <b>8</b> Block.', { block: 8 }],
  ['Quick Step', 0, 'Skill', 'common', '👟', 'Gain <b>4</b> Block. Draw <b>1</b>.', { block: 4, draw: 1 }],
  ['Searing Brand', 1, 'Attack', 'common', '♨️', 'Deal <b>5</b>. Apply <b>2 Burn</b>.', { dmg: 5, burn: 2 }],
  ['Trip Wire', 1, 'Skill', 'common', '🪤', 'Apply <b>2 Weak</b> and <b>1 Vulnerable</b>.', { weak: 2, vuln: 1 }],
  ['Heavy Swing', 2, 'Attack', 'common', '🪓', 'Deal <b>14</b> damage.', { dmg: 14 }],
  ['Iron Wall', 2, 'Skill', 'common', '🧱', 'Gain <b>13</b> Block.', { block: 13 }],
  ['Pocket Sand', 0, 'Skill', 'common', '🏖️', 'Apply <b>1 Weak</b>. Draw <b>1</b>.', { weak: 1, draw: 1 }],
  ['Flame Dart', 1, 'Attack', 'common', '🎯', 'Deal <b>7</b> to <b>ALL</b> enemies.', { dmg: 7, aoe: 1 }],
  ['Second Wind', 1, 'Skill', 'common', '🌬️', 'Draw <b>2</b> cards.', { draw: 2 }],
  ['Blood Price', 0, 'Skill', 'common', '🩸', 'Lose <b>2</b> HP. Gain <b>2</b> Energy.', { self: 2, energy: 2 }],
  ['Guarded Strike', 1, 'Attack', 'common', '⚔️', 'Deal <b>6</b>. Gain <b>5</b> Block.', { dmg: 6, block: 5 }],
  ['Oil Flask', 1, 'Skill', 'common', '🫙', 'Apply <b>3 Burn</b> to ALL enemies.', { burn: 3, aoe: 1 }],
  ['Headbutt', 1, 'Attack', 'common', '💥', 'Deal <b>9</b>. Apply <b>1 Weak</b>.', { dmg: 9, weak: 1 }],
  ['Bandage', 1, 'Skill', 'common', '🩹', 'Heal <b>5</b> HP. Exhaust.', { heal: 5, exhaust: 1 }],
  ['Shoulder Check', 1, 'Attack', 'common', '🦏', 'Deal <b>7</b>. Gain <b>4</b> Block.', { dmg: 7, block: 4 }],
  ['Focus Breath', 0, 'Skill', 'common', '🧘', 'Gain <b>1</b> Energy. Exhaust.', { energy: 1, exhaust: 1 }],
  ['Splinter Shot', 1, 'Attack', 'common', '🏹', 'Deal <b>3</b> damage <b>3 times</b>.', { dmg: 3, hits: 3 }],
  ['Coin Trick', 0, 'Skill', 'common', '🪙', 'Gain <b>8</b> Gold. Draw <b>1</b>.', { gold: 8, draw: 1 }],
  // ---- uncommon (16) ----
  ['Wildfire', 2, 'Attack', 'uncommon', '🌋', 'Deal <b>11</b> to ALL. Apply <b>2 Burn</b>.', { dmg: 11, aoe: 1, burn: 2 }],
  ['Executioner', 2, 'Attack', 'uncommon', '🪦', 'Deal <b>18</b> damage.', { dmg: 18 }],
  ['Bulwark Oath', 2, 'Power', 'uncommon', '🏰', 'Gain <b>16</b> Block. Draw <b>1</b>.', { block: 16, draw: 1 }],
  ['Adrenal Surge', 1, 'Skill', 'uncommon', '💉', 'Gain <b>2</b> Energy. Draw <b>2</b>. Exhaust.', { energy: 2, draw: 2, exhaust: 1 }],
  ['Venom Edge', 1, 'Attack', 'uncommon', '🐍', 'Deal <b>6</b>. Apply <b>3 Burn</b>, <b>1 Vulnerable</b>.', { dmg: 6, burn: 3, vuln: 1 }],
  ['War Cry', 1, 'Power', 'uncommon', '📣', 'Gain <b>2 Strength</b> for this fight.', { str: 2 }],
  ['Mirror Shield', 1, 'Skill', 'uncommon', '🪞', 'Gain <b>9</b> Block. Draw <b>1</b>.', { block: 9, draw: 1 }],
  ['Chain Lightning', 2, 'Attack', 'uncommon', '⚡', 'Deal <b>9</b> to ALL enemies <b>twice</b>.', { dmg: 9, hits: 2, aoe: 1 }],
  ['Life Drain', 2, 'Attack', 'uncommon', '🧛', 'Deal <b>10</b>. Heal <b>5</b> HP.', { dmg: 10, heal: 5 }],
  ['Exposed Nerve', 1, 'Skill', 'uncommon', '🎭', 'Apply <b>3 Vulnerable</b> to ALL enemies.', { vuln: 3, aoe: 1 }],
  ['Whirlwind', 2, 'Attack', 'uncommon', '🌪️', 'Deal <b>5</b> to ALL, <b>3 times</b>.', { dmg: 5, hits: 3, aoe: 1 }],
  ['Fortify', 1, 'Power', 'uncommon', '🔩', 'Gain <b>1 Strength</b> and <b>8</b> Block.', { str: 1, block: 8 }],
  ['Phoenix Feather', 1, 'Skill', 'uncommon', '🪶', 'Heal <b>9</b> HP. Exhaust.', { heal: 9, exhaust: 1 }],
  ['Sunder', 2, 'Attack', 'uncommon', '🔨', 'Deal <b>13</b>. Apply <b>2 Vulnerable</b>.', { dmg: 13, vuln: 2 }],
  ['Time Dilation', 2, 'Skill', 'uncommon', '⏳', 'Draw <b>3</b>. Gain <b>1</b> Energy.', { draw: 3, energy: 1 }],
  ['Ember Rain', 1, 'Attack', 'uncommon', '☄️', 'Deal <b>4</b> to ALL. Apply <b>1 Burn</b>.', { dmg: 4, aoe: 1, burn: 1 }],
  // ---- rare (8) ----
  ['Dragonheart', 3, 'Attack', 'rare', '🐉', 'Deal <b>26</b> damage. Apply <b>4 Burn</b>.', { dmg: 26, burn: 4 }],
  ['Aegis of Dawn', 2, 'Power', 'rare', '🌅', 'Gain <b>22</b> Block. Draw <b>2</b>.', { block: 22, draw: 2 }],
  ['Meteor Fall', 3, 'Attack', 'rare', '🌠', 'Deal <b>20</b> to ALL enemies.', { dmg: 20, aoe: 1 }],
  ['Undying Flame', 2, 'Power', 'rare', '♾️', 'Gain <b>3 Strength</b>. Heal <b>6</b>.', { str: 3, heal: 6 }],
  ['Grand Finale', 3, 'Attack', 'rare', '🎆', 'Deal <b>12</b> damage <b>3 times</b>.', { dmg: 12, hits: 3 }],
  ['Perfect Recall', 1, 'Skill', 'rare', '🧠', 'Draw <b>4</b> cards. Gain <b>1</b> Energy.', { draw: 4, energy: 1 }],
  ['Soul Harvest', 2, 'Attack', 'rare', '👻', 'Deal <b>15</b>. Heal <b>8</b>. Gain <b>15</b> Gold.', { dmg: 15, heal: 8, gold: 15 }],
  ['Cataclysm', 3, 'Attack', 'rare', '🌌', 'Deal <b>16</b> to ALL. Apply <b>2 Weak</b>, <b>2 Vulnerable</b>.', { dmg: 16, aoe: 1, weak: 2, vuln: 2 }],
];
const HUES = { Attack: '#7a2a20', Skill: '#1e4a5a', Power: '#5a3a7a' };
export const CARDS = T.map(([name, cost, type, rarity, icon, text, fx], i) => ({
  id: i, name, cost, type, rarity, icon, text, fx, hue: HUES[type],
}));
export const STARTER_DECK = [0, 0, 0, 0, 1, 1, 1, 1, 2, 3]; // 4 Jab, 4 Guard, Spark, Kindle = 10
export const CARD_COUNT = CARDS.length; // 48
export function upgraded(card) {
  const fx = { ...card.fx };
  if (fx.dmg) fx.dmg += 3;
  if (fx.block) fx.block += 3;
  if (fx.heal) fx.heal += 3;
  if (fx.burn) fx.burn += 1;
  if (!fx.dmg && !fx.block && !fx.heal) fx.draw = (fx.draw || 0) + 1;
  return { ...card, name: card.name + '+', fx, up: true,
    text: card.text.replace(/<b>(\d+)<\/b>/, (m, n) => `<b>${+n + 3}</b>`) };
}
export function rewardPool(rng, elite) {
  const roll = () => {
    const r = rng();
    const want = elite ? (r < 0.35 ? 'rare' : r < 0.8 ? 'uncommon' : 'common')
                       : (r < 0.08 ? 'rare' : r < 0.42 ? 'uncommon' : 'common');
    const pool = CARDS.filter(c => c.rarity === want);
    return pool[Math.floor(rng() * pool.length)];
  };
  const out = [];
  while (out.length < 3) { const c = roll(); if (!out.includes(c)) out.push(c); }
  return out;
}

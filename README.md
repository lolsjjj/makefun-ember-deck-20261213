# 🔥 Ember Deck — 48 Cards · 14 Foes · 45 Rooms · 3 Acts

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rank.svg/lolsjjj/makefun-ember-deck-20261213/)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/reward.svg/lolsjjj/makefun-ember-deck-20261213/)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

A complete, original **roguelike deckbuilder** that runs offline in a desktop
browser from static files — no build step, no network, no libraries. Climb a
burning stair of **45 branching rooms across 3 acts**, read every enemy's
telegraphed intent, spend **3 Energy** a turn, draft a deck that snowballs,
and kill **The Ashen Sovereign 👑** on floor 45. Death ends the run; every
seed is a new stair.

![Mid-combat: hand, energy, enemy intents and the Act II map on one screen](screenshots/1-cover.jpg)

## The numbers

| | |
|---|---|
| 🎴 **48 cards** | 4 starter · 20 common · 16 uncommon · 8 rare — attacks, skills, powers, multi-hit, AoE, exhaust, card upgrades (`+3`) |
| 👹 **14 enemy types** | 10 regular · 3 elites · act bosses up to the 210-HP Ashen Sovereign, each with a telegraphed intent cycle (attack / heavy / block / buff / debuff / burn) |
| 🗺️ **45 rooms · 3 acts** | branching map: ⚔️ battles, 💀 elites, ❓ mystery events, 🛒 merchants, 🔥 campfires, 🎁 treasure, 👑 boss per act |
| 🏆 **12 relics** | run-long passives from elites/bosses/shops — extra Energy, revive egg, thorn mail, 4-card drafts… |
| 🧪 **6 potions** | fire flask, stone tonic, swift draught, salve, fury elixir, frost bomb (keys Q/W/R) |
| ❓ **8 mystery events** | two-choice trade-offs: gold vs HP, relic vs card, gamble with a ghost… |
| 🔥 **4 status effects** | Burn (ticks), Weak (−25%), Vulnerable (+50%), Strength (+damage), plus Block and an incoming-damage preview |
| 🔊 **Synth sound** | WebAudio card/hit/block/coin/heal/win cues — zero audio files, `M` mutes |

## How to play

```bash
node serve.ts        # then open http://localhost:8080
```

- **Mouse:** click a glowing map room to enter it; click a card to play it;
  click a foe to target it; END TURN when your Energy is spent.
- **Keyboard:** `1–9` play card · `Space` end turn · `Q/W/R` potions ·
  `D` deck view · `M` mute · `Esc` close.
- After each fight, draft **1 of 3 cards** (or skip to stay lean). Elites and
  bosses drop relics. Merchants sell cards/potions/relics and card removal.
  Campfires heal 30% **or** upgrade a card. Score = rooms, kills, gold, HP,
  deck size, victory bonus, minus time.
- `?seed=123` in the URL replays the same run. Screenshot states:
  `?shot=start|play|reward|end&seed=1`.

## Code map

```
game/index.html        page shell
game/style.css         all art direction (DOM/CSS, emoji actors, no images)
game/src/cards.js      the 48-card pool, starter deck, rewards, upgrades
game/src/enemies.js    14-foe bestiary, intent cycles, 12 relics, 6 potions
game/src/map.js        3×15 branching act maps, room types, 8 events
game/src/combat.js     energy/block/status engine, intent maths, enemy phase
game/src/audio.js      WebAudio synth cues
game/src/main.js       run state machine, rendering, input, screenshot states
main.ts                hands in game/ + screenshots/ + dossier.json (Node stdlib)
vendor/makefun-game.ts make.fun dossier library (copied unchanged from the kit)
```

## License

MIT — see [LICENSE](LICENSE). All names, cards, enemies and art direction are
original to this entry.

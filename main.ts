// Ember Deck — entry program (Node 22+, standard library only).
// The game is the static site in game/ (index.html + ES modules + CSS, no build
// step, no network): a roguelike deckbuilder with 48 cards, 14 enemy types,
// 3 acts / 45 branching rooms, 12 relics, 6 potions and 8 mystery events.
// This program hands it in: it copies game/ and screenshots/ beside this file
// into the output directory ($MAKEFUN_OUTPUT_DIR, else /output) and writes
// dossier.json there with the vendored make.fun library, under the bounty's
// caps (4 screenshots, 256 KiB each, dossier text 160 KiB).
// Play locally:  node serve.ts   →   http://localhost:8080
// Test handoff:  MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Ember Deck handed in: game/ + screenshots/ + dossier.json → ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused: ${err.message}`);
  process.exitCode = 1;
}

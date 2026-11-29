// Tumbleworks — make.fun program entrypoint (Node 22, standard library only).
// The game lives in game/ as plain static files a desktop browser opens offline.
// This program copies game/ and screenshots/ beside it into the output dir and
// writes dossier.json, the summary the judge reads, using the vendored library.
//
// Run it locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game with:  python3 -m http.server 8080 --directory game

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast on a bad bundle instead of copying it and refusing at the end:
// every screenshot named in shots.json must exist and fit the 256 KiB cap,
// and game/ must fit the scorer's file-count and byte caps.
import { readdirSync, readFileSync, statSync } from 'node:fs';
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
for (const s of shots) {
  const p = join(here, 'screenshots', s.name);
  if (!existsSync(p)) throw new Error(`missing screenshot ${s.name}`);
  const n = statSync(p).size;
  if (n > 262144) throw new Error(`screenshot ${s.name} is ${n} bytes, over the 256 KiB cap`);
}
let gameFiles = 0, gameBytes = 0;
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else { gameFiles++; gameBytes += statSync(p).size; }
  }
};
walk(join(here, 'game'));
if (gameFiles > 993) throw new Error(`game/ has ${gameFiles} files, over the 993 cap`);
if (gameBytes > 50331648) throw new Error(`game/ is ${gameBytes} bytes, over the 48 MiB cap`);

// The game and its screenshots are the entry; copy them whole.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: 4 screenshots max, each at most 256 KiB; game/ at most
// 993 files and 48 MiB in all. The dossier text budget is 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Tumbleworks dossier written to', join(out, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; the grader keeps a run's output,
  // so print the refusal here, where a local run can read it, and exit 1.
  console.error('dossier refused:', err.message);
  process.exitCode = 1;
}

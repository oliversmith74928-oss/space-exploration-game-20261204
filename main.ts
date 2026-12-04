// Astral Chart — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library, exactly as the bounty requires. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory starts clean and receives exactly the hand-in:
// the playable game, the screenshots of it, and the dossier that
// describes both. Nothing else is written.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, from the kit's gate: only text_max_bytes shapes
// the dossier's bytes; the rest refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; game/ past 993 entries or
// 48 MiB, or a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // A short receipt on stdout: what was handed in and how big it is.
  const { readdirSync, statSync } = await import('node:fs');
  const countEntries = (dir: string): number => {
    let n = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      n++;
      if (entry.isDirectory()) n += countEntries(join(dir, entry.name));
    }
    return n;
  };
  const gameEntries = countEntries(join(out, 'game'));
  const shotCount = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).length;
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: wrote ${out}/dossier.json (${dossierBytes} bytes) for game/ (${gameEntries} entries) and ${shotCount} screenshot(s)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print the reason plainly and
  // exit 1. The grader keeps a run's output, so a local run is where this
  // is read before the entry is submitted.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

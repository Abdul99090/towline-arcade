// Towline's hand-in program (Node 22, standard library only): it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library. Outside the
// grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The copy skips any path whose name starts with a dot, so nothing hidden
// ever reaches the output tree.

import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy a directory tree, skipping dot-leading names at every level.
function copyTree(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile()) copyFileSync(from, to);
  }
}

mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Count files and dot-leading paths in a staged tree.
function countDotPaths(dir, prefix) {
  let bad = 0;
  let files = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) bad++;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = countDotPaths(p, `${prefix}${entry.name}/`);
      bad += sub.bad;
      files += sub.files;
    } else if (entry.isFile()) {
      files++;
    }
  }
  return { bad, files };
}

// A quick self-check of the staged tree, printed for the maker's own runs,
// only when the dossier was actually written: how many screenshots made it,
// and whether any dot-leading path slipped in.
if (!process.exitCode) {
  const gameCheck = countDotPaths(join(out, 'game'), 'game/');
  const shotCheck = countDotPaths(join(out, 'screenshots'), 'screenshots/');
  console.log(
    `main.ts: staged game/ (${gameCheck.files} files) and screenshots/ (${shotCheck.files} files); ` +
    `dot-leading paths: ${gameCheck.bad + shotCheck.bad}`,
  );
  if (gameCheck.bad + shotCheck.bad > 0) process.exitCode = 1;
}

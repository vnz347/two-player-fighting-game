// Ember Clash — entrypoint for the make.fun "best two-player fighting game" bounty.
//
// Ember Clash is a local two-player fighting game: two fighters on one keyboard,
// four selectable characters, best-of-three rounds, blocking, dashing, special
// moves, and synthesized sound effects. The whole game is plain static files
// under game/ (game/index.html plus its scripts, no libraries, no network).
//
// What this script does, in order:
//   1. sanity-checks the entry beside this file (game/index.html must exist,
//      screenshots/ must hold 3 or 4 real PNG/JPEG images),
//   2. copies game/ and screenshots/ into the output directory,
//   3. asks the vendored make.fun library to summarize the result as
//      dossier.json, the document the judge reads.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader's container, MAKEFUN_OUTPUT_DIR is unset and the output
// directory is /output.

import { closeSync, cpSync, existsSync, mkdirSync, openSync, readdirSync, readSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The folder holding this script, and where the finished entry goes.
const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's limits for this bounty, taken from the kit's gate: the text
// budget shapes how much source the dossier carries, the rest are hard
// refusals (too many or too large screenshots, too many or too large game
// files, or a game path that is too long). They must stay exactly as the
// kit sets them, or the dossier the judge sees would change.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const MIN_SHOTS = 3;
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 262144;

// ---------------------------------------------------------------- helpers

/** The first `length` bytes of the file at `path`. */
function readHead(path: string, length: number): Uint8Array {
  const head = new Uint8Array(length);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, length, 0);
  } finally {
    closeSync(fd);
  }
  return head;
}

/** Every file under `dir`, as paths relative to `dir`, deepest first order aside. */
function walkFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const child of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === '' ? child.name : `${prefix}/${child.name}`;
    if (child.isDirectory()) found.push(...walkFiles(join(dir, child.name), rel));
    else if (child.isFile()) found.push(rel);
  }
  return found;
}

/** True when the first bytes look like a PNG signature or a JPEG SOI marker. */
function isPngOrJpeg(firstBytes: Uint8Array): boolean {
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (firstBytes.length >= 8 && pngMagic.every((byte, i) => firstBytes[i] === byte)) return true;
  return firstBytes.length >= 3 && firstBytes[0] === 0xff && firstBytes[1] === 0xd8 && firstBytes[2] === 0xff;
}

/**
 * Checks the entry before anything is copied. Returns the game file list and
 * the screenshot names so the caller can report them. Throws a plain Error
 * naming the first problem, so a broken entry fails loudly here instead of
 * producing a dossier the scorer would refuse.
 */
function checkEntryReady(root: string): { gameFiles: string[]; shots: string[] } {
  const indexPath = join(root, 'game', 'index.html');
  if (!existsSync(indexPath)) {
    throw new Error(`game/index.html is missing — the page a browser opens must sit at game/'s root`);
  }

  const gameDir = join(root, 'game');
  const gameFiles = walkFiles(gameDir);

  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    throw new Error(`screenshots/ is missing — the entry needs ${MIN_SHOTS} to ${MAX_SHOTS} screenshots`);
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (shots.length < MIN_SHOTS || shots.length > MAX_SHOTS) {
    throw new Error(`screenshots/ holds ${shots.length} image(s), expected ${MIN_SHOTS} to ${MAX_SHOTS}`);
  }
  for (const name of shots) {
    const shotPath = join(shotsDir, name);
    const size = statSync(shotPath).size;
    if (size > MAX_SHOT_BYTES) {
      throw new Error(`screenshots/${name} is ${size} bytes, over the ${MAX_SHOT_BYTES} byte limit`);
    }
    const head = readHead(shotPath, 8);
    if (!isPngOrJpeg(head)) {
      throw new Error(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return { gameFiles, shots };
}

// ---------------------------------------------------------------- the build

function main(): void {
  const { gameFiles, shots } = checkEntryReady(entryRoot);

  mkdirSync(outputRoot, { recursive: true });
  cpSync(join(entryRoot, 'game'), join(outputRoot, 'game'), { recursive: true });
  mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
  if (existsSync(join(entryRoot, 'screenshots'))) {
    cpSync(join(entryRoot, 'screenshots'), join(outputRoot, 'screenshots'), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputRoot, dossierCaps);
  } catch (err) {
    if (err instanceof DossierError) {
      // The library refused the entry and its message says which rule broke.
      // Print that, mark the run failed, and stop — there is no dossier to hand in.
      console.error(`Ember Clash: no dossier.json written — ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  const dossierPath = join(outputRoot, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  const digest = createHash('sha256').update(dossier).digest('hex');
  console.log(
    `Ember Clash: handed in ${gameFiles.length} game file(s) and ${shots.length} screenshot(s) ` +
      `(${shots[0]} is the cover); dossier.json is ${dossier.length} bytes, sha256 ${digest}`,
  );
}

main();

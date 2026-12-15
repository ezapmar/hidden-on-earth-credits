#!/usr/bin/env node
/*
  build-icons.mjs — the site's icon files, from the one drawing of the mark.

  `assets/logo.svg` is the mark. The pages, the game and the web manifest name five raster copies
  of it, at the sizes below; this script writes them, so none is drawn or resized by hand.

    node tools/build-icons.mjs [--check]

  --check writes nothing and exits non-zero if a file is missing, the wrong size, or no longer
  the drawing; the icon test uses the same comparison.
*/

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = 'assets/logo.svg';

/** Every icon file the site names, and the edge it is drawn at. */
export const ICONS = [
  { file: 'assets/icon-512.png', size: 512 },          // the web manifest
  { file: 'assets/icon-512.webp', size: 512 },         // page headers, the home page, the game
  { file: 'assets/icon-192.png', size: 192 },          // the web manifest
  { file: 'assets/apple-touch-icon.png', size: 180 },  // Add to Home Screen on iOS
  { file: 'assets/favicon-64.png', size: 64 },         // the browser tab
];

/** The drawing is 1024 units and every knot edge is on a whole unit, so at twice that no knot
    edge is blurred by the rasteriser; the resize then averages true pixels. */
const OVERSAMPLE = 2;

/** The largest difference in one colour channel between a file and a fresh render before the
    file counts as another picture. Encoders and rasterisers differ by a step or two between
    machines; a changed drawing differs by far more. */
export const TOLERANCE = 8;

async function drawing() {
  const svg = await fs.readFile(path.join(REPO, SOURCE));
  return sharp(svg, { density: 72 * OVERSAMPLE }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
}

/** The drawing at `size` pixels, as an encoder-ready sharp pipeline. */
function at(big, size) {
  return sharp(big.data, { raw: big.info }).resize(size, size);
}

/** Why each icon file is not the drawing at its size; empty when all of them are. */
export async function mismatches() {
  const big = await drawing();
  const problems = [];
  for (const { file, size } of ICONS) {
    let have;
    try {
      have = await sharp(path.join(REPO, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    } catch {
      problems.push(`${file}: missing or unreadable`);
      continue;
    }
    if (have.info.width !== size || have.info.height !== size) {
      problems.push(`${file}: ${have.info.width}x${have.info.height}, expected ${size}x${size}`);
      continue;
    }
    const want = await at(big, size).raw().toBuffer();
    let worst = 0;
    for (let i = 0; i < want.length; i++) worst = Math.max(worst, Math.abs(want[i] - have.data[i]));
    if (worst > TOLERANCE) problems.push(`${file}: not ${SOURCE} (a channel is off by ${worst}; run npm run icons)`);
  }
  return problems;
}

async function main() {
  if (process.argv.includes('--check')) {
    const problems = await mismatches();
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log(`${ICONS.length} icon files match ${SOURCE}`);
    return;
  }
  const big = await drawing();
  for (const { file, size } of ICONS) {
    const image = at(big, size);
    const data = await (file.endsWith('.webp') ? image.webp({ lossless: true }) : image.png({ compressionLevel: 9 })).toBuffer();
    await fs.writeFile(path.join(REPO, file), data);
    console.log(`${file}  ${size}px  ${data.length} bytes`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(`error: ${e.message}`); process.exit(1); });
}

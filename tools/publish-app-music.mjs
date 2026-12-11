#!/usr/bin/env node
/* Publishes the iPad app's remote music tracks, which the app downloads instead of bundling.

   The app bundles a few calm tracks and fetches the rest from
   https://hiddenonearth.ucer.us/assets/music/<sha256>.m4a (MusicStore.base). The app's
   Resources/MusicRemote folder holds those files, each named by the SHA-256 of its bytes, and
   Resources/music.json lists every track, marking the downloaded ones "remote" with their
   "sha256". This copies the files to assets/music/<sha256>.m4a.

   Nothing here is ever deleted. An installed copy of an older build keeps asking for the files
   its list names, so a file stays published as long as any build might want it. Names carry the
   hash of their bytes, so old and new never collide.

   Refuses any name that is not 64 lowercase hex digits and ".m4a", and any file whose full
   SHA-256 differs from its name or from the sha256 in music.json.

   Usage:
     node tools/publish-app-music.mjs [--app ../seek-and-find/SeekAndFind/Resources] [--check]

   --check copies nothing and fails if a remote track in music.json is not published yet, or a
   published file is not what its name says.

   Until the app's music change is merged to seek-and-find master, the default --app has no
   music.json, so --check with the default fails; pass --app to the branch's Resources. For that
   reason `npm run check` does not run it yet.
*/
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUSIC_DIR = 'assets/music';

function parseArgs(argv) {
  const a = { app: path.resolve(REPO, '../seek-and-find/SeekAndFind/Resources'), check: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--app') { a.app = path.resolve(v); i++; }
    else if (k === '--check') a.check = true;
    else throw new Error(`unknown argument ${k}`);
  }
  return a;
}

const exists = (p) => fs.access(p).then(() => true, () => false);

export const sha256Hex = (data) => createHash('sha256').update(data).digest('hex');

/* A published name is the full SHA-256 of the file's bytes, then ".m4a". */
export const isMusicName = (name) => /^[0-9a-f]{64}\.m4a$/.test(name);

/* The hash a name claims, or null when the name is not a published name. */
export const hashOfName = (name) => (isMusicName(name) ? name.slice(0, 64) : null);

/* Every remote track in music.json, as { file, sha256 }. */
export function remoteTracks(music) {
  const out = [];
  for (const tracks of Object.values(music.families)) {
    for (const t of tracks) if (t.remote) out.push({ file: t.file, sha256: t.sha256 });
  }
  return out;
}

/* Why a file may not be published, or null. `listed` is the sha256 music.json gives it. */
export function refusal(name, data, listed) {
  if (!isMusicName(name)) return `${name}: not a 64-hex-digit .m4a name`;
  const actual = sha256Hex(data);
  if (actual !== hashOfName(name)) return `${name}: bytes hash to ${actual}, not the name`;
  if (actual !== listed) return `${name}: bytes do not match the sha256 in music.json`;
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const music = JSON.parse(await fs.readFile(path.join(args.app, 'music.json'), 'utf8'));

  const problems = [];
  let copied = 0, present = 0;
  for (const t of remoteTracks(music)) {
    const bad = (why) => problems.push(why);
    if (!isMusicName(t.file)) { bad(`${t.file}: not a 64-hex-digit .m4a name`); continue; }
    if (t.sha256 !== hashOfName(t.file)) { bad(`${t.file}: music.json sha256 does not match the name`); continue; }
    const dest = path.join(REPO, MUSIC_DIR, t.file);
    if (await exists(dest)) {
      const why = refusal(t.file, await fs.readFile(dest), t.sha256);
      if (why) bad(`published ${why}`); else present++;
      continue;
    }
    if (args.check) { bad(`${t.file}: not published (run node tools/publish-app-music.mjs)`); continue; }
    const src = path.join(args.app, 'MusicRemote', t.file);
    if (!(await exists(src))) { bad(`${t.file}: missing from ${path.relative(REPO, src)}`); continue; }
    const data = await fs.readFile(src);
    const why = refusal(t.file, data, t.sha256);
    if (why) { bad(why); continue; }
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, data);
    copied++;
  }
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`${copied} copied, ${present} already published, under ${MUSIC_DIR}/`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(`error: ${e.message}`); process.exit(1); });
}

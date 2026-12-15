# Hidden on Earth: website

The public site for **Hidden on Earth: Seek & Find**, a seek-and-find game for children played on famous paintings.

**Website:** https://ezapmar.github.io/hidden-on-earth-credits/

- [Home](https://ezapmar.github.io/hidden-on-earth-credits/): what the game is, a playable painting, the method, the paintings.
- [Support](https://ezapmar.github.io/hidden-on-earth-credits/support.html): help and contact. This is the App Store Support URL.
- [Privacy Policy](https://ezapmar.github.io/hidden-on-earth-credits/privacy.html): the app collects no data: no accounts, ads, analytics or tracking. It also covers this website and the painting images the app downloads.
- [Art credits and sources](https://ezapmar.github.io/hidden-on-earth-credits/credits.html): every painting is a public-domain artwork (CC0 museum open-access or Wikimedia Commons).

Plain static HTML, served by Cloudflare from `main`. No build step at serve time, no external requests: fonts (Outfit, Hanken Grotesk, both OFL) are in `assets/fonts/`.

Design follows the brainless family, on a cream kilim ground rather than a dark one, the same in a dark room: paper and parchment under soot ink, with vermilion, flat fills, stepped corners, a woven band between sections and kilim motifs drawn as 15 by 15 knot grids (`site.js`).

The painting list on the home page and the hiding places in the playable painting are copied from the game's `levels.json` (in the `seek-and-find` repo). When a painting or a count changes in the game, change it here too.

The four pictures in *Your collection* are original works by Dünya Üçer, used with the family's permission. They are not published on this site, and the image pipeline below refuses them by default.

## Images

Every painting on the site, and every painting the web game will play, comes out of one script: `tools/build-images.mjs`. It reads the game's `levels.json` and the source paintings beside it, and writes to `assets/img/` plus a manifest at `assets/paintings.json`. Nothing is drawn by hand.

| Output | Size | Used for |
|---|---|---|
| `card` | 320px long edge | picker cards, sticker-book slots, the gallery on the home page |
| `fit` | 1280px long edge | first paint, phones at scale 1 |
| `play` | 2048px long edge | the default playing image; bundled in the app shells |
| `zoom` | 3200px long edge | swapped in past about 1.6x zoom, fetched on demand |
| `thumb-<group>` | 128px square | the HUD card picture, cropped as the game's `ItemGroup.thumbRect` does |
| `sticker` | 384px square | the detail earned for finishing, as `Level.stickerRect` |

`card`, `fit`, thumbs and stickers come as AVIF (primary) and WebP (fallback). `play` and `zoom` are AVIF only: every current browser decodes it, one that cannot still plays at `fit`, and the WebP copies were more than half the catalog's bytes. Nothing is upscaled: a source shorter than a tier gets that tier at its own size, and a tier that would repeat the previous one reuses its file. File names carry a hash of their own bytes, so they can be cached forever and a changed source never collides with a stale copy.

```bash
npm install                      # once; sharp does the encoding
npm run images                   # reads ../seek-and-find/SeekAndFind/Resources/levels.json
npm run images:verify            # every tier present, right size, on the right aspect
```

Both scripts take `--levels <path>` when the game checkout is somewhere else. The build skips a level whose source and encoder settings have not changed, so a re-run after adding one painting takes seconds. A full run is a few minutes.

`levels.json` is the only place a painting's pixel size lives (`aspect`). The build refuses a level whose image does not match it, because a wrong aspect quietly displaces every target in that painting.

**The home page names the hashed files directly** (no build step at serve time). After a re-encode that changes hashes, run `python3 tools/wire-site.py` to repoint `index.html`; `images:verify` fails until that is done.

**The one picture that is not a painting.** `assets/shots/` holds the Play Together screenshot on
the home page, taken from the iPad app in the simulator (three players on Hicks's *Peaceable
Kingdom*, the lion just found) and encoded by hand to AVIF and WebP at 1600px. It is outside
`assets/img/`, so the image pipeline and `images:verify` leave it alone; the catalogue test
checks the home page only references files that exist. Replace it by taking a new shot and
re-running the two encodes, then update the file names in `index.html`.

**Private pictures.** A level in a collection marked `"personal": true` (the family's own drawings) is skipped. This repository is public; those pictures stay in the app bundle. To generate them for the bundle, point the output elsewhere:

```bash
node tools/build-images.mjs --include-private --out ../seek-and-find-web/public/img --manifest ../seek-and-find-web/public/paintings.json
```

## The app's zoom tier

The iPad app bundles `card`, `play`, thumbs and stickers, and downloads each public painting's
`zoom` file from `assets/zoom/` the first time a child zooms far in (or all at once, from the
app's settings). The app's image build writes those files outside its bundle and marks them
`"remote"` in its manifest (`build-images.mjs --remote-tier zoom --remote-out ...`, command in
the game's README). Then, from here:

```bash
npm run app:zoom                 # copies the app's remote files into assets/zoom/
```

They are the app's own bytes, not copies of `assets/img/`: the encoder is not byte-for-byte
reproducible across machines, so the same painting built twice gets two hashed names, and the
app asks for exactly the name in its manifest. Nothing in `assets/zoom/` is ever deleted, since
an installed older build keeps asking for the files it shipped with. The script refuses the
family's pictures, and a file whose bytes do not match its name. `npm run check` fails while a
file the app wants is not published; `_headers` serves the folder immutable.

## The app's painter portraits

The game's profile screen ("This is me") offers eight painters to be, each one a painter whose
work is in the game. Their portraits come out of the same kind of script, one tier smaller:

```bash
npm run painters                 # cuts and encodes them into the app's Resources/Img/Painters/
npm run painters -- --check      # every portrait painters.json names is there, and credited
```

It reads `SeekAndFind/Resources/painters.json` in the game, cuts each portrait's square `crop`
out of its scan in `Resources/Painters/`, writes a 256px AVIF whose name carries a hash of its
own bytes, and writes that name back into `painters.json`. The portraits are bundled with the
app and are not published on this site; their sources are recorded in the game's `CREDITS.md`
and listed on `credits.html`, where `--check` fails on a portrait with no row.

## The icon

`assets/logo.svg` is the mark: a magnifying glass, and under its lens an eye counted in knots, as
the kilim motifs on the pages are. The five icon files the pages, the game and the web manifest
name (`icon-512.png`, `icon-512.webp`, `icon-192.png`, `apple-touch-icon.png`, `favicon-64.png`)
are renders of that drawing:

```bash
npm run icons                    # writes the five files from assets/logo.svg
```

The icon test fails when a file is no longer the drawing, and `npm run check` runs the same
comparison. The iPad app keeps its own copies in its asset catalog (`AppIcon`, `Logo` and
`LaunchLogo`, in the `seek-and-find` repo); when the drawing changes, change them there too.

## Installing it

`manifest.webmanifest` makes the browser game installable: Add to Home Screen on a phone or
tablet opens `/play/` full screen, landscape, with the app's own icon. `sw.js` precaches the
game shell beside the paintings, so an installed copy starts without a network. `robots.txt`
and `sitemap.xml` list the four public pages and the game.

## Offline

`sw.js` is a service worker that touches only `assets/img/` and the manifest. On install it stores every painting's `card` and `fit` tiers (about 2 MB), so the picker and a first play work with no network; the `play` and `zoom` tiers are kept as they are used, newest sixteen files. Everything else on the site is left to the browser. Bump `VERSION` in `sw.js` to drop the caches on the next visit.

The app shells (Capacitor, Part Two of the plan) do not rely on this worker: `card` and `play` are bundled files there, and `zoom` goes through the Filesystem plugin.

## The web game, first slice

`play/` is the TypeScript rewrite, at <https://hiddenonearth.ucer.us/play/>: a picker with a
row per collection, the sticker book, and the game itself. Progress and stars are kept in
localStorage under the same two keys the Swift app uses in UserDefaults.
Pinch, drag and the +/- buttons zoom to 4x, and sharper image tiers swap in as the zoom
asks for them. The URL carries the screen, so the browser's Back button works and Android's
hardware back will too: `/play/` is the picker, `?view=book` the sticker book, `?level=<id>` a
painting. `?tier=fit|play|zoom` pins the image tier, which is how to judge sharpness on a device.

Everything that decides an outcome comes from `play/core/`, compiled from the `seek-and-find-web`
repository and verified against 1,425 cases dumped from the Swift game. `play/app.js` is only
glue: load, draw, turn a click into a normalized point, render what the core says happened.

It is served from this origin on purpose. The catalog sends no `Access-Control-Allow-Origin`, so
a game on another host could not `fetch` the manifest; same origin means no CORS surface at all.

Two generated files, neither edited by hand:

```bash
npm run play:data   # play/levels.json, from the game's levels.json
                    # (levels in a "personal" collection are never published)
npm run play:core   # play/core/*.js, compiled and vendored from ../seek-and-find-web
npm run check       # verifies both are current, plus the image manifest. What CI runs.
```

`npm run check` fails rather than regenerating: a published site should never quietly pick up
whatever happens to be on the machine that deployed it. It caught the two ways this had already
drifted — `play/core/tiers.js` had been edited here rather than in its TypeScript source, and the
commands above were documented before the scripts they call existed.

## Tests

The rules of the game (hit testing, zoom maths, progress, tiers) are tested where they are
written, in `seek-and-find-web`, against 1,425 cases dumped from the Swift game. The tests here
cover what this repository adds on top: the screens, the published data and the browser.

```bash
npm install
npx playwright install chromium  # once
npm test                         # unit and data tests (Vitest), under a second
npm run test:e2e                 # the real /play/ in Chromium (Playwright), a few seconds
npm run test:all                 # both; what .github/workflows/test.yml runs
```

| Folder | Runner | What it covers |
|---|---|---|
| `tests/unit/` | Vitest + jsdom | `data.js` (image URLs, collection rows, loading), `home.js` (picker and sticker book in every progress state), `symbols.js` |
| `tests/data/` | Vitest | `play/levels.json`, `assets/paintings.json`, the files on disk, `sw.js`'s precache list and the counts the pages quote all agree; `make-play-data.mjs` refuses the family's pictures and reproduces the committed file byte for byte |
| `tests/e2e/` | Playwright | Taps, misses, hints, winning, saving and resuming, speech, routing and Back, zoom buttons, wheel, drag, pinch, image tiers, the phone rotate prompt, offline play through the service worker |

`game.js` and `app.js` are tested only in the browser: they run at import against the page's
DOM and need real layout and pointer events, which jsdom does not have. The browser tests tap
the target coordinates from `play/levels.json` through whatever zoom and pan apply, so a
target that moves, or a painting whose aspect is wrong, fails a test.

`tests/e2e/server.mjs` serves the repository root for Playwright. It is not `npm run serve`:
Python's server queues five connections and parallel browsers loading ES modules overflow it.

## Hosting

**Cloudflare serves `main` at https://hiddenonearth.ucer.us/.** Not Cloudflare Pages: the
dashboard's "import a repository" flow creates a **Worker with static assets**, which serves the
same files free with no bandwidth bill and honours the cache headers in `_headers` (GitHub Pages
ignores that file and sends ten-minute caching for everything).

How it is wired:

- **Build.** Workers Builds watches `main`. Build command empty; deploy command
  `npx wrangler deploy`, which takes the Worker name, compatibility date and asset directory
  from `wrangler.jsonc`. Passing those as flags instead works the same.
- **Assets.** The repository root is the asset directory, so the committed files are the served
  files. `.assetsignore` keeps `node_modules` out of the upload: Workers Builds installs
  dependencies before deploying, and wrangler's own `workerd` binary is ~129 MiB, well over the
  25 MiB per-asset limit. Deleting `wrangler.jsonc` does not fail the build, it publishes to a
  Worker named after `package.json` instead, so leave it in place.
- **Domain.** `hiddenonearth.ucer.us` is a Worker custom domain. Cloudflare writes and owns the
  DNS record: a proxied `AAAA` at `100::`, not a CNAME.
- **Rules run first.** A Redirect Rule or Page Rule matching `ucer.us` subdomains is evaluated
  before the Worker and will swallow the whole site. If every path returns the same redirect,
  look there before suspecting the deploy.

Check the deploy from a checkout:

```bash
npm run images:verify -- --base https://hiddenonearth.ucer.us/
```

`--base` is the site root. This fetches every image with HEAD and fails unless each answers 200
with `Cache-Control: immutable`, and the manifest answers with `must-revalidate` and matches the
committed one.

Still open: update the Support URL and Privacy Policy URL in App Store Connect to the new domain
(a metadata edit, no review). Do it once; the domain does not move again. The links at the top of
this file still point at GitHub Pages until that happens.

Do not use R2 or Image Transformations for the catalog: the whole thing is a few megabytes of static files that never change.

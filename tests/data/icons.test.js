/* The icon files the pages, the game and the web manifest name are renders of one drawing,
   assets/logo.svg. This holds each file to it, so a changed drawing without `npm run icons`, or
   an icon swapped by hand, fails here. */
import { describe, expect, it } from "vitest";
import { ICONS, mismatches } from "../../tools/build-icons.mjs";
import { readRepoJSON, readRepoText } from "../fixtures/repo.js";

describe("the icon files", () => {
  it("are the drawing, each at its own size", async () => {
    expect(await mismatches()).toEqual([]);
  });

  it("cover every icon a page, the game or the manifest names", () => {
    const named = new Set(readRepoJSON("manifest.webmanifest").icons.map((icon) => icon.src.replace(/^\//, "")));
    for (const page of ["index.html", "support.html", "privacy.html", "credits.html", "play/index.html", "play/home.js"]) {
      for (const m of readRepoText(page).matchAll(/assets\/(?:icon|favicon|apple-touch-icon)[\w-]*\.(?:png|webp)/g)) named.add(m[0]);
    }
    expect(named.size).toBeGreaterThan(0);
    const built = ICONS.map((icon) => icon.file);
    for (const file of named) expect(built, file).toContain(file);
  });
});

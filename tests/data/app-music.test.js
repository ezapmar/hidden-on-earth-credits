/* assets/music holds the iPad app's remote music tracks, which the app downloads by the sha256 of
   the bytes. The app's list lives in the game repository, so this checks what can be checked from
   here: every file is named by its own hash, and the publisher refuses anything else. */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hashOfName, isMusicName, MUSIC_DIR, refusal, remoteTracks, sha256Hex } from "../../tools/publish-app-music.mjs";
import { readRepoText, repoPath } from "../fixtures/repo.js";

const files = readdirSync(repoPath(MUSIC_DIR));

describe("assets/music", () => {
  it("holds the app's remote tracks", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(isMusicName(f), f).toBe(true);
  });

  it("names every file by the SHA-256 of its bytes", () => {
    for (const f of files) expect(sha256Hex(readFileSync(repoPath(MUSIC_DIR, f))), f).toBe(hashOfName(f));
  });

  it("is served immutable", () => {
    expect(readRepoText("_headers")).toMatch(/\/assets\/music\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
  });
});

describe("publish-app-music", () => {
  const data = Buffer.from("some audio");
  const good = `${sha256Hex(data)}.m4a`;

  it("accepts only 64 lowercase hex digits and .m4a", () => {
    expect(isMusicName(good)).toBe(true);
    for (const bad of ["calm_gymnopedie-1.m4a", `${good.slice(0, 63)}.m4a`, good.toUpperCase(), `${good}.m4a`,
      good.replace(".m4a", ".mp3"), `../${good}`, `x/${good}`, `${"g".repeat(64)}.m4a`]) {
      expect(isMusicName(bad), bad).toBe(false);
    }
  });

  it("publishes a file whose bytes match its name and the list", () => {
    expect(refusal(good, data, sha256Hex(data))).toBeNull();
  });

  it("refuses a name that is not a hash", () => {
    expect(refusal("calm_gymnopedie-1.m4a", data, sha256Hex(data))).toMatch(/not a 64-hex/);
  });

  it("refuses bytes that do not hash to the name", () => {
    expect(refusal(good, Buffer.from("other"), sha256Hex(data))).toMatch(/hash to/);
  });

  it("refuses a file the list gives another hash", () => {
    expect(refusal(good, data, "0".repeat(64))).toMatch(/music\.json/);
  });

  it("takes only the remote tracks from the list", () => {
    const music = { families: { calm: [{ file: "a.m4a", remote: false }, { file: good, remote: true, sha256: sha256Hex(data) }] } };
    expect(remoteTracks(music)).toEqual([{ file: good, sha256: sha256Hex(data) }]);
  });
});

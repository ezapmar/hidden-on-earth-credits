/* The site is also served by GitHub Pages, and Cloudflare redirects /credits.html to /credits.
   Every page names its one real address, and the sitemap lists only those. */
import { describe, expect, it } from "vitest";
import { readRepoText } from "../fixtures/repo.js";

const SITE = "https://hiddenonearth.ucer.us";
const pages = {
  "index.html": "/",
  "play/index.html": "/play/",
  "credits.html": "/credits",
  "support.html": "/support",
  "privacy.html": "/privacy",
};

describe("search engines and assistants", () => {
  it.each(Object.entries(pages))("%s names its canonical address", (file, path) => {
    const found = [...readRepoText(file).matchAll(/<link rel="canonical" href="([^"]+)">/g)].map((m) => m[1]);
    expect(found).toEqual([SITE + path]);
  });

  it("lists exactly the canonical addresses in the sitemap", () => {
    const locs = [...readRepoText("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(Object.values(pages).map((p) => SITE + p).sort());
  });

  it("describes the game in valid JSON-LD, in the words of the page", () => {
    const html = readRepoText("index.html");
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    expect(data["@type"]).toContain("VideoGame");
    expect(data.url).toBe(`${SITE}/`);
    expect(html).toContain(`<meta name="description" content="${data.description}">`);
    expect(html).toContain(`href="${data.sameAs}"`);
  });

  it("points llms.txt only at canonical addresses", () => {
    const own = [...readRepoText("llms.txt").matchAll(/\((https:\/\/hiddenonearth[^)]+)\)/g)].map((m) => m[1]);
    expect(own.sort()).toEqual(Object.values(pages).map((p) => SITE + p).sort());
  });
});

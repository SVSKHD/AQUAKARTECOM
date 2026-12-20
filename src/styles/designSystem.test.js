import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Guards the storefront design system (docs/DESIGN_SYSTEM.md): one accent
// family (emerald), slate neutrals, no gradient text, no one-off radii.
// The Aqua home (pageComponents/aqua) keeps its own CSS theme; seasonal
// festival data (utils/festival.js) is content, not UI chrome.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = [
  /pageComponents[\\/]aqua[\\/]/,
  /utils[\\/]festival\.js$/,
  /\.test\./,
];

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(jsx?|tsx?)$/.test(entry.name) ? [full] : [];
  });

const files = ["components", "pageComponents", "pages", "app"]
  .flatMap((dir) => walk(path.join(SRC, dir)))
  .filter((file) => !SKIP.some((rule) => rule.test(file)));

const offenders = (pattern) =>
  files.flatMap((file) => {
    const text = fs.readFileSync(file, "utf8");
    const hits = text.match(pattern);
    return hits
      ? [`${path.relative(SRC, file)}: ${[...new Set(hits)].join(", ")}`]
      : [];
  });

describe("design system", () => {
  it("uses no off-palette accent families", () => {
    expect(offenders(/\b(?:indigo|purple|violet|fuchsia)-\d{2,3}\b/g)).toEqual(
      [],
    );
  });

  it("uses no gradient text", () => {
    expect(offenders(/\bbg-clip-text\b/g)).toEqual([]);
  });

  it("uses token radii instead of one-off rem/px values", () => {
    expect(offenders(/\brounded-\[(?:\d*\.?\d+)(?:rem|px)\]/g)).toEqual([]);
  });

  it("uses no blurred glow blobs", () => {
    expect(
      offenders(
        /className="[^"]*\babsolute\b[^"]*\brounded-full\b[^"]*\bblur-(?:2xl|3xl|\[\d+px\])[^"]*"\s*\/>/g,
      ),
    ).toEqual([]);
  });

  it("loads no remote decorative textures", () => {
    expect(offenders(/transparenttextures\.com/g)).toEqual([]);
  });
});

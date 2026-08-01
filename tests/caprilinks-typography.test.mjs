import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const readSource = (...segments) => readFile(path.join(root, ...segments), "utf8");

test("Inter is loaded once and exposed as the global CapriLinks font variable", async () => {
  const [layout, globals] = await Promise.all([
    readSource("app", "layout.tsx"),
    readSource("app", "globals.css")
  ]);

  assert.match(layout, /import \{ Inter \} from "next\/font\/google"/);
  assert.match(layout, /variable: "--font-caprilinks"/);
  assert.match(layout, /<html lang="en" className=\{inter\.variable\}>/);
  assert.match(globals, /font-family:\s*var\(--font-caprilinks\), Inter, ui-sans-serif/);
  assert.match(globals, /font-synthesis:\s*none/);
  assert.match(globals, /font-kerning:\s*normal/);
  assert.match(globals, /font-optical-sizing:\s*auto/);
  assert.match(globals, /text-rendering:\s*optimizeLegibility/);
  assert.match(globals, /button, input, select, textarea \{ font-family: inherit; font-kerning: inherit; \}/);
});

test("legacy sans and serif utilities resolve to the same CapriLinks family", async () => {
  const tailwind = await readSource("tailwind.config.ts");

  assert.match(tailwind, /const capriLinksFontFamily = \[/);
  assert.match(tailwind, /sans: capriLinksFontFamily/);
  assert.match(tailwind, /serif: capriLinksFontFamily/);
  assert.match(tailwind, /normal: "var\(--cl-font-weight-body\)"/);
  assert.match(tailwind, /medium: "var\(--cl-font-weight-emphasis\)"/);
  assert.match(tailwind, /semibold: "var\(--cl-font-weight-interface\)"/);
  assert.match(tailwind, /bold: "var\(--cl-font-weight-strong\)"/);
});

test("homepage and generated wordmark use the restrained weight scale", async () => {
  const [homepage, logo] = await Promise.all([
    readSource("app", "home.module.css"),
    readSource("components", "caprilinks-logo.tsx")
  ]);

  assert.doesNotMatch(homepage, /font-weight:\s*(?:560|650|680|720|750|760)\b/);
  assert.doesNotMatch(logo, /font-light/);
  assert.match(logo, /font-sans font-bold uppercase/);
});

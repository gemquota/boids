import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("parameter bound buttons cannot consume the slider row width", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /\.slider-line>\.bound-edit\{[^}]*width:auto/);
  assert.match(html, /\.slider-line input\[type=range\]\{[^}]*flex:1 1 0[^}]*min-width:0[^}]*width:auto/);
});

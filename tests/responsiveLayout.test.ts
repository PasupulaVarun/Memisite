import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../pages.css', import.meta.url), 'utf8');

test('defines a narrow portrait layout and touch-sized controls', () => {
  assert.match(css, /max-width:\s*520px/);
  assert.match(css, /\.btn\s*\{\s*min-height:\s*48px/);
  assert.match(css, /\.chip[^\{]*\{\s*min-height:\s*44px/);
});

test('defines a dedicated narrow landscape layout', () => {
  assert.match(css, /max-width:\s*900px\)\s*and\s*\(orientation:\s*landscape\)/);
  assert.match(css, /aspect-ratio:\s*16\/9/);
});

test('defines a laptop panel layout and safe-area spacing', () => {
  assert.match(css, /min-width:\s*900px/);
  assert.match(css, /env\(safe-area-inset-bottom/);
});

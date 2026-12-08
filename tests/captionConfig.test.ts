import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captionColors,
  captionFonts,
  captionPlacements,
  defaultCaptionSettings,
  normalizeCaptionText,
} from '../captionConfig';

test('caption editor defaults are usable and supported', () => {
  assert.equal(defaultCaptionSettings.text, 'WHEN THE CODE FINALLY WORKS');
  assert.ok(captionColors.some((item) => item.value === defaultCaptionSettings.color));
  assert.ok(captionFonts.includes(defaultCaptionSettings.font));
  assert.ok(captionPlacements.some((item) => item.value === defaultCaptionSettings.placement));
});

test('caption text normalization removes line breaks and limits length', () => {
  assert.equal(normalizeCaptionText('  Hello\n  Memisite\t team  '), 'Hello Memisite team');
  assert.equal(normalizeCaptionText('x'.repeat(100)).length, 80);
  assert.equal(normalizeCaptionText('   '), '');
});

test('caption controls expose the intended color, font and placement choices', () => {
  assert.ok(captionColors.length >= 4);
  assert.deepEqual(captionFonts, ['Impact', 'Arial', 'Georgia']);
  assert.deepEqual(captionPlacements.map((item) => item.value), ['above-face', 'below-face', 'top', 'bottom']);
});

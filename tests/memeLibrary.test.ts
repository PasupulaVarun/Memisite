import test from 'node:test';
import assert from 'node:assert/strict';
import { effectRegistry } from '../effectRegistry';
import { filterMemeTemplates, memeCategories, memeTemplates } from '../memeLibrary';

test('every meme template maps to an existing implemented effect', () => {
  const templateIds = memeTemplates.map((template) => template.id);
  assert.equal(new Set(templateIds).size, templateIds.length);
  for (const template of memeTemplates) {
    const effect = effectRegistry.find((item) => item.id === template.effectId);
    assert.ok(effect, `Missing effect renderer for template ${template.id}`);
    assert.equal(effect?.status, 'ready');
    assert.ok(template.name.length > 0);
    assert.ok(template.description.length > 0);
    assert.ok(template.tags.length > 0);
  }
});

test('meme library search matches names, descriptions and tags', () => {
  assert.deepEqual(filterMemeTemplates('developer', 'All', new Set()).map((item) => item.id), ['code-finally-works']);
  assert.deepEqual(filterMemeTemplates('star', 'All', new Set()).map((item) => item.id), ['main-character']);
  assert.deepEqual(filterMemeTemplates('not-a-template', 'All', new Set()), []);
});

test('meme library category and favorites filters work together with search', () => {
  const favorites = new Set(['comic-glasses', 'code-finally-works']);
  assert.deepEqual(filterMemeTemplates('', 'Favorites', favorites).map((item) => item.id), ['comic-glasses', 'code-finally-works']);
  assert.deepEqual(filterMemeTemplates('coding', 'Captions', favorites).map((item) => item.id), ['code-finally-works']);
  assert.deepEqual(filterMemeTemplates('', 'Reactions', favorites).map((item) => item.id), ['main-character']);
  assert.ok(memeCategories.includes('Favorites'));
});

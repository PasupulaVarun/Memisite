import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const navigation = readFileSync(new URL('../src/components/StudioNavigation.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../layout.css', import.meta.url), 'utf8');

test('navigation exposes all six requested workspace tabs', () => {
  for (const label of ['Studio', 'Memes', 'Effects', 'Backgrounds', 'Captions', 'My Creations']) {
    assert.ok(navigation.includes("label: '" + label + "'"), 'Missing navigation item: ' + label);
  }
  assert.match(navigation, /aria-current=\{activeTab === item\.id \? 'page' : undefined\}/);
  assert.match(navigation, /onClick=\{\(\) => onChange\(item\.id\)\}/);
});

test('the live camera stage remains mounted independently of workspace selection', () => {
  assert.match(app, /const \[activeTab, setActiveTab\] = useState<StudioTab>\('studio'\)/);
  assert.ok(app.includes('className={'));
  assert.match(app, /<video ref=\{videoRef\} className="stage__video"/);
  assert.match(app, /<StudioNavigation activeTab=\{activeTab\} onChange=\{setActiveTab\} \/>/);
  assert.match(app, /useCamera\(\)/);
  assert.match(app, /useVisionTracking\(/);
});

test('navigation has touch-friendly mobile and compact desktop layouts', () => {
  assert.match(layout, /@media \(max-width: 759px\)/);
  assert.match(layout, /overflow-x: auto/);
  assert.match(layout, /min-height: 44px/);
  assert.match(layout, /@media \(min-width: 760px\)/);
});

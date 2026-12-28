import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudioNavigation } from '../src/components/StudioNavigation';

const navigation = readFileSync(new URL('../src/components/StudioNavigation.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
const layout = readFileSync(new URL('../layout.css', import.meta.url), 'utf8');

test('navigation exposes all workspace tabs', () => {
  const html = renderToStaticMarkup(
    createElement(StudioNavigation, { activeTab: 'effects', onChange: () => {} }),
  );
  const [main, more] = html.split('id="more-tools"');
  assert.match(more, /hidden/);
  assert.equal(main.match(/<button/g)?.length, 6);
  for (const label of ['Studio', 'Memes', 'Effects', 'Backgrounds', 'Captions']) {
    assert.ok(main.includes('aria-label="' + label + '"'));
  }
  for (const label of ['Gesture Lab', 'My Creations', 'Device Check']) {
    assert.ok(more.includes('aria-label="' + label + '"'));
  }
  assert.match(main, /aria-label="Effects"[^>]*aria-current="page"/);
  assert.match(navigation, /onChange\(item\.id\)/);
});

test('the live camera stage remains mounted independently of workspace selection', () => {
  assert.match(app, /const \[activeTab, setActiveTab\] = useState<StudioTab>\('studio'\)/);
  const stageIndex = app.indexOf('className={`stage');
  const panelIndex = app.indexOf('<aside className="studio__panel"');
  assert.ok(
    stageIndex >= 0 && panelIndex > stageIndex,
    'The live preview must stay outside tab-specific panels.',
  );
  assert.match(app, /<video ref=\{videoRef\} className="stage__video"/);
  assert.match(app, /<StudioNavigation activeTab=\{activeTab\} onChange=\{setActiveTab\} \/>/);
  assert.match(app, /useCamera\(\)/);
  assert.match(app, /useVisionTracking\(/);
});

test('navigation has touch-friendly mobile and compact desktop layouts', () => {
  assert.match(layout, /@media \(max-width: 899px\)/);
  assert.match(layout, /overflow-x: auto/);
  assert.match(layout, /min-height: 44px/);
  assert.match(layout, /@media \(min-width: 900px\)/);
});

test('Gesture Lab is connected to the live tracking engine and exposes local presets', () => {
  assert.match(app, /activeTab === 'gestures' && \( <GestureLab/);
  assert.match(app, /config: gestureConfig/);
  assert.match(app, /onApplyPreset=/);
  const lab = readFileSync(new URL('../src/components/GestureLab.tsx', import.meta.url), 'utf8');
  assert.match(lab, /<GestureControls/);
  assert.doesNotMatch(app, /<GestureControls/);
});

test('My Creations saves and restores the complete local studio configuration', () => {
  assert.match(app, /activeTab === 'creations' && \( <MyCreations/);
  assert.match(
    app,
    /selectedEffectId, captionSettings, gestureEnabled, gestureConfig, gestureMappings, virtualBackgroundEnabled, virtualBackgroundStyle/,
  );
  assert.match(app, /setSelectedEffectId\(snapshot\.selectedEffectId\)/);
  assert.match(app, /setCaptionSettings\(snapshot\.captionSettings\)/);
  assert.match(app, /setGestureMappings\(snapshot\.gestureMappings\)/);
  assert.match(app, /setVirtualBackgroundEnabled\(snapshot\.virtualBackgroundEnabled\)/);
});

test('Device Check exposes browser diagnostics and manual QA tracking', () => {
  assert.match(app, /activeTab === 'device-check' && <DeviceCheck \/>/);
  assert.match(navigation, /label: 'Device Check'/);
  assert.match(app, /<StudioNavigation activeTab=\{activeTab\} onChange=\{setActiveTab\} \/>/);
});

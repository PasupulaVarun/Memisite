import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeviceCapabilityReport,
  detectBrowser,
  qaChecks,
  readQaStatuses,
} from '../deviceCheck';

test('detects common browser families without exposing the full user agent', () => {
  assert.equal(detectBrowser('Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36'), 'Chrome');
  assert.equal(detectBrowser('Mozilla/5.0 Edg/130.0.0.0'), 'Microsoft Edge');
  assert.equal(detectBrowser('Mozilla/5.0 Firefox/130.0'), 'Firefox');
  assert.equal(detectBrowser('Mozilla/5.0 Version/18.0 Safari/605.1'), 'Safari');
});

test('creates a capability report and chooses a conservative profile for narrow devices', () => {
  const report = createDeviceCapabilityReport({
    secureContext: true,
    cameraApi: true,
    canvasExport: true,
    webAssembly: true,
    width: 390,
    height: 844,
    pixelRatio: 3,
    memoryGb: 4,
    cores: 8,
    userAgent: 'Chrome/130',
  }, new Date('2026-12-08T12:00:00.000Z'));
  assert.equal(report.browser, 'Chrome');
  assert.equal(report.performanceProfile, 'constrained');
  assert.deepEqual(report.viewport, { width: 390, height: 844, pixelRatio: 3 });
  assert.equal(report.secureContext, true);
});

test('manual QA status parser ignores unknown keys and malformed values', () => {
  assert.deepEqual(readQaStatuses(JSON.stringify({
    permission: 'pass',
    capture: 'fail',
    exit: 'unknown',
    arbitrary: 'pass',
  })), { permission: 'pass', capture: 'fail' });
  assert.deepEqual(readQaStatuses('bad json'), {});
  assert.deepEqual(readQaStatuses(null), {});
});

test('manual QA checklist covers the core camera-to-download path and mobile conditions', () => {
  const ids = qaChecks.map((check) => check.id);
  for (const id of ['permission', 'camera-cycle', 'tracking', 'gestures', 'effects', 'capture', 'download', 'responsive', 'low-light', 'exit']) {
    assert.ok(ids.includes(id), 'Missing QA coverage: ' + id);
  }
});

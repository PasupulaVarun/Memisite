import { useMemo, useState } from 'react';
import {
  createDeviceCapabilityReport,
  getDeviceCheckEnvironment,
  qaChecks,
  readQaStatuses,
  type QaStatus,
} from '../../deviceCheck';

const STORAGE_KEY = 'memisite:device-qa:v1';

function loadStatuses(): Record<string, QaStatus> {
  try {
    return readQaStatuses(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
}

function exportReport(report: ReturnType<typeof createDeviceCapabilityReport>, statuses: Record<string, QaStatus>) {
  const content = JSON.stringify({
    product: 'Memisite',
    report,
    manualChecks: qaChecks.map((check) => ({ ...check, status: statuses[check.id] ?? 'not-tested' })),
    note: 'Manual results are user-entered. This report does not prove that physical-device testing was performed by Memisite.',
  }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'memisite-device-check.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DeviceCheck() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [statuses, setStatuses] = useState<Record<string, QaStatus>>(loadStatuses);
  const report = useMemo(() => createDeviceCapabilityReport(getDeviceCheckEnvironment()), [refreshKey]);
  const completed = qaChecks.filter((check) => statuses[check.id] === 'pass' || statuses[check.id] === 'fail').length;

  const updateStatus = (id: string, status: QaStatus) => {
    setStatuses((current) => {
      const next = { ...current, [id]: status };
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* checklist remains usable for this session */ }
      return next;
    });
  };

  const capabilityRows = [
    ['Secure context (HTTPS)', report.secureContext],
    ['Browser camera API', report.cameraApi],
    ['Canvas photo export', report.canvasExport],
    ['WebAssembly support', report.webAssembly],
  ] as const;

  return (
    <section className="device-check" aria-labelledby="device-check-title">
      <div className="device-check__heading">
        <div><h2 id="device-check-title">Browser and device diagnostics</h2><p>These checks inspect browser capabilities only. They do not start your camera or upload diagnostic data.</p></div>
        <button className="btn btn--secondary" type="button" onClick={() => setRefreshKey((value) => value + 1)}>Refresh checks</button>
      </div>
      <div className="device-check__summary">
        <div><strong>{report.browser}</strong><span>Detected browser</span></div>
        <div><strong>{report.viewport.width} × {report.viewport.height}</strong><span>Viewport size</span></div>
        <div><strong>{report.viewport.pixelRatio.toFixed(2)}×</strong><span>Display scale</span></div>
        <div><strong>{report.performanceProfile === 'constrained' ? 'Reduced' : 'Standard'}</strong><span>Processing profile</span></div>
      </div>
      <div className="device-check__capabilities">
        <h3>Automatic capability checks</h3>
        {capabilityRows.map(([label, passed]) => <div className="device-check__capability" key={label}>
          <span>{label}</span><span className={passed ? 'device-check__status is-pass' : 'device-check__status is-fail'}>{passed ? 'Available' : 'Unavailable'}</span>
        </div>)}
        <p className="device-check__note">{report.performanceNote} Camera permission and actual camera operation still need a user-run test.</p>
      </div>
      <div className="device-check__manual">
        <div className="device-check__manual-heading"><div><h3>Manual device test checklist</h3><p>Run each test on the phone or laptop you want to support.</p></div><span>{completed}/{qaChecks.length} reviewed</span></div>
        {qaChecks.map((check) => {
          const status = statuses[check.id] ?? 'not-tested';
          return <article className="device-check__item" key={check.id}>
            <div className="device-check__item-copy"><strong>{check.title}</strong><p>{check.steps}</p></div>
            <label className="device-check__field"><span>Status</span>
              <select value={status} onChange={(event) => updateStatus(check.id, event.target.value as QaStatus)}>
                <option value="not-tested">Not tested</option><option value="pass">Pass</option><option value="fail">Fail</option>
              </select>
            </label>
          </article>;
        })}
      </div>
      <div className="device-check__actions">
        <button className="btn btn--primary" type="button" onClick={() => exportReport(report, statuses)}>Export QA report</button>
        <button className="btn btn--secondary" type="button" onClick={() => { setStatuses({}); try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore unavailable storage */ } }}>Reset checklist</button>
      </div>
      <p className="device-check__privacy">The checklist is saved only in this browser. The exported report contains capability details and statuses you select; it is never sent automatically.</p>
    </section>
  );
}

import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { cues, cueIds } from '../reactionEngine';
import type { Label } from '../poseLearning';
import { summarize, testReport, type emptyTrials } from './testMetrics';
import { downloadReport } from './downloadReport';

const percent = (value: number | null) => (value === null ? '—' : Math.round(100 * value) + '%');
const labels: Label[] = [...cueIds, 'none'];

export function TestResults({ trials, onReset }: { trials: typeof emptyTrials; onReset: () => void }) {
  const { personal: a, standard: b, score, byPose } = trials;
  const left = summarize(a),
    right = summarize(b);
  const [message, setMessage] = useState('');
  function download() {
    try {
      downloadReport(testReport(trials), 'memisite-test.json');
      setMessage('Requested a download of test counts and metrics. Nothing sent.');
    } catch {
      setMessage('Could not download. Your results are still here.');
    }
  }
  return (
    <details className="test-results">
      <summary>Test breakdown</summary>
      {!score.total ? (
        <small>
          Capture a fresh pose and choose its label to start. Include relaxed poses to test for unwanted
          triggers.
        </small>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Personal</th>
                <th>Default</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Precision</th>
                <td>{percent(left.precision)}</td>
                <td>{percent(right.precision)}</td>
              </tr>
              <tr>
                <th>Recall</th>
                <td>{percent(left.recall)}</td>
                <td>{percent(right.recall)}</td>
              </tr>
              <tr>
                <th>F1</th>
                <td>{percent(left.f1)}</td>
                <td>{percent(right.f1)}</td>
              </tr>
              <tr>
                <th>False triggers</th>
                <td>
                  {a.unintended} / {a.neutral}
                </td>
                <td>
                  {b.unintended} / {b.neutral}
                </td>
              </tr>
              <tr>
                <th>Misses</th>
                <td>{a.missed}</td>
                <td>{b.missed}</td>
              </tr>
              <tr>
                <th>Wrong pose</th>
                <td>{a.swaps}</td>
                <td>{b.swaps}</td>
              </tr>
              <tr>
                <th>Unknown</th>
                <td>{a.unknown}</td>
                <td>{b.unknown}</td>
              </tr>
            </tbody>
          </table>
          <table>
            <thead>
              <tr>
                <th>Correct by pose</th>
                <th>Personal</th>
                <th>Default</th>
              </tr>
            </thead>
            <tbody>
              {labels.map((label) => {
                const entry = byPose[label];
                return (
                  entry && (
                    <tr key={label}>
                      <th>{label === 'none' ? 'No reaction' : cues[label]}</th>
                      <td>
                        {entry.personal} / {entry.total}
                      </td>
                      <td>
                        {entry.standard} / {entry.total}
                      </td>
                    </tr>
                  )
                );
              })}
            </tbody>
          </table>
          <small>
            {!a.neutral && 'Try a resting pose and choose No reaction to check false triggers. '}
            Scores pool all gesture labels. A wrong gesture counts as a false positive and a missed label.
            Unknown means the model abstained. It counts as a miss on a gesture and earns no credit on a
            resting pose. A dash means the metric is undefined. Vary lighting and angles. This test excludes
            Studio timing.
          </small>
          <div className="test-actions">
            <button className="train-link" onClick={download}>
              <Download size={15} /> Download results
            </button>
            <button
              className="train-link"
              onClick={() => {
                setMessage('');
                onReset();
              }}
            >
              <RotateCcw size={14} /> Restart test
            </button>
          </div>
          {message && <small role="status">{message}</small>}
        </>
      )}
    </details>
  );
}

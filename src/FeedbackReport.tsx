import { useState } from 'react';
import { Download, MessageSquare } from 'lucide-react';
import { downloadReport } from './downloadReport';
import { Dialog } from './Media';
import type { Feedback } from './adaptiveProfile';
import type { TrackingStats } from '../types';

export const emptyFeedback = { correct: 0, wrong: 0, false: 0, slow: 0, teach: 0 };
export type Totals = Record<Feedback, number>;

export function FeedbackReport({
  counts,
  stats,
  context,
  reset,
}: {
  counts: Totals;
  stats: TrackingStats;
  context: string;
  reset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [category, setCategory] = useState('Recognition');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  function exportReport() {
    // Explicit allowlist. No camera frame, movement scores, profile ID, URL or device identifier.
    const report = {
      version: 2,
      category,
      note: note.trim(),
      context,
      feedback: counts,
      diagnostics: details
        ? {
            inferenceRate: Number(stats.fps.toFixed(1)),
            inferenceMs: Number(stats.inferenceMs.toFixed(1)),
            display: innerWidth < 760 ? 'narrow' : 'wide',
            secureContext: window.isSecureContext,
          }
        : undefined,
    };
    try {
      downloadReport(report, 'memisite-feedback.json');
      setMessage('Report download requested. Nothing sent.');
    } catch {
      setMessage('Could not download. Your notes are still here.');
    }
  }
  return (
    <div className="feedback-report">
      <button
        className="report-link"
        onClick={() => {
          setMessage('');
          setOpen(true);
        }}
      >
        <MessageSquare size={15} /> Feedback &amp; diagnostics
      </button>
      {open && (
        <Dialog close={() => setOpen(false)} label="Feedback and diagnostics">
          <div className="guide local-report">
            <h2>Studio feedback</h2>
            <p>
              Ratings from this visit only. These counts include undone edits and do not measure accuracy.
            </p>
            <dl>
              {(Object.keys(counts) as Feedback[]).map((kind, i) => (
                <div key={kind}>
                  <dt>{['Correct', 'Wrong pose', 'False trigger', 'Too slow', 'Poses taught'][i]}</dt>
                  <dd>{counts[kind]}</dd>
                </div>
              ))}
            </dl>
            <button
              className="text-link"
              onClick={() => {
                reset();
                setNote('');
                setDetails(false);
                setMessage('Counts and notes cleared.');
              }}
            >
              Clear counts and notes
            </button>
            <label>
              Topic
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {[
                  'Recognition',
                  'Camera access',
                  'Performance',
                  'Capture and download',
                  'Bug',
                  'Feature suggestion',
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Optional notes
              <textarea
                rows={3}
                maxLength={800}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What happened? Leave out personal details."
              />
            </label>
            <label className="report-check">
              <input type="checkbox" checked={details} onChange={(e) => setDetails(e.target.checked)} />
              Include inference speed, screen size category and secure connection status
            </label>
            {details && (
              <small>
                {stats.fps.toFixed(1)} inferences/s · {stats.inferenceMs.toFixed(1)} ms per inference
              </small>
            )}
            <p>
              Download the counts, topic, notes and camera status to review or share yourself. No photos or
              movement data are included.
            </p>
            <button className="pill primary" onClick={exportReport}>
              <Download size={17} /> Download report
            </button>
            {message && <small role="status">{message}</small>}
          </div>
        </Dialog>
      )}
    </div>
  );
}

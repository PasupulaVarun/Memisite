import { useEffect, useState } from 'react';
import { BrainCircuit, Check, Clock3, Pencil, Undo2, X } from 'lucide-react';
import { cues, cueIds, type Cue } from '../reactionEngine';
import { validLabel, profiles, currentProfile, type Label } from '../poseLearning';
import {
  applyFeedback,
  clearProfile,
  holdFor,
  revise,
  speeds,
  type Feedback,
  type Profile,
} from './adaptiveProfile';
import { Dialog } from './Media';
import type { Match, Sample } from './reactionSample';

interface Props {
  match: Match | null;
  question: Sample | null;
  dismiss: () => void;
  sample: () => number[] | null;
  model: Profile;
  update: (model: Profile, correction?: Label, kind?: Feedback) => boolean;
  active: boolean;
}

export function PoseCoach({ match, question, dismiss, sample, model, update, active }: Props) {
  const [editing, setEditing] = useState<{ values: number[]; previous: Cue | null } | null>(null);
  const [message, setMessage] = useState('');
  const [reset, setReset] = useState(false);
  const profile = profiles[currentProfile()];
  useEffect(() => {
    if (!active) setEditing(null);
  }, [active]);
  function begin(values: number[] | null, previous: Cue | null = null) {
    if (!values) {
      setMessage('Hold a steady pose in good light for a moment, then try again.');
      return;
    }
    setMessage('');
    setEditing({ values, previous });
  }
  function save(next: Profile, text: string, label?: Label, kind?: Feedback) {
    setEditing(null);
    setReset(false);
    const persisted = update(next, label, kind);
    setMessage(
      persisted ? text : 'Storage unavailable. Changes may be lost on reload. Earlier data may return.',
    );
  }
  function feedback(kind: Feedback, label?: Label) {
    const values = editing?.values ?? match?.values;
    if (!values) return;
    const cue = editing ? editing.previous : (match?.cue ?? null);
    const next = applyFeedback(model, kind, cue, values, label);
    const text =
      kind === 'slow' && cue
        ? cues[cue] + ' hold is now ' + holdFor(next, cue) + ' ms. No example saved.'
        : kind === 'false' && cue
          ? 'Learned no reaction. ' + cues[cue] + ' now needs a ' + holdFor(next, cue) + ' ms hold.'
          : 'Learned on this device. Relax, then try again.';
    save(revise(model, next), text, kind === 'false' ? 'none' : label, kind);
  }
  const hasHistory =
    model.examples.length > 0 ||
    !!model.previous ||
    model.speed !== 'Balanced' ||
    Object.keys(model.adjustments).length > 0;
  return (
    <div className="coach">
      <div className="coach-line">
        <BrainCircuit size={16} /> Personal learning <small>{model.examples.length} saved</small>
      </div>
      <div className="coach-links">
        <a className="training-link" href="#train">
          Train · {profile} →
        </a>
        <a className="training-link" href="#train/setup">
          Quick setup
        </a>
      </div>
      {active && question && (
        <div className="uncertain">
          <small role="status">Two learned poses matched. What did you do?</small>
          <button onClick={() => begin(question.values)}>Label pose</button>
          <button onClick={dismiss}>Skip</button>
        </div>
      )}
      {active && match && !question && (
        <div className="quick-feedback">
          <strong>
            {cues[match.cue]} · {match.source === 'personal' ? 'Personal' : 'Default'}
          </strong>
          <small>Was this right? Confirming or correcting saves movement scores here.</small>
          <div>
            <button onClick={() => feedback('correct')}>
              <Check size={15} /> Correct
            </button>
            <button onClick={() => begin(match.values, match.cue)}>
              <Pencil size={14} /> Wrong pose
            </button>
            <button onClick={() => feedback('slow')}>
              <Clock3 size={15} /> Too slow
            </button>
            <button onClick={() => feedback('false')}>
              <X size={15} /> No gesture
            </button>
          </div>
        </div>
      )}
      {active && (
        <div className="coach-actions">
          <button onClick={() => begin(sample())}>Teach current pose</button>
        </div>
      )}
      <details className="speed">
        <summary>
          Reaction speed · {model.speed}
          {Object.keys(model.adjustments).length ? ' + tuning' : ''}
        </summary>
        <div role="group" aria-label="Reaction speed">
          {speeds.map((speed) => (
            <button
              key={speed}
              aria-pressed={speed === model.speed}
              onClick={() => {
                if (speed !== model.speed || Object.keys(model.adjustments).length)
                  save(
                    revise(model, { ...model, speed, adjustments: {} }),
                    'Speed updated. Gesture timing reset.',
                  );
              }}
            >
              {speed}
            </button>
          ))}
        </div>
        <small>
          Quick reacts to shorter holds. Steady filters brief movements. Choosing a speed resets individual
          timing.
        </small>
        {cueIds
          .filter((cue) => model.adjustments[cue])
          .map((cue) => (
            <small key={cue}>
              {cues[cue]} · {holdFor(model, cue)} ms hold
            </small>
          ))}
      </details>
      {message && <small role="status">{message}</small>}
      {hasHistory && (
        <div className="coach-actions links">
          {model.previous && (
            <button onClick={() => save(revise(model, model.previous!), 'Previous version restored.')}>
              <Undo2 size={14} /> Undo
            </button>
          )}
          <button onClick={() => setReset(true)}>Forget examples</button>
        </div>
      )}
      {editing && (
        <Dialog label="Teach a reaction" close={() => setEditing(null)}>
          <div className="guide teach">
            <h2>{editing.previous ? 'Correct match' : 'Teach this pose'}</h2>
            <p>
              {editing.previous
                ? 'The last match was “' + cues[editing.previous] + '”.'
                : 'The pose is frozen for learning.'}{' '}
              Choose the movement you made. Only movement scores are saved in this browser.
            </p>
            <div className="teach-grid">
              {([...cueIds, 'none'] as Label[])
                .filter((k) => validLabel(k, editing.values))
                .map((label) => (
                  <button
                    key={label}
                    onClick={() =>
                      feedback(
                        !editing.previous
                          ? 'teach'
                          : label === 'none'
                            ? 'false'
                            : label === editing.previous
                              ? 'correct'
                              : 'wrong',
                        label,
                      )
                    }
                  >
                    {label === 'none' ? 'No reaction' : cues[label]}
                  </button>
                ))}
            </div>
          </div>
        </Dialog>
      )}
      {reset && (
        <Dialog label="Forget examples" close={() => setReset(false)}>
          <div className="guide teach">
            <h2>Forget examples?</h2>
            <p>
              This clears {profile}’s corrections, timing and previous version. Saved memes and setups stay on
              this device.
            </p>
            <button
              className="pill primary"
              onClick={() => save(clearProfile(), 'Learning history cleared.')}
            >
              Clear learning history
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

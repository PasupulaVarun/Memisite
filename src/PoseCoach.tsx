import { useState } from 'react';
import { BrainCircuit, Undo2 } from 'lucide-react';
import { cues, cueIds, type Cue } from '../reactionEngine';
import { train, validLabel, LEARNING_KEY, type Example, type Label } from '../poseLearning';
import { Dialog } from './Media';

interface Props {
  last: Cue | null;
  sample: (last: boolean) => number[] | null;
  examples: Example[];
  update: (rows: Example[], correction?: Label) => void;
  active: boolean;
}

export function PoseCoach({ last, sample, examples, update, active }: Props) {
  const [editing, setEditing] = useState<{ values: number[]; previous: Cue | null } | null>(null);
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<Example[] | null>(null);
  const [reset, setReset] = useState(false);
  function begin(previous: Cue | null) {
    const values = sample(!!previous);
    if (!values) {
      setMessage('Hold a clear face or hand pose in the camera, then try again.');
      return;
    }
    setMessage('');
    setEditing({ values, previous });
  }
  function save(rows: Example[], label?: Label) {
    setUndo(label ? examples : null);
    setEditing(null);
    setReset(false);
    update(rows, label);
    try {
      if (rows.length) localStorage.setItem(LEARNING_KEY, JSON.stringify(rows));
      else localStorage.removeItem(LEARNING_KEY);
      setMessage(label ? 'Learned on this device. Try the pose again.' : 'Learning history updated.');
    } catch {
      setMessage('Storage unavailable. This change applies only in this session.');
    }
  }
  return (
    <div className="coach">
      <div className="coach-line">
        <BrainCircuit size={16} /> Personal learning <small>{examples.length} saved</small>
      </div>
      {active && (
        <div className="coach-actions">
          {last && <button onClick={() => begin(last)}>Correct match</button>}
          <button onClick={() => begin(null)}>Teach current pose</button>
        </div>
      )}
      {message && <small role="status">{message}</small>}
      <div className="coach-actions links">
        {undo && (
          <button onClick={() => save(undo)}>
            <Undo2 size={14} /> Undo
          </button>
        )}
        {!!examples.length && <button onClick={() => setReset(true)}>Forget examples</button>}
      </div>
      {editing && (
        <Dialog label="Teach a reaction" close={() => setEditing(null)}>
          <div className="guide teach">
            <h2>{editing.previous ? 'Correct match' : 'Teach this pose'}</h2>
            <p>
              {editing.previous
                ? 'The last match was “' + cues[editing.previous] + '”.'
                : 'The pose is frozen for learning.'}{' '}
              Select what you meant. Only movement scores are saved in this browser. No camera images are
              stored.
            </p>
            <div className="teach-grid">
              {([...cueIds, 'none'] as Label[])
                .filter((k) => validLabel(k, editing.values))
                .map((label) => (
                  <button
                    key={label}
                    onClick={() => save(train(examples, { label, values: editing.values }), label)}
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
            <p>This clears your personal corrections. Your saved memes and setups stay on this device.</p>
            <button className="pill primary" onClick={() => save([])}>
              Clear learning history
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

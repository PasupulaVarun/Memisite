import { useState } from 'react';
import { Pencil, Trash2, Zap } from 'lucide-react';
import { cueIds, cues, type Cue } from '../reactionEngine';
import { actionName, compatible, ruleActions, titleFor, type Rule, type Join } from './rules';
const blank: Rule = {
  id: '',
  first: 'smile',
  join: 'together',
  second: 'like',
  action: 'frame/confetti',
  enabled: true,
};
export default function RulesPanel({
  rules,
  save,
  tryRule,
  last,
  active,
  temporary,
}: {
  rules: Rule[];
  save: (next: Rule[]) => void;
  tryRule: (r: Rule) => void;
  last: string;
  active: boolean;
  temporary: boolean;
}) {
  const [draft, set] = useState(blank);
  function update(patch: Partial<Rule>) {
    const r = { ...draft, ...patch };
    if (!compatible(r.first, r.second, r.join)) r.second = 'like';
    set(r);
  }
  const apply = () => {
    const next = { ...draft, id: draft.id || crypto.randomUUID() };
    save(draft.id ? rules.map((r) => (r.id === draft.id ? next : r)) : [...rules, next]);
    set(blank);
  };
  function pose(field: 'first' | 'second') {
    return (
      <select
        aria-label={field === 'first' ? 'First gesture' : 'Second gesture'}
        value={draft[field]}
        onChange={(e) => update({ [field]: e.target.value as Cue })}
      >
        {cueIds
          .filter((id) => field === 'first' || compatible(draft.first, id, draft.join))
          .map((id) => (
            <option key={id} value={id}>
              {cues[id]}
            </option>
          ))}
      </select>
    );
  }
  return (
    <section className="custom-rules">
      <h2>
        <Zap size={19} /> Effect rules
      </h2>
      <p>
        {active ? 'Hold each gesture briefly.' : 'Start the camera with Auto reactions on to use rules.'}{' '}
        {draft.join === 'then'
          ? 'Do the second pose within two seconds. Relax between repeated poses.'
          : draft.join === 'together'
            ? 'Combine a face pose and a hand, or use two hands.'
            : ''}
      </p>
      <div className="rule-grid">
        {pose('first')}
        <select
          aria-label="Combination"
          value={draft.join}
          onChange={(e) => update({ join: e.target.value as Join })}
        >
          <option value="single">By itself</option>
          <option value="together">Together with</option>
          <option value="then">Followed by</option>
        </select>
        {draft.join !== 'single' && pose('second')}
        <select
          aria-label="Rule effect"
          value={draft.action}
          onChange={(e) => update({ action: e.target.value })}
        >
          {ruleActions.map((g) => (
            <optgroup label={g.name} key={g.name}>
              {g.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="rule-controls">
        <button className="pill primary" disabled={!draft.id && rules.length >= 12} onClick={apply}>
          {draft.id ? 'Update rule' : 'Add rule'}
        </button>
        <button className="pill secondary" onClick={() => tryRule(draft)}>
          Test effect
        </button>
        {draft.id && <button onClick={() => set(blank)}>Cancel</button>}
      </div>
      <p role="status">{last || 'Rules are saved with this browser profile.'}</p>
      {temporary && <p role="alert">Storage unavailable. Changes last until you leave Studio.</p>}
      {rules.length === 12 && <p>Remove a rule to add another.</p>}
      {rules.map((r) => (
        <div className="rule-row" key={r.id}>
          <label>
            <input
              type="checkbox"
              checked={r.enabled}
              onChange={() => save(rules.map((a) => (a.id === r.id ? { ...r, enabled: !r.enabled } : a)))}
            />
            <span>
              {titleFor(r)}
              <small>{actionName(r)}</small>
            </span>
          </label>
          <button aria-label={'Edit ' + titleFor(r)} onClick={() => set(r)}>
            <Pencil size={16} />
          </button>
          <button
            aria-label={'Delete ' + titleFor(r)}
            onClick={() => {
              save(rules.filter((a) => a.id !== r.id));
              if (draft.id === r.id) set(blank);
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </section>
  );
}

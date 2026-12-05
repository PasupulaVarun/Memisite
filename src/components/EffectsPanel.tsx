import { useMemo, useState } from 'react';
import { effectCategories, effectRegistry, type EffectCategory } from '../../effectRegistry';

interface Props {
  selectedEffectId: string | null;
  onSelect: (id: string) => void;
  onReset: () => void;
  disabled?: boolean;
}

export function EffectsPanel({ selectedEffectId, onSelect, onReset, disabled = false }: Props) {
  const [category, setCategory] = useState<EffectCategory | 'all'>('all');
  const visible = useMemo(() => effectRegistry.filter((effect) => category === 'all' || effect.category === category), [category]);
  return (
    <section className="effects-panel" aria-labelledby="effects-panel-title">
      <div className="effects-panel__heading">
        <div><h2 id="effects-panel-title">Effects library</h2><p>Choose an effect to try it on your live preview.</p></div>
        <button className="btn btn--secondary" onClick={onReset} disabled={!selectedEffectId}>Reset</button>
      </div>
      <div className="effects-panel__categories" role="group" aria-label="Filter effects by category">
        {effectCategories.map((item) => <button key={item.id} className={category === item.id ? 'chip is-active' : 'chip'} onClick={() => setCategory(item.id)} aria-pressed={category === item.id}>{item.label}</button>)}
      </div>
      {disabled && <p className="effects-panel__hint">Start your camera to apply effects. Face-based effects need a visible face.</p>}
      <div className="effects-panel__grid">
        {visible.map((effect) => {
          const selected = selectedEffectId === effect.id;
          return <button key={effect.id} className={`effect-tile ${selected ? 'is-selected' : ''}`} onClick={() => onSelect(effect.id)} disabled={disabled} aria-pressed={selected}>
            <span className="effect-tile__preview" aria-hidden="true">{effect.preview}</span>
            <span className="effect-tile__copy"><strong>{effect.name}</strong><small>{effect.description}</small><em>{selected ? 'Selected' : 'Try effect'}</em></span>
          </button>;
        })}
      </div>
    </section>
  );
}

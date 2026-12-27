import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { effectRegistry, type Anchor } from '../../effectRegistry';
import { drawFrame, frameIds, frames, type FrameId } from '../effects/frames';

interface Props {
  selectedEffectId: string | null;
  onSelect: (id: string | null) => void;
  frameId: FrameId | null;
  onFrame: (id: FrameId | null) => void;
  onReset: () => void;
}
const groups: [Anchor | 'all', string][] = [
  ['all', 'All'],
  ['head', 'Head'],
  ['eyes', 'Eyes'],
  ['cheeks', 'Cheeks'],
  ['side', 'Mood'],
];

function FrameSample({ id }: { id: FrameId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 180, 120);
    drawFrame(ctx, id, 180, 120);
  }, [id]);
  return <canvas aria-hidden="true" className="swatch" width={180} height={120} ref={ref} />;
}

export function EffectsPanel({ selectedEffectId, onSelect, frameId, onFrame, onReset }: Props) {
  const [category, setCategory] = useState<Anchor | 'all'>('all');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'stickers' | 'frames'>('stickers');
  const visible = effectRegistry.filter((effect) => {
    if (effect.category === 'caption') return false;
    const position = effect.anchor ?? (effect.id === 'face-sticker' ? 'head' : 'eyes');
    return (
      (category === 'all' || category === position) &&
      (effect.name + ' ' + effect.id).toLowerCase().includes(query.trim().toLowerCase())
    );
  });
  return (
    <section className="react-panel looks" aria-label="Effects library">
      <div className="react-head">
        <div className="look-tabs">
          {(['stickers', 'frames'] as const).map((v) => (
            <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>
              {v === 'stickers' ? 'Stickers' : 'Filters'}
            </button>
          ))}
        </div>
        <button className="text-link" disabled={!selectedEffectId && !frameId} onClick={onReset}>
          Reset
        </button>
      </div>
      {tab === 'stickers' ? (
        <>
          <label className="find">
            <Search size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stickers…"
              aria-label="Search stickers"
            />
          </label>
          <div className="look-tabs compact">
            {groups.map(([k, title]) => (
              <button key={k} onClick={() => setCategory(k)} aria-pressed={category === k}>
                {title}
              </button>
            ))}
          </div>
          <div className="look-grid">
            {visible.map((effect) => (
              <button
                key={effect.id}
                aria-pressed={effect.id === selectedEffectId}
                onClick={() => onSelect(effect.id === selectedEffectId ? null : effect.id)}
              >
                {effect.anchor ? (
                  <img alt="" src={effect.preview} loading="lazy" />
                ) : (
                  <span aria-hidden="true">{effect.preview}</span>
                )}
                {effect.name}
              </button>
            ))}
          </div>
          {!visible.length && <p role="status">No matching stickers in this group.</p>}
        </>
      ) : (
        <div className="look-grid">
          {frameIds.map((id) => (
            <button
              key={id}
              aria-pressed={id === frameId}
              onClick={() => onFrame(id === frameId ? null : id)}
            >
              <FrameSample id={id} />
              {frames[id][0]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

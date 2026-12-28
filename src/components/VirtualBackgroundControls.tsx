import { useState } from 'react';
import { scenes } from '../backgrounds';
import type { SegmentationStatus } from '../../usePersonSegmentation';

interface Props {
  enabled: boolean;
  background: string;
  status: SegmentationStatus;
  error: string | null;
  onEnabledChange: (enabled: boolean) => void;
  onBackgroundChange: (background: string) => void;
}

export function VirtualBackgroundControls({
  enabled,
  background,
  status,
  error,
  onEnabledChange,
  onBackgroundChange,
}: Props) {
  const [group, setGroup] = useState('All');
  const [failed, setFailed] = useState<string[]>([]);
  return (
    <section className="react-panel looks" aria-label="Virtual background">
      <div className="react-head">
        <h2>Backgrounds</h2>
        <button className="text-link" onClick={() => onEnabledChange(false)} disabled={!enabled}>
          Remove
        </button>
      </div>
      <div className="look-tabs">
        {['All', 'Photos', 'Colors'].map((key) => (
          <button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>
            {key}
          </button>
        ))}
      </div>
      {enabled && (
        <p role="status">
          {status === 'loading'
            ? 'Loading background…'
            : status === 'error'
              ? error
              : status === 'fallback'
                ? 'Tracking lost. Original room visible.'
                : status === 'ready'
                  ? 'Background on'
                  : 'Start the camera to preview.'}
        </p>
      )}
      <div className="look-grid scenes">
        {scenes
          .filter((scene) => group === 'All' || (group === 'Photos'
            ? scene.photo || scene.local?.endsWith('.webp')
            : scene.colors || scene.local?.endsWith('.svg')))
          .map((scene) => {
            const selected = enabled && scene.id === background;
            const unavailable = failed.includes(scene.id);
            return (
              <button
                key={scene.id}
                aria-pressed={selected}
                disabled={unavailable}
                onClick={() => {
                  onBackgroundChange(scene.id);
                  onEnabledChange(!selected);
                }}
              >
                {scene.photo || scene.local ? (
                  <img
                    src={scene.photo ?? scene.local}
                    alt=""
                    loading="lazy"
                    onError={() => setFailed((old) => [...old, scene.id])}
                  />
                ) : (
                  <span
                    className="swatch"
                    style={{
                      background: scene.colors
                        ? 'linear-gradient(135deg,' + scene.colors.join(',') + ')'
                        : 'radial-gradient(ellipse at 60% 40%, #a2a991, #505861, #18191c)',
                    }}
                  />
                )}
                {unavailable ? 'Unavailable' : scene.name}
              </button>
            );
          })}
      </div>
    </section>
  );
}

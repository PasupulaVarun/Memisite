interface Props {
  enabled: boolean;
  background: 'blur' | 'studio';
  status: 'idle' | 'loading' | 'ready' | 'fallback' | 'error';
  error: string | null;
  onEnabledChange: (enabled: boolean) => void;
  onBackgroundChange: (background: 'blur' | 'studio') => void;
}

export function VirtualBackgroundControls({ enabled, background, status, error, onEnabledChange, onBackgroundChange }: Props) {
  return (
    <section className="virtual-background-controls" aria-labelledby="virtual-background-title">
      <div className="virtual-background-controls__heading">
        <div><h2 id="virtual-background-title">Virtual background</h2><p>Blur the room or replace it with a gradient.</p></div>
        <label className="switch-label">
          <input type="checkbox" checked={enabled} onChange={(event) => onEnabledChange(event.target.checked)} />
          <span>{enabled ? 'On' : 'Off'}</span>
        </label>
      </div>
      <label className="field">
        <span className="field__label">Background style</span>
        <select className="field__input" value={background} onChange={(event) => onBackgroundChange(event.target.value as 'blur' | 'studio')} disabled={!enabled}>
          <option value="blur">Soft blur</option>
          <option value="studio">Studio gradient</option>
        </select>
      </label>
      <p className="virtual-background-controls__status" role="status">
        {status === 'loading' ? 'Loading segmentation model…' :
          status === 'ready' ? 'Person detected locally. Original camera background is replaced.' :
            status === 'fallback' ? 'Segmentation mask is stale or unavailable. Showing the original camera background.' :
              status === 'error' ? error ?? 'Segmentation unavailable. Original camera background is shown.' :
              'Off — original camera background is shown.'}
      </p>
      <p className="virtual-background-controls__note">If segmentation cannot load or stops, Memisite falls back to the original camera frame. Processing stays on this device.</p>
    </section>
  );
}

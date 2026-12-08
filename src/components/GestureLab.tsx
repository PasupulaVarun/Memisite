import { useEffect, useState } from 'react';
import { GestureControls } from './GestureControls';
import type { GestureConfig, GestureMapping, GestureId, GestureStatus } from '../../gestureEngine';
import { parseGesturePresets, upsertGesturePreset, type GesturePreset } from '../../gesturePresets';

interface Props {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  mappings: GestureMapping[];
  onMappingChange: (gesture: GestureId, patch: Partial<GestureMapping>) => void;
  statuses: GestureStatus[];
  trackingLost: boolean;
  trackingReady: boolean;
  onManualActivate: (effectId: string) => void;
  config: GestureConfig;
  onConfigChange: (patch: Partial<GestureConfig>) => void;
  onApplyPreset: (preset: GesturePreset) => void;
}

const PRESETS_KEY = 'memisite:gesture-presets:v1';

function readPresets(): GesturePreset[] {
  try {
    return parseGesturePresets(window.localStorage.getItem(PRESETS_KEY));
  } catch {
    return [];
  }
}

export function GestureLab(props: Props) {
  const [presets, setPresets] = useState<GesturePreset[]>(readPresets);
  const [presetName, setPresetName] = useState('My gesture setup');
  const [selectedPreset, setSelectedPreset] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    } catch {
      // Gesture controls remain available when browser storage is unavailable.
    }
  }, [presets]);

  const savePreset = () => {
    const next = upsertGesturePreset(presets, {
      name: presetName,
      config: { ...props.config, enabled: props.enabled },
      mappings: props.mappings,
    });
    const normalizedName = presetName.trim().slice(0, 32);
    if (!normalizedName) return;
    setPresets(next);
    setSelectedPreset(normalizedName);
    setPresetName(normalizedName);
  };

  const loadPreset = () => {
    const preset = presets.find((item) => item.name === selectedPreset);
    if (preset) props.onApplyPreset(preset);
  };

  const deletePreset = () => {
    setPresets((current) => current.filter((item) => item.name !== selectedPreset));
    setSelectedPreset('');
  };

  return (
    <div className="gesture-lab">
      <GestureControls
        enabled={props.enabled}
        onEnabledChange={props.onEnabledChange}
        mappings={props.mappings}
        onMappingChange={props.onMappingChange}
        statuses={props.statuses}
        trackingLost={props.trackingLost}
        trackingReady={props.trackingReady}
        onManualActivate={props.onManualActivate}
      />

      <section className="gesture-lab__settings" aria-labelledby="gesture-settings-title">
        <div>
          <h2 id="gesture-settings-title">Detection settings</h2>
          <p>Adjust how confidently and how long a gesture must be detected before it activates.</p>
        </div>

        <label className="gesture-lab__range">
          <span><strong>Sensitivity</strong><output>{Math.round(props.config.confidenceThreshold * 100)}%</output></span>
          <input type="range" min="0.4" max="0.95" step="0.01" value={props.config.confidenceThreshold}
            onChange={(event) => props.onConfigChange({ confidenceThreshold: Number(event.target.value) })} />
          <small>Higher values require a clearer hand shape and can reduce accidental triggers.</small>
        </label>

        <label className="gesture-lab__range">
          <span><strong>Hold duration</strong><output>{props.config.stableWindowMs} ms</output></span>
          <input type="range" min="100" max="1000" step="20" value={props.config.stableWindowMs}
            onChange={(event) => props.onConfigChange({ stableWindowMs: Number(event.target.value) })} />
          <small>How long the gesture must remain stable before it fires.</small>
        </label>

        <label className="gesture-lab__range">
          <span><strong>Cooldown</strong><output>{(props.config.cooldownMs / 1000).toFixed(1)} s</output></span>
          <input type="range" min="300" max="5000" step="100" value={props.config.cooldownMs}
            onChange={(event) => props.onConfigChange({ cooldownMs: Number(event.target.value) })} />
          <small>Minimum wait before the same gesture can trigger again.</small>
        </label>
      </section>

      <section className="gesture-lab__presets" aria-labelledby="gesture-presets-title">
        <div>
          <h2 id="gesture-presets-title">Local presets</h2>
          <p>Save your trigger mappings and detection settings in this browser only.</p>
        </div>
        <label className="field">
          <span className="field__label">Preset name</span>
          <input className="field__input" maxLength={32} value={presetName}
            onChange={(event) => setPresetName(event.target.value)} placeholder="Name this setup" />
        </label>
        <button className="btn btn--primary" type="button" onClick={savePreset} disabled={!presetName.trim()}>
          Save current setup
        </button>
        <label className="field">
          <span className="field__label">Saved presets ({presets.length}/12)</span>
          <select className="field__input" value={selectedPreset} onChange={(event) => setSelectedPreset(event.target.value)}>
            <option value="">Choose a saved preset</option>
            {presets.map((preset) => <option key={preset.name} value={preset.name}>{preset.name}</option>)}
          </select>
        </label>
        <div className="gesture-lab__preset-actions">
          <button className="btn btn--secondary" type="button" onClick={loadPreset} disabled={!selectedPreset}>Load preset</button>
          <button className="btn btn--secondary" type="button" onClick={deletePreset} disabled={!selectedPreset}>Delete</button>
        </div>
        {presets.length === 0 && <p className="gesture-lab__empty">No saved presets yet. Save your current setup to reuse it later.</p>}
      </section>
      <p className="gesture-lab__privacy">Gesture presets stay in local browser storage. Detection depends on lighting, camera angle and device performance; manual activation remains available.</p>
    </div>
  );
}

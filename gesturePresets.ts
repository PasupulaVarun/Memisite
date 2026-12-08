import { effectRegistry } from './effectRegistry';
import type { GestureConfig, GestureMapping } from './gestureEngine';

export interface GesturePreset {
  name: string;
  config: GestureConfig;
  mappings: GestureMapping[];
}

const allowedGestures = new Set(['thumbs-up', 'raised-hand']);
const allowedEffects = new Set(effectRegistry.map((effect) => effect.id));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidConfig(value: unknown): value is GestureConfig {
  if (!isRecord(value)) return false;
  return typeof value.enabled === 'boolean'
    && typeof value.confidenceThreshold === 'number' && value.confidenceThreshold >= 0.4 && value.confidenceThreshold <= 0.95
    && typeof value.stableWindowMs === 'number' && value.stableWindowMs >= 100 && value.stableWindowMs <= 1000
    && typeof value.cooldownMs === 'number' && value.cooldownMs >= 300 && value.cooldownMs <= 5000
    && typeof value.releaseWindowMs === 'number' && value.releaseWindowMs >= 100 && value.releaseWindowMs <= 1500;
}

function isValidMappings(value: unknown): value is GestureMapping[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) =>
    isRecord(item)
    && typeof item.gesture === 'string' && allowedGestures.has(item.gesture)
    && typeof item.effectId === 'string' && allowedEffects.has(item.effectId)
    && typeof item.enabled === 'boolean',
  );
}

export function parseGesturePresets(raw: string | null): GesturePreset[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is GesturePreset =>
      isRecord(item)
      && typeof item.name === 'string'
      && item.name.trim().length > 0
      && item.name.length <= 32
      && isValidConfig(item.config)
      && isValidMappings(item.mappings),
    ).slice(0, 12);
  } catch {
    return [];
  }
}

export function upsertGesturePreset(presets: readonly GesturePreset[], preset: GesturePreset): GesturePreset[] {
  const name = preset.name.trim().slice(0, 32);
  if (!name || !isValidConfig(preset.config) || !isValidMappings(preset.mappings)) return [...presets];
  const next = presets.filter((item) => item.name.toLocaleLowerCase() !== name.toLocaleLowerCase());
  return [...next, { name, config: { ...preset.config }, mappings: preset.mappings.map((item) => ({ ...item })) }].slice(-12);
}

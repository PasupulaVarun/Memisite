import { sceneById } from './src/backgrounds';
import { frameIds, type FrameId } from './src/effects/frames';
import { cueIds, addedCues, type Cue } from './reactionEngine';
import { byId, defaultPicks, isShared } from './src/catalog';
import { effectRegistry } from './effectRegistry';
import type { CaptionSettings } from './captionConfig';
import type { GestureConfig, GestureMapping } from './gestureEngine';

export interface StudioCreationSnapshot {
  reactions?: { auto: boolean; rotate?: boolean; choices: Record<Cue, string>; activeId?: string };
  selectedEffectId: string | null;
  captionSettings: CaptionSettings;
  gestureEnabled: boolean;
  gestureConfig: GestureConfig;
  gestureMappings: GestureMapping[];
  virtualBackgroundEnabled: boolean;
  virtualBackgroundStyle: string;
  frameId?: FrameId | null;
  captionEnabled?: boolean;
}

export interface StudioCreation {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  snapshot: StudioCreationSnapshot;
}

const allowedEffects = new Set(effectRegistry.map((effect) => effect.id));
const allowedGestures = new Set(['thumbs-up', 'raised-hand']);
const allowedFonts = new Set(['Impact', 'Arial', 'Georgia']);
const allowedPlacements = new Set(['above-face', 'below-face', 'top', 'bottom']);
const allowedColors = new Set(['#ffffff', '#ffe066', '#ff8fab', '#80edff', '#b7efc5']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSnapshot(value: unknown): value is StudioCreationSnapshot {
  if (!isRecord(value) || !isRecord(value.captionSettings) || !isRecord(value.gestureConfig)) return false;
  if (value.reactions !== undefined) {
    const options = value.reactions;
    if (!isRecord(options) || typeof options.auto !== 'boolean') return false;
    if (options.rotate !== undefined && typeof options.rotate !== 'boolean') return false;
    const choices = options.choices;
    if (
      !isRecord(choices) ||
      !cueIds.every(
        (k) =>
          (addedCues.includes(k) && choices[k] === undefined) ||
          (typeof choices[k] === 'string' && (byId.has(choices[k] as string) || isShared(choices[k]))),
      )
    )
      return false;
    if (
      options.activeId !== undefined &&
      (typeof options.activeId !== 'string' || (!byId.has(options.activeId) && !isShared(options.activeId)))
    )
      return false;
  }
  const caption = value.captionSettings;
  const config = value.gestureConfig;
  const mappings = value.gestureMappings;
  const effect = value.selectedEffectId;
  return (
    (effect === null || (typeof effect === 'string' && allowedEffects.has(effect))) &&
    typeof caption.text === 'string' &&
    caption.text.length <= 80 &&
    typeof caption.color === 'string' &&
    allowedColors.has(caption.color) &&
    typeof caption.font === 'string' &&
    allowedFonts.has(caption.font) &&
    typeof caption.placement === 'string' &&
    allowedPlacements.has(caption.placement) &&
    typeof value.gestureEnabled === 'boolean' &&
    typeof config.enabled === 'boolean' &&
    typeof config.confidenceThreshold === 'number' &&
    config.confidenceThreshold >= 0.4 &&
    config.confidenceThreshold <= 0.95 &&
    typeof config.stableWindowMs === 'number' &&
    config.stableWindowMs >= 100 &&
    config.stableWindowMs <= 1000 &&
    typeof config.cooldownMs === 'number' &&
    config.cooldownMs >= 300 &&
    config.cooldownMs <= 5000 &&
    typeof config.releaseWindowMs === 'number' &&
    config.releaseWindowMs >= 100 &&
    config.releaseWindowMs <= 1500 &&
    Array.isArray(mappings) &&
    mappings.length > 0 &&
    mappings.every(
      (item) =>
        isRecord(item) &&
        typeof item.gesture === 'string' &&
        allowedGestures.has(item.gesture) &&
        typeof item.effectId === 'string' &&
        allowedEffects.has(item.effectId) &&
        typeof item.enabled === 'boolean',
    ) &&
    typeof value.virtualBackgroundEnabled === 'boolean' &&
    typeof value.virtualBackgroundStyle === 'string' &&
    sceneById.has(value.virtualBackgroundStyle) &&
    (value.frameId == null || frameIds.includes(value.frameId as FrameId)) &&
    (value.captionEnabled === undefined || typeof value.captionEnabled === 'boolean')
  );
}

export function parseStudioCreations(raw: string | null): StudioCreation[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StudioCreation =>
          isRecord(item) &&
          typeof item.id === 'string' &&
          item.id.length > 0 &&
          item.id.length <= 80 &&
          typeof item.name === 'string' &&
          item.name.trim().length > 0 &&
          item.name.length <= 40 &&
          typeof item.createdAt === 'number' &&
          Number.isFinite(item.createdAt) &&
          typeof item.updatedAt === 'number' &&
          Number.isFinite(item.updatedAt) &&
          isSnapshot(item.snapshot),
      )
      .slice(0, 30)
      .map((item) => {
        const r = item.snapshot.reactions;
        if (r) r.choices = { ...defaultPicks, ...r.choices };
        return item;
      });
  } catch {
    return [];
  }
}

export function upsertStudioCreation(
  creations: readonly StudioCreation[],
  creation: StudioCreation,
): StudioCreation[] {
  const name = creation.name.trim().slice(0, 40);
  if (!name || !isSnapshot(creation.snapshot)) return [...creations];
  const next = creations.filter((item) => item.id !== creation.id);
  return [
    ...next,
    {
      ...creation,
      name,
      snapshot: {
        ...creation.snapshot,
        ...(creation.snapshot.reactions && {
          reactions: { ...creation.snapshot.reactions, choices: { ...creation.snapshot.reactions.choices } },
        }),
        captionSettings: { ...creation.snapshot.captionSettings },
        gestureConfig: { ...creation.snapshot.gestureConfig },
        gestureMappings: creation.snapshot.gestureMappings.map((mapping) => ({ ...mapping })),
      },
    },
  ].slice(-30);
}

export function renameStudioCreation(
  creations: readonly StudioCreation[],
  id: string,
  name: string,
): StudioCreation[] {
  const normalized = name.trim().slice(0, 40);
  if (!normalized) return [...creations];
  return creations.map((item) =>
    item.id === id ? { ...item, name: normalized, updatedAt: Date.now() } : item,
  );
}

export function removeStudioCreation(creations: readonly StudioCreation[], id: string): StudioCreation[] {
  return creations.filter((item) => item.id !== id);
}

export function parseStudioCreationExport(raw: string): StudioCreation | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.format !== 'memisite-creation' || parsed.version !== 1) return null;
    return parseStudioCreations(JSON.stringify([parsed.creation]))[0] ?? null;
  } catch {
    return null;
  }
}

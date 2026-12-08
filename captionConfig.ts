export type CaptionFont = 'Impact' | 'Arial' | 'Georgia';
export type CaptionPlacement = 'above-face' | 'below-face' | 'top' | 'bottom';

export interface CaptionSettings {
  text: string;
  color: string;
  font: CaptionFont;
  placement: CaptionPlacement;
}

export const defaultCaptionSettings: CaptionSettings = {
  text: 'WHEN THE CODE FINALLY WORKS',
  color: '#ffffff',
  font: 'Impact',
  placement: 'below-face',
};

export const captionColors = [
  { label: 'White', value: '#ffffff' },
  { label: 'Yellow', value: '#ffe066' },
  { label: 'Pink', value: '#ff8fab' },
  { label: 'Cyan', value: '#80edff' },
  { label: 'Green', value: '#b7efc5' },
];

export const captionFonts: readonly CaptionFont[] = ['Impact', 'Arial', 'Georgia'];
export const captionPlacements: readonly { value: CaptionPlacement; label: string }[] = [
  { value: 'above-face', label: 'Above face' },
  { value: 'below-face', label: 'Below face' },
  { value: 'top', label: 'Top of frame' },
  { value: 'bottom', label: 'Bottom of frame' },
];

export function normalizeCaptionText(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 80);
}

import stickers from './src/stickers.json';
import eyewear from './src/eyewear.json';

export type Anchor = keyof typeof stickers;
export type EffectCategory = 'meme' | 'face' | 'caption';

export interface EffectDefinition {
  id: string;
  name: string;
  description: string;
  category: EffectCategory;
  preview: string;
  status: 'ready';
  caption?: string;
  anchor?: Anchor;
}

export const effectCategories: readonly { id: EffectCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All effects' },
  { id: 'meme', label: 'Meme stickers' },
  { id: 'face', label: 'Graphic filters' },
  { id: 'caption', label: 'Captions' },
];

export const effectRegistry: readonly EffectDefinition[] = [
  {
    id: 'face-sticker',
    name: 'Main character',
    description: 'A playful star badge follows the top of your face and scales with it.',
    category: 'meme',
    preview: '⭐',
    status: 'ready',
  },
  {
    id: 'comic-glasses',
    name: 'Comic glasses',
    description: 'Bold comic-style glasses follow your eye corners and face width.',
    category: 'face',
    preview: '🕶️',
    status: 'ready',
  },
  {
    id: 'meme-caption',
    name: 'Meme caption',
    description: 'A bold caption stays just below your face and follows its scale.',
    category: 'caption',
    preview: 'Aa',
    status: 'ready',
    caption: 'WHEN THE CODE FINALLY WORKS',
  },
  ...Object.entries(eyewear).map(([key, [name]]): EffectDefinition => ({
    id: 'shades-' + key, name, anchor: 'eyes', category: 'face',
    description: 'Glasses aligned to both eyes.',
    preview: '/stickers/shades-' + key + '.svg', status: 'ready',
  })),
  ...Object.entries(stickers).flatMap(([anchor, group]) =>
    Object.entries(group).map(([key, name]): EffectDefinition => ({
      id: 'noto-' + key,
      name,
      description: 'Face sticker',
      category: 'meme',
      anchor: anchor as Anchor,
      preview: '/stickers/' + key + '.svg',
      status: 'ready',
    })),
  ),
];

export const effectById = new Map(effectRegistry.map((effect) => [effect.id, effect]));

export function categoryLabel(id: EffectCategory): string {
  return effectCategories.find((category) => category.id === id)?.label ?? id;
}

import { effectRegistry } from './effectRegistry';

export type MemeCategory = 'Reactions' | 'Face overlays' | 'Captions';
export type MemeLibraryCategory = 'All' | MemeCategory | 'Favorites';

export interface MemeTemplate {
  id: string;
  name: string;
  description: string;
  category: MemeCategory;
  preview: string;
  effectId: string;
  tags: string[];
  attribution: string;
}

export const memeCategories: readonly MemeLibraryCategory[] = [
  'All',
  'Reactions',
  'Face overlays',
  'Captions',
  'Favorites',
];

export const memeTemplates: readonly MemeTemplate[] = [
  {
    id: 'main-character',
    name: 'Main character',
    description: 'A golden star badge follows the top of your face.',
    category: 'Reactions',
    preview: '⭐',
    effectId: 'face-sticker',
    tags: ['star', 'confidence', 'reaction', 'face'],
    attribution: 'Original Memisite effect',
  },
  {
    id: 'comic-glasses',
    name: 'Comic glasses',
    description: 'Bold comic-style glasses follow your eyes as you move.',
    category: 'Face overlays',
    preview: '🕶️',
    effectId: 'comic-glasses',
    tags: ['glasses', 'cool', 'eyes', 'face filter'],
    attribution: 'Original Memisite effect',
  },
  {
    id: 'code-finally-works',
    name: 'Code finally works',
    description: 'A bold developer reaction caption follows your face.',
    category: 'Captions',
    preview: '💻',
    effectId: 'meme-caption',
    tags: ['coding', 'developer', 'student', 'caption', 'programming'],
    attribution: 'Original Memisite effect',
  },
  ...effectRegistry.filter(effect => effect.anchor).map((effect): MemeTemplate => ({
    id: effect.id,
    effectId: effect.id,
    name: effect.name,
    category: effect.anchor === 'side' ? 'Reactions' : 'Face overlays',
    preview: effect.preview,
    description: {
      head: 'Follows the top of your head.',
      eyes: 'Tracks the angle and position of your eyes.',
      cheeks: 'Places a matching pair on your cheeks.',
      side: 'Floats beside your face as you move.',
    }[effect.anchor!],
    tags: [effect.anchor!, ...effect.id.split('-').slice(1)],
    attribution: effect.id.startsWith('noto-') ? 'Google Noto Emoji' : 'Original Memisite effect',
  })),
];

export function filterMemeTemplates(
  query: string,
  category: MemeLibraryCategory,
  favorites: ReadonlySet<string>,
): MemeTemplate[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return memeTemplates.filter((template) => {
    const matchesCategory = category === 'All'
      || (category === 'Favorites' ? favorites.has(template.id) : template.category === category);
    const searchableText = [
      template.name,
      template.description,
      template.category,
      ...template.tags,
    ].join(' ').toLocaleLowerCase();
    return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });
}

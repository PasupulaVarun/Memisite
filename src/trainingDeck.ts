import { localTest } from './localTest';
import { visuals, type Meme } from './catalog';
import media from './trainingMedia.json';

export type Card = {
  id: string;
  title: string;
  type: 'Image' | 'GIF' | 'Video';
  poster: string;
  loop?: string;
  original?: Meme;
  still?: boolean;
  emoji?: boolean;
};

const captions = [
  'When the code works on the first try',
  'The lecturer just opened my GitHub',
  'When the group project becomes a solo project',
  'Me pretending I understood the proof',
  'When “quick meeting” hits the one-hour mark',
  'When the Wi-Fi comes back at 11:59',
  'The assignment was due yesterday',
  'When someone asks for my notes',
  'That one friend who read the whole syllabus',
  'Me after a five-minute nap that lasted three hours',
  'The class group chat on results day',
  'When the viva starts with “Explain your code”',
  'When you find the missing semicolon',
  'My laptop during the final demo',
  'When the exam has a second page',
  'Opening the front camera by accident',
  'Me watching the last slice disappear',
  'When the teacher says “Choose your own teams”',
  'When the build passes but the screen is blank',
  'My brain after one more tutorial',
  'When your friend says “Trust me, I tested it”',
  'Me waiting for the attendance sheet',
  'When your alarm goes off in the library',
  'When the lab gets cancelled',
];

const localAndClassic: Card[] = visuals.map((m) => ({
  id: m.id,
  type: m.type as Card['type'],
  title: m.id === 'animals-01' ? 'When the exam has a second page' : m.name,
  poster: m.poster,
  loop: m.loop,
  original: m,
}));
const linked: Card[] = [
  ...media.templates.map((id) => ({
    id,
    type: 'Image' as const,
    title: 'Meme template',
    poster: 'https://i.imgflip.com/' + id + '.jpg',
  })),
  ...media.stills.map((id, i) => ({
    id,
    type: 'Image' as const,
    still: true,
    title: captions[i % captions.length],
    poster: 'https://i.imgflip.com/2/' + id + '.jpg',
  })),
  ...media.emoji.map((code) => ({
    id: 'emoji-' + code,
    type: 'GIF' as const,
    emoji: true,
    title: 'Animated emoji ' + String.fromCodePoint(...code.split('_').map((c) => parseInt(c, 16))),
    poster: 'https://fonts.gstatic.com/s/e/notoemoji/latest/' + code + '/512.gif',
  })),
];

const cards = localTest ? localAndClassic.filter(m => m.poster.startsWith('/media/')) : [...localAndClassic, ...linked];
export const filters = ['All', 'Image', 'GIF', 'Video', 'Local'] as const;
export type Filter = (typeof filters)[number];
export const filterLabels = ['All media', 'Images', 'GIFs', 'Videos', 'Local only'];
export function makeDeck(filter: Filter, start = true) {
  const deck = cards.filter(
    (c) =>
      filter === 'All' ||
      c.type === filter ||
      (filter === 'Local' && c.poster.startsWith('/media/') && (!c.loop || c.loop.startsWith('/media/'))),
  );
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  // Lead with instant local artwork, then mix formats before the random sequence.
  const first = ['animals-01', 'card-friday', 'pats', 'campus-05', 'emoji-1f602'];
  if (start)
    for (const id of first.reverse()) {
      const i = deck.findIndex((c) => c.id === id);
      if (i >= 0) deck.unshift(...deck.splice(i, 1));
    }
  return deck;
}

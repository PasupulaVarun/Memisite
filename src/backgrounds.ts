import { localTest } from './localTest';
import patterns from './patterns.json';

export interface Scene {
  id: string;
  name: string;
  photo?: string;
  local?: string;
  colors?: string[];
}

const localScenes: Scene[] = [
  ['desk', 'Golden desk', 'art/01'],
  ['standup', 'Comedy club', 'scenes/01'],
  ['monsoon', 'Rainy station', 'art/02'],
  ['penthouse', 'Sky lounge', 'scenes/02'],
  ['villa', 'Island villa', 'art/03'],
  ['tea', 'Tea gardens', 'scenes/03'],
  ['fuji', 'Mount Fuji', 'art/04'],
  ['cavern', 'Crystal cave', 'scenes/04'],
  ['starship', 'Starship', 'art/05'],
  ['podcast', 'Podcast room', 'scenes/05'],
  ['marigold', 'Temple courtyard', 'art/06'],
  ['stadium', 'Cricket night', 'scenes/06'],
  ['reef', 'Coral reef', 'art/07'],
  ['pink-sky', 'Cloud nine', 'scenes/07'],
  ['gaming', 'Gaming room', 'art/08'],
  ['cabin', 'Snow cabin', 'scenes/08'],
  ['books', 'Old library', 'art/09'],
  ['diyas', 'Festival lights', 'scenes/09'],
].map(([id, name, path]) => ({ id, name, local: '/media/' + path + '.webp' }));

export const scenes: Scene[] = [
  { id: 'blur', name: 'Soft blur' },
  { id: 'studio', name: 'Studio', colors: ['#111914', '#819b50'] },
  ...localScenes,
  { id: 'alpine-lake', name: 'Alpine lake', photo: '/scenes/alpine-lake.jpg' },
  { id: 'misty-hills', name: 'Misty hills', photo: '/scenes/misty-hills.jpg' },
  { id: 'starfield', name: 'Starfield', photo: '/scenes/starfield.jpg' },
  { id: 'sunrise', name: 'Sunrise', photo: '/scenes/sunrise.jpg' },
  { id: 'island-shore', name: 'Island shore', photo: '/scenes/island-shore.jpg' },
  { id: 'neon-alley', name: 'Neon alley', photo: '/scenes/neon-alley.jpg' },
  { id: 'ocean-swell', name: 'Ocean swell', photo: '/scenes/ocean-swell.jpg' },
  { id: 'manhattan', name: 'Manhattan', photo: '/scenes/manhattan.jpg' },
  { id: 'deep-space', name: 'Deep space', photo: '/scenes/deep-space.jpg' },
  { id: 'rose-peaks', name: 'Rose peaks', photo: '/scenes/rose-peaks.jpg' },
  { id: 'milky-way', name: 'Milky Way', photo: '/scenes/milky-way.jpg' },
  { id: 'pine-forest', name: 'Pine forest', photo: '/scenes/pine-forest.jpg' },
  { id: 'open-road', name: 'Open road', photo: '/scenes/open-road.jpg' },
  { id: 'mirror-lake', name: 'Mirror lake', photo: '/scenes/mirror-lake.jpg' },
  { id: 'confetti', name: 'Confetti', photo: '/scenes/confetti.jpg' },
  { id: 'blue-hour', name: 'Blue hour', photo: '/scenes/blue-hour.jpg' },
  { id: 'valley', name: 'Valley', photo: '/scenes/valley.jpg' },
  { id: 'dusk', name: 'Dusk', photo: '/scenes/dusk.jpg' },
  { id: 'sorbet', name: 'Sorbet', colors: ['#ee5a83', '#ffad80', '#ffdf98'] },
  { id: 'orbit', name: 'Orbit', colors: ['#150138', '#6433df', '#80c7ff'] },
  { id: 'lagoon', name: 'Lagoon', colors: ['#032648', '#067a95', '#91feca'] },
  { id: 'cherry', name: 'Cherry', colors: ['#1a0816', '#870428', '#ff6860'] },
  { id: 'slate', name: 'Slate', colors: ['#16181b', '#485767', '#a3aab3'] },
  { id: 'lime', name: 'Lime', colors: ['#062d21', '#47a563', '#c6ff49'] },
  { id: 'indigo', name: 'Indigo', colors: ['#070b28', '#2a359b', '#ae78f7'] },
  { id: 'cream', name: 'Sand', colors: ['#81674f', '#e3c096', '#fff0c6'] },
  ...Object.entries(patterns).map(([id, [name]]) => ({
    id, name, local: '/media/patterns/' + id + '.svg',
  })),
  { id: 'opal', name: 'Opal', colors: ['#d8efff', '#b6ffdf', '#fffad2', '#ffceeb'] },
  { id: 'espresso', name: 'Espresso', colors: ['#1b0b08', '#6c3524', '#ce9368'] },
  { id: 'ultraviolet', name: 'UV light', colors: ['#05042a', '#3610c6', '#fa10b8'] },
  { id: 'mint', name: 'Mint ice', colors: ['#eaffdf', '#79dfcd', '#408d96'] },
  { id: 'copper', name: 'Copper', colors: ['#271d2e', '#a34729', '#fac982'] },
  { id: 'blossom', name: 'Rose milk', colors: ['#dc889f', '#f8cad1', '#ffefe5'] },
  { id: 'ink', name: 'Carbon', colors: ['#030507', '#22252b', '#090b0d'] },
  { id: 'lemon', name: 'Lemon pop', colors: ['#fd791b', '#ffdb00', '#fffdba'] },
  { id: 'aurora', name: 'Aurora', colors: ['#120c46', '#0a6773', '#47eb9f', '#865fd5'] },
  { id: 'lilac', name: 'Lilac haze', colors: ['#545189', '#ac9ecf', '#f9eaff'] },
  { id: 'aqua', name: 'Poolside', colors: ['#1355ae', '#16c3e5', '#feffb2'] },
  { id: 'matcha', name: 'Matcha', colors: ['#2c4138', '#9da977', '#fff7cd'] },
];
if (localTest) {
  for (let i = scenes.length - 1; i >= 0; i--) if (scenes[i].photo) scenes.splice(i, 1);
}
export const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));

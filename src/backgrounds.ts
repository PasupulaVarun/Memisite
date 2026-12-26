export interface Scene {
  id: string;
  name: string;
  photo?: string;
  colors?: string[];
}

export const scenes: Scene[] = [
  { id: 'blur', name: 'Soft blur' },
  { id: 'studio', name: 'Studio', colors: ['#111914', '#819b50'] },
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
];
export const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));

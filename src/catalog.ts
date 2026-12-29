import { localTest } from './localTest';
import { cues, type Cue } from '../reactionEngine';
import { originals } from './originals';

export const sounds = {
  laugh: ['Cartoon laugh', 'Cartoon_Laugh.ogg', 'JohnsonBrandEditing · CC0'],
  gasp: ['Crowd gasp', 'Ohhh_ahhh.ogg', 'starlite · Public domain'],
  boom: ['Dramatic boom', 'Explosion_10.ogg', 'tcpp · Public domain'],
  applause: ['Applause', 'Sound_Effects_-_Applause_after_a_concert.ogg', 'Amada44 · CC0'],
  evil: ['Evil laugh', 'Evil_laugh.ogg', 'Freesound · CC0'],
} as const;
export type Sound = keyof typeof sounds;
export type Format = 'Image' | 'GIF' | 'Video' | 'Sound';
export interface Meme {
  id: string;
  name: string;
  type: Format;
  cue: Cue;
  sound: Sound;
  tags: string;
  poster: string;
  loop?: string;
  credit?: string;
  commons?: string;
}
const cdn = '/clips/';
const image = (id: string, name: string, cue: Cue, sound: Sound, tags: string): Meme => ({
  id,
  name,
  type: 'Image',
  cue,
  sound,
  tags,
  poster: cdn + id + '.jpg',
});
// Imgflip serves its animated GIF templates as silent MP4 loops. Only use reviewed IDs.
const loop = (
  id: string,
  name: string,
  cue: Cue,
  sound: Sound,
  tags: string,
  type: Format = 'GIF',
): Meme => ({
  id,
  name,
  type,
  cue,
  sound,
  tags,
  poster: cdn + id + '.jpg',
  loop: cdn + id + '.mp4',
});

const classics: Meme[] = [
  image('1ur9b0', 'Distracted Boyfriend', 'turn', 'gasp', 'look back couple street'),
  loop('8gg6cb', 'Confused Monkey', 'brow', 'gasp', 'brain what huh'),
  image('7bk2', 'Success Kid', 'like', 'applause', 'fist win yes'),
  loop('4qbbg8', 'Screaming Marmot', 'surprise', 'boom', 'scream yelling beaver dramatic mountains', 'Video'),
  image('23ls', 'Disaster Girl', 'wink', 'evil', 'fire chaos burn'),
  image('oqii0', 'Confused Nick Young', 'tilt', 'laugh', 'question marks huh'),
  loop('7za4ve', 'Happy Cat', 'smile', 'laugh', 'happy happy jumping dance'),
  image('3mnrho', 'Disappointed Cricket Fan', 'wave', 'boom', 'pakistan india sports bruh'),
  image('s71u5', 'Crying Cat', 'pout', 'gasp', 'sad tears kitten'),
  loop('4qcood', 'Confused Math Lady', 'tilt', 'boom', 'thinking equations calculate', 'Video'),
  image('4t0m5', 'Doge', 'turn', 'gasp', 'shiba inu dog wow'),
  loop('4bd1a0', 'Typing Cat', 'wave', 'laugh', 'keyboard cat work laptop'),
  image('1h7in3', 'Roll Safe', 'wink', 'evil', 'think smart clever tapping brain'),
  loop('4tfpox', 'Shocked Cat', 'surprise', 'boom', 'blue eyes stare'),
  image('1g8my4', 'Two Buttons', 'brow', 'gasp', 'choice panic decisions'),
  image('8d317n', 'Absolute Cinema', 'love', 'applause', 'movie masterpiece cinema peak'),
  image('2kbn1e', 'Surprised Pikachu', 'surprise', 'gasp', 'shocked unexpected'),
  image('1bgw', 'Suspicious Fry', 'tilt', 'boom', 'futurama skeptical squint'),
  image('1w7ygt', 'Inhaling Seagull', 'surprise', 'boom', 'bird screaming shout'),
  image('2ybua0', 'Fancy vs Casual', 'like', 'applause', 'tuxedo pooh classy'),
  image('26jxvz', 'Gru’s Plan', 'wink', 'evil', 'planning fail presentation'),
  image('261o3j', 'Running Away Balloon', 'pout', 'gasp', 'almost missed'),
  image('5c7lwq', 'Right? Right?', 'brow', 'gasp', 'anakin padme four panels'),
  image('1c1uej', 'Waiting Alone', 'pout', 'gasp', 'sad pablo lonely'),
  image('2odckz', 'Marked Safe', 'like', 'applause', 'survived check'),
  image('1otk96', 'Mocking SpongeBob', 'tilt', 'laugh', 'sarcasm mocking'),
  image('72epa9', 'Zero Days Without', 'turn', 'boom', 'simpsons counter lenny reset'),
  image('1b42wl', 'Bike Fall', 'down', 'laugh', 'blame cycle'),
  image('145qvv', 'Squidward at the Window', 'turn', 'gasp', 'looking outside missed'),
  image('1wz1x', 'Missing Trophy', 'pout', 'boom', 'if i had one'),
  image('gtj5t', 'You Get One', 'wave', 'applause', 'oprah gifts everybody'),
  image('2za3u1', 'Same Picture', 'brow', 'laugh', 'office identical corporate'),
  image('64sz4u', 'Megamind Peeking', 'brow', 'gasp', 'curious look'),
  image('4pn1an', 'They Don’t Know', 'turn', 'laugh', 'corner party alone'),
  image('19vcz0', 'Best I Can Do', 'wink', 'laugh', 'pawn shop deal'),
  image('8tw3vb', 'Bell Curve', 'tilt', 'boom', 'math midwit chart'),
  image('29v4rt', 'Friendship Ended', 'peace', 'boom', 'friends new best'),
  image('38el31', 'Clown Makeup', 'smile', 'laugh', 'oops process stages'),
  image('3eqjd8', 'Triple Point', 'wave', 'gasp', 'spider man pointing three'),
  image('5v6gwj', 'Two Guys on a Bus', 'turn', 'applause', 'perspective view happy sad'),
  image('1e7ql7', 'Evil Kermit', 'wink', 'evil', 'temptation dark side'),
  image('3i7p', 'Imagination', 'wave', 'applause', 'spongebob rainbow'),
  image('33e92f', 'Three Dragons', 'smile', 'laugh', 'silly third friend'),
  image('58eyvu', 'Where Monkey?', 'brow', 'gasp', 'ape missing waiting'),
  image('1yz6z4', 'Types of Headaches', 'tilt', 'boom', 'pain stress exam'),
  image('2reqtg', 'Flex Tape', 'fist', 'boom', 'quick fix bugs'),
  image('4acd7j', 'Laughing Leo', 'smile', 'laugh', 'leonardo dicaprio'),
  image('1nck6k', 'Sleeping Shaq', 'surprise', 'boom', 'waking up eyes basketball'),
  image('3qqcim', 'Panik Kalm Panik', 'surprise', 'gasp', 'panic calm'),
  image('1tkjq9', 'Pointing at Each Other', 'point', 'laugh', 'spider man twins'),
  image('27qxmb', 'Something of a Scientist', 'wink', 'laugh', 'science lab genius'),
  image('3vfrmx', 'Behind You', 'turn', 'boom', 'aj styles undertaker'),
  image('2eeunw', 'Mask Reveal', 'brow', 'gasp', 'detective scooby mystery'),
  image('176h0h', 'Say the Line', 'wave', 'applause', 'bart simpsons class'),
  image('5o32tt', 'We Are Not the Same', 'wink', 'evil', 'gus fring suit comparison'),
  image('5youx3', 'When My Opponent Is', 'pout', 'boom', 'competition versus'),
  image('54d9lj', 'Two Paths', 'turn', 'gasp', 'crossroads choice'),
  image('9sw43', 'None of My Business', 'turn', 'laugh', 'kermit tea'),
  image('hlmst', 'Captain Now', 'like', 'boom', 'look at me leader'),
  image('21tqf4', 'Scroll of Truth', 'brow', 'gasp', 'revelation discovery'),
  image('8k0sa', 'Wise Yoda', 'tilt', 'laugh', 'wisdom star wars'),
  image('26hg', 'Yo Dawg', 'smile', 'laugh', 'xzibit recursion'),
  image('2896ro', 'American Chopper', 'surprise', 'boom', 'argument debate'),
  image('3oevdk', 'Once Again Asking', 'wave', 'laugh', 'bernie request help'),
  image('4p3h78', 'Pop Cat', 'surprise', 'gasp', 'mouth open popcat'),
  image('3u04h5', 'Thumbs Up Cat', 'like', 'applause', 'approved okay crying'),
  image('7h6g4', 'Side-Eye Chloe', 'turn', 'gasp', 'suspicious side eye'),
  image('8p0a', 'Grumpy Cat', 'pout', 'boom', 'no annoyed'),
  image('2i1zwr', 'Polite Cat', 'smile', 'laugh', 'happy smile cute'),
  image('3ho6l0', 'Loading Cat', 'tilt', 'gasp', 'buffering waiting confused'),
  image('86vlk', 'Awkward Seal', 'brow', 'laugh', 'oops sealion'),
  image('1bip', 'Bad Luck Brian', 'smile', 'laugh', 'school yearbook'),
  loop('51g8j3', 'Talking to a Wall', 'wave', 'laugh', 'brick nobody listens', 'Video'),
  image('2q8o3q', 'Brahmanandam', 'surprise', 'gasp', 'telugu comedy brahmi india'),
  image('7h5jh9', 'Bombastic Side Eye', 'turn', 'boom', 'suspicious kid'),
  image('3bce1n', 'Staring Hamster', 'brow', 'gasp', 'stare awkward'),
  image('2fm6x', 'Still Waiting', 'pout', 'boom', 'skeleton bench bored'),
  image('345v97', 'Woman Yelling at Cat', 'surprise', 'gasp', 'smudge salad argument'),
  image('5ni1a', 'Shocked Dog', 'tilt', 'gasp', 'surprised blankie'),
  image('372syy', 'Stonks', 'like', 'applause', 'numbers up chart'),
  image('34y5', 'Angry Baby', 'surprise', 'boom', 'anger yell'),
  image('2ucx49', 'Banana Cat', 'peace', 'laugh', 'fruit kitty'),
  image('707bul', 'Suspicious Dog', 'turn', 'gasp', 'side eye car'),
  image('22bdq6', 'Left Exit', 'turn', 'boom', 'car turn highway exit ramp'),
  image('7e296s', 'Big Eyes', 'brow', 'gasp', 'wide eyes cat'),
  image('3iqf8o', 'Waffle Cat', 'smile', 'laugh', 'breakfast food'),
  image('2v9onc', 'Hera Pheri', 'wave', 'laugh', 'hindi comedy india'),
  image('79tcop', 'Wait, What?', 'surprise', 'boom', 'shocked guy'),
  image('28j0te', 'Epic Handshake', 'peace', 'applause', 'friends handshake agreement'),
  image('94ww3', 'Screaming Cat', 'surprise', 'gasp', 'scared fur'),
  image('8ezowm', 'Unimpressed Kid', 'pout', 'laugh', 'whatever bored'),
  image('2oo7h0', 'Domino Effect', 'like', 'boom', 'dominoes consequence'),
  image('30lnga', 'Shocked Hamster', 'surprise', 'gasp', 'wow mouse'),
  image('26hb', 'Skeptical Baby', 'brow', 'laugh', 'seriously kid'),
  image('br1q2', 'Sad Dog', 'pout', 'gasp', 'bulldog sofa'),
  image('9tfntu', 'Jersey', 'like', 'applause', 'nani telugu cricket india'),
  image('1agnf', 'Surprise Kitty', 'surprise', 'gasp', 'shocked cat'),
  image('3lmzyx', 'Draw 25', 'wave', 'laugh', 'cards deck'),
  image('45jjob', 'Skittles', 'brow', 'gasp', 'big eyes cat'),
  image('7xe2a5', 'Butterfly Dog', 'peace', 'applause', 'doggo outside'),
  image('cso0v', 'Crying Hamster', 'pout', 'gasp', 'facepalm sad'),
  image('brsab', 'Keyboard Nap', 'tilt', 'laugh', 'tired cat work'),
  image('1jwhww', 'Expanding Brain', 'wink', 'boom', 'genius galaxy brain'),
  image('54hjww', 'Trade Offer', 'wink', 'evil', 'i receive you receive'),
  image('24y43o', 'Change My Mind', 'wave', 'laugh', 'debate sign'),
  image('2hgfw', 'Stunned Cat', 'brow', 'gasp', 'shocked kitten'),
  image('90lsp', 'Dramatic Chipmunk', 'turn', 'boom', 'prairie dog zoom'),
  image('1cf8by', 'Hide the Pain Harold', 'smile', 'laugh', 'awkward forced smile'),
  image('30b1gx', 'Drake Hotline Bling', 'like', 'applause', 'no yes choice preference'),
  image('2gnnjh', 'Side-Eye Monkey', 'turn', 'gasp', 'monkey puppet awkward look'),
  image('4s84fb', 'Shocked Shaq', 'surprise', 'boom', 'basketball shaq'),
  image('wxica', 'This Is Fine', 'smile', 'evil', 'dog fire burning room'),
  image('2xscjb', 'You Guys Are Getting Paid?', 'brow', 'gasp', 'we are the millers'),
  image('1bij', 'One Does Not Simply', 'wink', 'laugh', 'boromir lord of the rings'),
  image('1itoun', 'Conspiracy Board', 'tilt', 'boom', 'charlie red string pepe silvia'),
  image('3si4', 'Take My Money', 'wave', 'applause', 'shut up fry'),
  image('vqo9n', 'Confused Travolta', 'turn', 'gasp', 'where search confused'),
  image('26ae', 'Ermahgerd', 'surprise', 'laugh', 'books berks'),
  image('m78d', 'Boardroom Meeting', 'wave', 'boom', 'boss suggestion office'),
  image('1bhf', 'First World Problems', 'pout', 'gasp', 'cry sad'),
  image('1o00in', 'Is This a Pigeon?', 'brow', 'laugh', 'butterfly anime'),
  image('26am', 'Ancient Aliens', 'tilt', 'boom', 'history explanation'),
  image('1bio', 'Awkward Penguin', 'pout', 'gasp', 'socially awkward awesome'),
  image('6gwau', 'Crying Jordan', 'pout', 'gasp', 'michael basketball loss'),
  image('8c9dbh', 'Dude With a Sign', 'wave', 'applause', 'cardboard protest'),
  image('21ajtl', 'Mr. Bean Waiting', 'turn', 'laugh', 'impatient grass'),
  image('1ihzfe', 'Everywhere', 'wave', 'gasp', 'buzz everywhere'),
  image('1bhw', 'Grandma Finds the Internet', 'brow', 'gasp', 'online computer laptop'),
  image('2p4sv0', 'Suffering From Success', 'like', 'boom', 'dj khaled sad'),
  image('16zox', 'Pauly D in Shock', 'surprise', 'gasp', 'jersey shore'),
  image('5lc1pb', 'Never Give Up', 'like', 'applause', 'diamond mine dig'),
  image('20nxv5', 'Overly Attached Girlfriend', 'smile', 'evil', 'staring wide eyes'),
  loop('3e0bpx', 'Doge Dance', 'peace', 'applause', 'shiba dancing dog'),
  image('18ps27', 'Harold Approves', 'like', 'applause', 'thumbs up laptop'),
  image('43a45p', 'Buff Doge vs. Cheems', 'like', 'boom', 'dog weak strong'),
  image('1xon97', 'Checking My Balance', 'turn', 'gasp', 'side eye baby twin'),
  loop('8p4u8c', 'Laughing Cat', 'smile', 'laugh', 'point lol kitty'),
  image('u0pf0', 'Instant Regret', 'pout', 'boom', 'disappointed face'),
  image('1c81c1', 'Doing the Math', 'tilt', 'gasp', 'math lady confusing equations'),
  image('7e44v0', 'Big Man Now', 'wink', 'laugh', 'india hindi comedy dhoni'),
  loop('884kw8', 'Cat Jam', 'smile', 'laugh', 'vibing cat fire house', 'Video'),
  {
    id: 'grumpy',
    name: 'Not Today',
    cue: 'pout',
    type: 'Image',
    poster: '/media/grumpy.jpg',
    sound: 'boom',
    tags: 'disgusted cat',
    credit: 'MBaikovets · CC0',
    commons: 'Disgusted_cat.jpg',
  },
  {
    id: 'pats',
    name: 'Head Pats',
    cue: 'like',
    type: 'GIF',
    poster: '/media/pats.gif',
    sound: 'applause',
    tags: 'petting dog',
    credit: 'Joshnniuq',
    commons: 'Petting_dog.gif',
  },
  {
    id: 'kitten',
    name: 'On My Way',
    cue: 'peace',
    type: 'GIF',
    poster: 'https://upload.wikimedia.org/wikipedia/commons/e/e5/Stray-kitten.gif',
    sound: 'laugh',
    tags: 'running stray kitten',
    credit: '些細な日常',
    commons: 'Stray-kitten.gif',
  },
  {
    id: 'garden',
    name: 'Caught Outside',
    cue: 'turn',
    type: 'GIF',
    poster: 'https://upload.wikimedia.org/wikipedia/commons/8/81/Cat_funny_gif.gif',
    sound: 'gasp',
    tags: 'garden funny cat',
    credit: 'Amrutha Unni',
    commons: 'Cat_funny_gif.gif',
  },
];

export const featuredMemes = [
  'campus-01', 'animals-02', 'clay-06', 'animals-14', 'campus-04',
  'clay-10', 'campus-21', 'animals-05', 'clay-15', 'animals-20',
].map(id => originals.find(item => item.id === id)!);
export const visuals = [...classics, ...originals];
export const soundCards: Meme[] = (Object.keys(sounds) as Sound[]).map((sound) => {
  const [name, commons, credit] = sounds[sound];
  const paired = visuals.find((item) => item.sound === sound)!;
  return {
    id: sound,
    name,
    type: 'Sound',
    cue: paired.cue,
    poster: paired.poster,
    sound,
    tags: 'effect audio',
    commons,
    credit,
  };
});
const existing = localTest
  ? [...classics.filter(m => m.poster.startsWith('/media/')), ...soundCards.map(m => ({
      ...m, poster: originals.find(item => item.cue === m.cue)!.poster,
    }))]
  : [...classics, ...soundCards];
export const catalog: Meme[] = [];
for (let i = 0; i < Math.max(existing.length, originals.length); i++) {
  if (existing[i]) catalog.push(existing[i]);
  if (originals[i]) catalog.push(originals[i]);
}
export const byId = new Map(catalog.map((item) => [item.id, item]));
export const defaultPicks: Record<Cue, string> = {
  smile: '7za4ve',
  surprise: '4qbbg8',
  brow: '8gg6cb',
  wink: '1h7in3',
  tilt: '4qcood',
  turn: '4t0m5',
  pout: 's71u5',
  like: '7bk2',
  wave: '4bd1a0',
  peace: '28j0te',
  fist: '2reqtg',
  down: '1b42wl',
  point: '1tkjq9',
  love: '8d317n',
};
if (localTest) {
  for (const cue of Object.keys(defaultPicks) as Cue[]) {
    defaultPicks[cue] = originals.find(m => m.cue === cue && m.poster.endsWith('.webp'))!.id;
  }
}
export function isShared(id: unknown): id is string {
  return typeof id === 'string' && /^shared-[a-f0-9]{32}$/.test(id);
}
export function findMemes(query: string, type: Format | 'All', saved?: Set<string>, source: Meme[] = catalog) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return source.filter((item) => {
    if (saved && !saved.has(item.id)) return false;
    if (type !== 'All' && type !== item.type) return false;
    const keywords = [item.name, cues[item.cue], item.tags, item.type].join(' ').toLowerCase();
    return words.every((word) => keywords.includes(word));
  });
}

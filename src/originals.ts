import type { Cue } from '../reactionEngine';
import type { Meme, Sound } from './catalog';
import cards from './punchlines.json';

type Shot = [name: string, cue: Cue, sound: Sound, tags: string];

// Numbers match the permanent asset paths and saved creation IDs. Append only.
const animals: Shot[] = [
  ['Who Told the Cat?', 'surprise', 'gasp', 'orange cat shock secret'],
  ['That Look', 'turn', 'evil', 'dog side eye suspicious'],
  ['Indoor Voice', 'surprise', 'boom', 'screaming cockatoo bird shout'],
  ['Above It All', 'tilt', 'evil', 'llama smug mountain'],
  ['Panda on Monday', 'pout', 'gasp', 'sleepy tired desk work'],
  ['Do Not Disturb', 'peace', 'applause', 'capybara zen orange calm bath'],
  ['Wide Awake at 3 AM', 'brow', 'gasp', 'owl night stare'],
  ['Caught Snacking', 'turn', 'gasp', 'raccoon snack midnight trash'],
  ['Quokka on Holiday', 'smile', 'laugh', 'beach vacation happy'],
  ['Husky Solo', 'surprise', 'boom', 'singing howl dog concert'],
  ['Still Waiting', 'pout', 'gasp', 'rain frog umbrella leaf lonely'],
  ['Fan on Full Speed', 'tilt', 'laugh', 'white cat wind dramatic'],
  ['Heard That Joke', 'smile', 'laugh', 'laughing donkey teeth'],
  ['Otter Disbelief', 'brow', 'gasp', 'hands cheeks wow'],
  ['Five More Minutes', 'fist', 'boom', 'chihuahua blanket sleepy angry dog'],
  ['Saving Some for Later', 'pout', 'laugh', 'hamster cheeks food full'],
  ['Meeting Denied', 'down', 'boom', 'penguin boss office no'],
  ['Under Investigation', 'wink', 'evil', 'black cat judging suspicious glare'],
  ['Just Checking In', 'wave', 'laugh', 'giraffe peeking hello'],
  ['Seal of Approval', 'like', 'applause', 'seal clap good job well done'],
  ['Read That Again', 'tilt', 'gasp', 'golden retriever dog glasses teacher'],
  ['Duck Has Complaints', 'point', 'boom', 'wet duckling angry rain'],
  ['Red Panda Bliss', 'love', 'applause', 'cute paws happiness'],
  ['Brain Reboot', 'brow', 'gasp', 'chimp monkey thinking forehead confused'],
  ['Cat Saw the Results', 'surprise', 'boom', 'tuxedo cat laptop exam grades'],
];

const campus: Shot[] = [
  ['Deadline in One Minute', 'brow', 'boom', 'laptop panic code submission assignment'],
  ['Knew It All Along', 'wink', 'evil', 'glasses genius clever plan'],
  ['Learning by Osmosis', 'pout', 'laugh', 'books sleep study exam'],
  ['Class Cancelled', 'fist', 'applause', 'holiday celebration win'],
  ['Lab Went Well', 'surprise', 'boom', 'electronics circuit smoke engineering'],
  ['Locked In', 'fist', 'boom', 'focus headphones music gaming'],
  ['Calculus Strikes Again', 'pout', 'gasp', 'math homework crying exam'],
  ['Front Bench Comedy', 'smile', 'laugh', 'laugh class joke friends'],
  ['Actually, Sir', 'point', 'evil', 'correction professor question finger'],
  ['Group Call Again?', 'turn', 'gasp', 'phone ignoring notification'],
  ['Hostel Dinner', 'peace', 'laugh', 'noodles ramen midnight hungry'],
  ['Hackathon Winner', 'like', 'applause', 'gold trophy first prize coding'],
  ['Ping Spike', 'surprise', 'boom', 'game lag controller gamer'],
  ['Forgot to Save', 'down', 'gasp', 'facepalm mistake fail assignment'],
  ['Viva Examiner', 'tilt', 'boom', 'professor glasses teacher suspicious lab'],
  ['Last Exam Done', 'peace', 'applause', 'vacation music freedom headphones'],
  ['Late for Attendance', 'wave', 'boom', 'clock running class morning'],
  ['Chai Break', 'love', 'applause', 'tea calm peace canteen'],
  ['All Night Debugging', 'down', 'boom', 'sleepy dark circles code laptop bug'],
  ['One Missing Semicolon', 'brow', 'gasp', 'magnifier search code bug mystery'],
  ['Totally Prepared', 'like', 'laugh', 'fake thumbs nervous sweat viva'],
  ['Lost It in Class', 'smile', 'laugh', 'friends laughing joke'],
  ['Free Pizza Alert', 'love', 'applause', 'food hungry heart star eyes'],
  ['Request Rejected', 'down', 'boom', 'thumbs disapprove denied no'],
  ['Degree Unlocked', 'wink', 'applause', 'graduation cap sunglasses college pass'],
];

const clay: Shot[] = [
  ['Sweating Bricks', 'brow', 'gasp', 'nervous blue cube stress'],
  ['Evil Avocado', 'wink', 'evil', 'sneaky plan fruit'],
  ['Having a Meltdown', 'pout', 'gasp', 'ice cream tears summer heat'],
  ['Snooze That', 'fist', 'boom', 'alarm clock morning angry'],
  ['Purple Giggles', 'smile', 'laugh', 'blob funny laughter'],
  ['Too Cool to Care', 'peace', 'applause', 'cactus sunglasses chill'],
  ['Jump Scare Toast', 'surprise', 'boom', 'toaster bread breakfast'],
  ['Absolutely Fried', 'pout', 'gasp', 'egg tired done'],
  ['Coffee Needs Coffee', 'down', 'gasp', 'tired caffeine no sleep'],
  ['Debugging Duck', 'surprise', 'boom', 'fire rubber duck code chaos'],
  ['Banana Cat Judges', 'turn', 'evil', 'fruit side eye kitten'],
  ['Tomato Victory', 'like', 'applause', 'jump cheer happy red'],
  ['Alien Playlist', 'love', 'applause', 'headphones music space'],
  ['King Potato', 'wink', 'evil', 'crown royal scheming'],
  ['Mirror Check', 'tilt', 'gasp', 'marshmallow reflection shock'],
  ['System Error', 'surprise', 'boom', 'desktop computer pc crash blue screen'],
  ['Shy Mushroom', 'love', 'laugh', 'blushing cute bashful'],
  ['Sour Look', 'turn', 'evil', 'lemon suspicious fruit'],
  ['Onion Has Feelings', 'pout', 'gasp', 'cry tears sad food'],
  ['Last Straw', 'down', 'boom', 'pencil break snap exam'],
  ['Broccoli Power', 'fist', 'boom', 'green muscles workout gym strong'],
  ['Planet Party', 'wave', 'applause', 'saturn smile galaxy orbit'],
  ['Over It', 'tilt', 'laugh', 'pizza eye roll sarcasm'],
  ['Storm Warning', 'point', 'boom', 'cloud angry thunder lightning rain'],
  ['Moon Clocked Out', 'peace', 'laugh', 'goodnight sleepy nap night'],
];

function pack(name: string, shots: Shot[]): Meme[] {
  return shots.map(([title, cue, sound, tags], i) => {
    const number = String(i + 1).padStart(2, '0');
    return {
      id: name + '-' + number, name: title, cue, sound, type: 'Image',
      poster: '/media/' + name + '/' + number + '.webp',
      tags: 'original ' + name + ' ' + tags, credit: 'Memisite',
    };
  });
}

const strips: Meme[] = cards.map(([id, name, cue, sound, icon, setup, punch, tags, motion]) => ({
  id: 'card-' + id, name, cue: cue as Cue, sound: sound as Sound,
  type: motion ? 'Video' : 'Image',
  poster: '/media/cards/' + id + '.svg',
  loop: motion ? '/media/loops/' + id + '.mp4' : undefined,
  tags: ['original caption', icon.replaceAll('-', ' '), setup, punch, tags].join(' '),
  credit: 'Memisite',
}));

// Mix packs so the first page exposes every style, including local loops.
function interleave(...packs: Meme[][]): Meme[] {
  const result: Meme[] = [];
  const count = Math.max(...packs.map(items => items.length));
  for (let i = 0; i < count; i++) {
    for (const items of packs) if (items[i]) result.push(items[i]);
  }
  return result;
}
const shots = interleave(pack('campus', campus), pack('animals', animals), pack('clay', clay));
export const originals = interleave(shots, strips);

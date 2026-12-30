import { cues } from '../reactionEngine';
import type { Meme, Format } from './catalog';

// Curated term families deliberately stay local and keep different language tags separate.
const families = [
  'coding code programming debug debugging developer compiler compile compiled errors error bug bugs programmer software git javascript python tech',
  'college campus university school class student students semester btech engineering',
  'exams exam tests test results marks viva papers paper syllabus finals midterms grades చదువు పరీక్ష परीक्षा',
  'assignments assignment study studying homework submission deadline record project',
  'hostel dorm dormitory roommates roomies mess',
  'food snacks eating hungry dinner lunch breakfast noodles ramen',
  'works success passes passed compiled working win',
  'fail failed broken errors bugs error crash',
  'movie movies film cinema films tellywood tollywood bollywood',
  'laugh lol funny laughing laughter lmao happy smile giggles comedy నవ్వు हंसी',
  'shocked surprised surprise shock wow gasp disbelief',
  'confusion confused confusing puzzled why huh',
  'dog puppy dogs doggo',
  'cat kitten cats kitty',
  'sleep sleepy tired exhausted nap snooze',
  'gaming game games gamer',
  'telugu తెలుగు',
  'hindi हिंदी हिन्दी',
  'tamil தமிழ்',
  'video videos clip clips',
  'gif gifs',
  'photo photos image images picture pictures',
  'audio sound sounds sfx',
  'cheer celebrate party celebration victory win',
];
const aliases = new Map<string, Set<string>>();
for (const family of families) {
  const terms = family.split(' ');
  for (const term of terms) aliases.set(term, new Set([...(aliases.get(term) ?? []), ...terms]));
}
const stop = new Set(
  'a the i my me when and with for of about meme memes that this is on an to in show find give reaction reactions please it'.split(
    ' ',
  ),
);
const clean = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Mark}\p{Number}]+/gu, ' ')
    .trim();
function tokens(s: string) {
  return clean(s).split(' ').filter(Boolean);
}
// Limited to one insertion, deletion, substitution or adjacent transposition.
export function nearby(a: string, b: string) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1 || !/^[a-z]+$/.test(a)) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
const cache = new WeakMap<Meme, ReturnType<typeof index>>();
function index(item: Meme) {
  const title = clean(item.name),
    words = tokens([item.name, item.tags, cues[item.cue], item.type].join(' '));
  return { title, words: new Set(words), all: words.join(' ') };
}
const topics = {
  'Meme Mix': 'mix',
  'College life':
    'college campus class exam hostel viva assignment study lab attendance teacher lecture homework project syllabus classmate semester university',
  Tech: 'coding code debug debugging developer github laptop computer tech git software coding bugs engineer programmer compiled',
  Animals: 'cat dog shiba animals bird panda',
  Cinema: 'movie cinema film',
  Telugu: 'telugu తెలుగు',
  Hindi: 'hindi हिंदी',
  Reactions: 'surprise shock laugh lol funny wink smile eyebrow sideways pout applause confused',
};
export const categories = Object.keys(topics) as (keyof typeof topics)[];
export type Category = keyof typeof topics | 'All';
export function searchMedia(
  source: Meme[],
  query: string,
  type: Format | 'All',
  saved?: Set<string>,
  category: Category = 'All',
) {
  if (!query.trim() && type === 'All' && !saved && category === 'All') return source.slice();
  const phrase = clean(query),
    raw = tokens(query),
    meaningful = raw.filter((t) => !stop.has(t));
  const terms = [...new Set(meaningful.length ? meaningful : raw)].slice(0, 24);
  const topic = category === 'All' ? null : topics[category].split(' ');
  const ranked: { item: Meme; score: number }[] = [];
  for (const item of source) {
    if ((saved && !saved.has(item.id)) || (type !== 'All' && type !== item.type)) continue;
    let data = cache.get(item);
    if (!data) {
      data = index(item);
      cache.set(item, data);
    }
    const { title, words, all } = data;
    if (topic && !topic.some((t) => words.has(t))) continue;
    let score = !phrase
      ? 0
      : title === phrase
        ? 200
        : title.includes(phrase)
          ? 70
          : all.includes(phrase)
            ? 24
            : 0;
    let matches = true;
    for (const term of terms) {
      if (words.has(term)) score += title.includes(term) ? 22 : 15;
      else if (all.includes(term)) score += 10;
      else if (aliases.has(term) && [...aliases.get(term)!].some((t) => words.has(t))) score += 5;
      else if (term.length >= 5 && [...words].some((w) => nearby(term, w))) score += 2;
      else {
        matches = false;
        break;
      }
    }
    if (matches) ranked.push({ item, score });
  }
  return ranked.sort((a, b) => b.score - a.score).map((x) => x.item);
}

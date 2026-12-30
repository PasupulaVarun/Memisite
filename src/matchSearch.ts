import { mixes, type Mix } from './mixes';

// Sparse TF-IDF vectors. Compute once, when a user first searches. No remote queries.
const ignored = new Set('a i my he she we your you our in on for of an and the at with me just when it to is a that this as got get was am are so did want like give show find about meme memes mix original tomorrow yesterday today gone here now really out only from into'.split(' '));
const families = [
  'exams exam test tests quiz midterm midterms paper finals final marks grades gpa marksheet results viva',
  'college campus university school student students lecture class professor teacher sir lab',
  'homework project assignment submission deadline submit study studied studying revision revise',
  'code coding compile compiled compiles programmer programming build software developer dev python java js',
  'debugging debug error errors fail failed crash crashes broken bug bugs exception fix glitch',
  'passes pass passed passing works worked success successful win won winning victory',
  'sleep sleepy sleeping tired exhausted nap monday bed snooze yawning',
  'lunch breakfast dinner canteen snacks snack hungry hunger eating eat hostel food mess',
  'internet wifi wi network signal lag ping offline connection disconnected',
  'chat chatroom message messages texts texting group whatsapp dm',
  'friend friends roommate bro squad bestie buddy mates',
  'smile smiling happy excited funny laughing laughter hilarious laugh lol lmao నవ్వు',
  'confused confusing confusion puzzled lost questions doubt huh why',
  'shock shocked surprise surprised unexpected wow unbelievable',
  'party celebration celebrate weekend holiday holidays vacation break cancelled canceled',
  'angry mad frustrated rage annoyed frustration',
  'sad pout cry crying disappointed upset regret',
  'pet pets kitty kitten cat puppy dog puppies dogs cats',
  'gaming game games gamer match controller',
  'telugu తెలుగు', 'hindi हिंदी हिन्दी', 'film films cinema theater movie movies',
];
const concepts = new Map<string,string[]>();
families.forEach((list,i)=>list.split(' ').forEach(w=>concepts.set(w,[...(concepts.get(w)??[]),'@'+i])));

function vector(text:string) {
  const values = new Map<string,number>();
  const terms = text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  for (const w of terms) {
    if (ignored.has(w)) continue;
    values.set(w,1);
    for (const key of concepts.get(w) ?? []) values.set(key,.85);
  }
  return values;
}
function buildIndex() {
  const index = mixes.map(item=>({
    item, words:vector(item.name+' '+item.tags), context:vector(item.tags), title:vector(item.setup), size:0,
  }));
  const counts = new Map<string,number>();
  for (const {words} of index) for (const w of words.keys()) counts.set(w,(counts.get(w)??0)+1);
  function scale(words:Map<string,number>) {
    let length = 0;
    for (const [word,value] of words) {
      const df = counts.get(word);
      const weight = df ? value*(1+Math.log((index.length+1)/(df+1))) : 0;
      words.set(word,weight);
      length+=weight*weight;
    }
    return Math.sqrt(length)||1;
  }
  for (const d of index) d.size=scale(d.words);
  return {index,scale};
}
let cache: ReturnType<typeof buildIndex> | undefined;
export function matchText(query:string): Mix[] {
  const {index,scale} = cache ??= buildIndex();
  const text=query.slice(0,160).toLowerCase().trim();
  const words=vector(text);
  const length=scale(words);
  const ranked = index.map(({item,words:doc,title,context,size})=>{
    let dot=0;
    for (const [word,n] of words) dot+=n*(doc.get(word)??0);
    let bonus = 0;
    if (dot>0) {
      const setup=item.setup.toLowerCase();
      if (setup===text) bonus=1;
      else if (text.length>3 && setup.includes(text)) bonus=.32;
      for (const word of words.keys()) {
        if (context.has(word)) bonus+=word.startsWith('@') ? .12 : .075;
        if (title.has(word)) bonus+=word.startsWith('@') ? .06 : .08;
      }
    }
    return {item, score:dot/(length*size)+bonus};
  }).filter(d=>d.score>0).sort((a,b)=>b.score-a.score);
  // Show a range of situations before offering alternate punchlines.
  const seen=new Set<string>(), first: Mix[]=[], rest: Mix[]=[];
  const threshold=(ranked[0]?.score ?? 0)*.45;
  for (const {item,score} of ranked) {
    if (score<threshold) break;
    (seen.has(item.setup)?rest:first).push(item);
    seen.add(item.setup);
  }
  return [...first,...rest];
}

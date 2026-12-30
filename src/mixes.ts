import { cueIds, cues, type Cue } from '../reactionEngine';
import type { Meme, Sound } from './catalog';
import packs from './mixes.json';

const sounds: Record<Cue,Sound> = {
  smile:'laugh', surprise:'gasp', brow:'gasp', wink:'evil', tilt:'laugh', turn:'gasp', pout:'gasp',
  like:'applause', wave:'applause', peace:'laugh', fist:'boom', point:'boom', down:'boom', love:'applause',
};
export interface Mix extends Meme { topic: string; setup: string; reply: string; pack: string }
export const mixes: Mix[] = [];
export const themes = [...new Set(packs.map(p => p.topic))];
export const pools = new Map(cueIds.map(cue => [cue, [] as Mix[]]));

// Keep stable IDs for favorites and project sources. Spread packs across every page.
for (let n=0; n<36; n++) {
  for (let k=0; k<packs.length; k++) {
    const index = ((k%14)*4 + Math.floor(k/14) + n*5)%packs.length;
    const p = packs[index];
    const cue = p.cue as Cue;
    const a = (n+index)%6, b = (Math.floor(n/6)+index*5+a)%6;
    const setup = p.setups[a], reply = p.replies[b];
    const id = 'mix-'+p.key+'-'+a+b;
    const item: Mix = {
      id, setup, reply, cue, pack:p.key, topic:p.topic, type:'Image', credit:'Memisite',
      name:setup+' — '+reply, sound:sounds[cue], poster:'/media/mix/'+id+'.svg',
      tags:'mix original '+p.topic+' '+p.tags+' '+cues[cue],
    };
    mixes.push(item);
    pools.get(cue)!.push(item);
  }
}

// One shuffle bag per signal. Keep the detected cue even when the topic is unavailable.
export class MixDeck {
  private bags = new Map<string,Mix[]>();
  private last = new Map<string,Mix>();
  constructor(private random = Math.random) {}
  next(cue?: Cue, theme = 'All') {
    const key=(cue ?? '*')+'|'+theme;
    const previous=this.last.get(key);
    let bag=this.bags.get(key);
    if (!bag?.length) {
      const pool = cue ? pools.get(cue)! : mixes;
      const filtered=theme==='All' ? pool : pool.filter(m=>m.topic===theme);
      bag=[...(filtered.length ? filtered : pool)];
      for (let i=bag.length-1;i>0;i--) {
        const j=Math.floor(this.random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      this.bags.set(key,bag);
    }
    if (previous && bag.length>1) {
      const last=bag.length-1;
      let i=bag.findIndex(m=>m.pack!==previous.pack);
      if (i<0) i=bag.findIndex(m=>m.setup!==previous.setup && m.reply!==previous.reply);
      if (i<0) i=bag.findIndex(m=>m.id!==previous.id);
      if (i>=0) [bag[last],bag[i]]=[bag[i],bag[last]];
    }
    const chosen=bag.pop()!;
    this.last.set(key,chosen);
    return chosen;
  }
}

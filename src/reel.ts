import { mediaById } from './project';

export type Cut = { id:string; seconds:number };
export const maxCuts = 8;

// Only catalog IDs are portable. Never serialize prompts, camera data, local
// uploads, project names, or external media URLs into a link.
export function reelPath(cuts: Cut[]) {
  return '#match/reel/'+cuts.map(c=>c.id+'~'+c.seconds).join(',');
}
export function readReel(hash:string): Cut[] {
  const prefix='#match/reel/';
  if (!hash.startsWith(prefix) || hash.length>360) return [];
  const parts=hash.slice(prefix.length).split(',');
  if (parts.length>maxCuts) return [];
  const cuts: Cut[]=[];
  for (const part of parts) {
    const match=/^([a-z0-9-]+)~([1-3](?:\.5)?|4)$/.exec(part);
    if (!match) return [];
    const media=mediaById.get(match[1]);
    if (!media || (!media.id.startsWith('mix-') && !media.loop)) return [];
    cuts.push({id:media.id,seconds:Number(match[2])});
  }
  return cuts;
}

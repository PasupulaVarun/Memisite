import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mixes, MixDeck, pools } from '../src/mixes';
import { matchText } from '../src/matchSearch';
import { byId, findMemes } from '../src/catalog';
import { mediaById } from '../src/project';
import { readReel, reelPath } from '../src/reel';
import { cueIds } from '../reactionEngine';

test('every original caption pairing resolves to a self-contained poster, library and editor source',()=>{
  assert.equal(mixes.length,2016);
  assert.equal(new Set(mixes.map(m=>m.id)).size,mixes.length);
  assert.equal(new Set(mixes.map(m=>m.name)).size,mixes.length);
  for (const item of mixes) {
    assert.equal(byId.get(item.id),item);
    assert.equal(mediaById.get(item.id),item);
    const svg=readFileSync('public'+item.poster,'utf8');
    assert.match(svg,/data:image\/jpeg;base64,\/9j/);
    assert.doesNotMatch(svg,/href="https?:/);
    assert.equal((svg.match(/<text /g)??[]).length>=2,true);
  }
  assert.equal(findMemes('','Image',undefined,undefined,'Meme Mix').filter(m=>m.id.startsWith('mix-')).length,2016);
});
test('each cue has 144 different matches, including across a shuffle refill',()=>{
  const deck=new MixDeck(()=>.45);
  for (const cue of cueIds) {
    assert.equal(pools.get(cue)?.length,144);
    const all=Array.from({length:144},()=>deck.next(cue));
    assert.ok(all.every(m=>m.cue===cue));
    assert.equal(new Set(all.map(m=>m.id)).size,144);
    assert.notEqual(deck.next(cue).id,all.at(-1)?.id);
    assert.equal(deck.next(cue,'not-a-theme').cue,cue);
  }
  assert.equal(deck.next('smile','Telugu').topic,'Telugu');
});
test('local situation search prefers relevant captions and leaves unknown queries empty',()=>{
  assert.equal(matchText('All tests passed')[0].setup,'All tests passed');
  assert.ok(matchText('my python code crashes').slice(0,6).some(m=>m.topic==='Tech'));
  assert.equal(matchText('తెలుగు')[0].topic,'Telugu');
  assert.equal(matchText('snooze')[0].pack,'sleep');
  assert.deepEqual(matchText('zxwyunknown'),[]);
  assert.deepEqual(matchText('   '),[]);
});
test('editable link uses only bounded public mix and loop IDs',()=>{
  const cuts=[{id:'mix-green-11',seconds:1.5},{id:'card-friday',seconds:2}];
  assert.deepEqual(readReel(reelPath(cuts)),cuts);
  for(const bad of ['mix-green-11~0','mix-green-11~4.5','https://test.org~2','shared-000~2',
      'mix-fake-00~1','card-friday~2,secret~1',Array(9).fill('card-friday~1').join(',')])
    assert.deepEqual(readReel('#match/reel/'+bad),[]);
});

test('distinguishes exam outcomes and coding contexts',()=>{
  for(const [query,pack] of [
    ['I passed my exam','passed'],['I failed my exam','study'],['I did not pass my viva','study'],
    ['viva tomorrow','marks'],['My assignment is done','done'],['Bug fixed','green'],
    ['My code is not working','panic'],['I was too late','late'],['Wi-Fi died','lowbattery'],
  ]) assert.equal(matchText(query)[0].pack,pack,query);
});

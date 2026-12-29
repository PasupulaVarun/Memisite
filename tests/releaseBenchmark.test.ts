import test from 'node:test';
import assert from 'node:assert/strict';
import { cues, evaluate, requiredDevices } from '../scripts/evaluate-release.mjs';

function setup() {
  return {schema:2,devices:requiredDevices.map(id=>({
    id,source:'physical',review:{segmentation:true,memory:true,videoExport:true,visibleTiming:true},browserVersion:'test-version',osVersion:'test-version',
    exits:Array(10).fill(true),sessions:[{minutes:30,crashed:false}],
    conditions:['normal','dim','backlit'].map(lighting=>({lighting,heldOut:true,trials:[
      ...cues.flatMap(c=>Array.from({length:10},(_,i)=>({id:lighting+c+i,truth:c,standard:c,personal:c,live:c,observed:true,triggered:true,latencyMs:300}))),
      ...Array.from({length:100},(_,i)=>({id:lighting+'none'+i,truth:'none',standard:'none',personal:'none',live:'none',observed:true,triggered:false,latencyMs:null}))
    ]}))
  }))};
}
test('release benchmark passes only complete qualifying fixture evidence',()=>{
  const r=evaluate(setup());
  assert.equal(r.pass,true);
  assert.equal(r.devices[0].groups[0].personal.macroF1,1);
  assert.equal(r.devices[0].groups[0].maxLatencyMs,300);
});
test('incomplete and empty evidence cannot pass',()=>{
  assert.equal(evaluate({schema:2,devices:[]}).pass,false);
  const d=setup(); d.devices[0].conditions[0].trials=[];
  assert.equal(evaluate(d).pass,false);
});
test('late reaction, neutral false trigger, camera leak and crash block release',()=>{
  for(const mutate of [
    d=>{d.devices[0].conditions[0].trials[0].latencyMs=501},
    d=>{for(const t of d.devices[0].conditions[0].trials.filter(t=>t.truth==='none').slice(0,3)){t.triggered=true;t.live="smile"}},
    d=>{d.devices[0].exits[0]=false},
    d=>{d.devices[0].sessions.push({minutes:2,crashed:true})}
  ]) {const d=setup();mutate(d);assert.equal(evaluate(d).pass,false);}
});
test('wrong labels reduce precision and recall, duplicated trial IDs reject',()=>{
  const d=setup();const group=d.devices[0].conditions[0];for(const t of group.trials.filter(t=>t.truth==='smile')) {t.personal='wink';}
  const r=evaluate(d);assert.equal(r.devices[0].groups[0].personal.perCue.smile.recall,0);
  assert.equal(r.devices[0].groups[0].personal.perCue.wink.precision,.5);
  group.trials[1].id=group.trials[0].id;
  assert.throws(()=>evaluate(d),/unique/);
});

test('a perfect classifier with only one real trigger fails the live gate',()=>{
  const d=setup();
  const trials=d.devices[0].conditions[0].trials;
  for(const t of trials.slice(1)) Object.assign(t,{live:'none',triggered:false,latencyMs:null});
  const r=evaluate(d), g=r.devices[0].groups[0];
  assert.equal(g.personal.macroF1,1);
  assert.equal(g.misses,139);
  assert.equal(g.latencySamples,1);
  assert.equal(r.pass,false);
});
test('wrong visible reactions are scored separately and cannot hide behind predictions',()=>{
  const d=setup();
  for(const t of d.devices[0].conditions[0].trials.slice(0,40)) Object.assign(t,{live:'love',latencyMs:null});
  const r=evaluate(d);
  assert.equal(r.devices[0].groups[0].live.perCue.love.precision,.2);
  assert.equal(r.pass,false);
});
test('exact limits pass, contradictory evidence rejects, missing review or interrupted tracking blocks',()=>{
  const d=setup(), device=d.devices[0], rows=device.conditions[0].trials;
  rows[0].latencyMs=500;
  for(const t of rows.slice(-2)) Object.assign(t,{triggered:true,live:'wink'});
  assert.equal(evaluate(d).pass,true);
  rows[0].triggered=false;
  assert.throws(()=>evaluate(d),/independent live/);
  rows[0].triggered=true;
  rows[0].observed=false;
  assert.equal(evaluate(d).pass,false);
  rows[0].observed=true;
  device.source='synthetic';
  assert.equal(evaluate(d).pass,false);
  device.source='physical';
  device.review.visibleTiming=false;
  assert.equal(evaluate(d).pass,false);
});

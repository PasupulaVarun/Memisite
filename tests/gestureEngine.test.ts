import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureEngine, defaultGestureConfig, scoreGesture, type GestureConfig } from '../gestureEngine';
import type { HandTrack, Landmark } from '../types';

const config:GestureConfig={...defaultGestureConfig,stableWindowMs:300,cooldownMs:1000,releaseWindowMs:400,confidenceThreshold:.68};
function makeHand(kind:'thumbs-up'|'raised-hand'|'neutral',confidence=.95):HandTrack{
  const p:Landmark[]=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
  p[0]={x:.5,y:.82,z:0}; p[1]={x:.44,y:.72,z:0};p[2]={x:.4,y:.64,z:0};p[3]={x:.36,y:.53,z:0};p[4]={x:.32,y:.4,z:0};
  const pairs:[[number,number],[number,number],[number,number],[number,number]]=[[5,6],[9,10],[13,14],[17,18]];
  pairs.forEach(([mcp,pip],i)=>{const x=.42+i*.055;p[mcp]={x,y:.62,z:0};p[pip]={x,y:kind==='raised-hand'?.43:.68,z:0};p[pip+1]={x,y:kind==='raised-hand'?.31:.72,z:0};p[pip+2]={x,y:kind==='raised-hand'?.2:.78,z:0};});
  if(kind==='thumbs-up'){
    p[3]={x:.38,y:.43,z:0};p[4]={x:.36,y:.22,z:0};
    for(const [mcp,pip] of pairs){p[mcp]={x:.42,y:.6,z:0};p[pip]={x:.42,y:.65,z:0};p[pip+1]={x:.42,y:.73,z:0};p[pip+2]={x:.42,y:.8,z:0};}
  }
  if(kind==='neutral'){
    for(const [mcp,pip] of pairs){p[mcp]={x:.42,y:.62,z:0};p[pip]={x:.42,y:.66,z:0};p[pip+1]={x:.42,y:.69,z:0};p[pip+2]={x:.42,y:.72,z:0};}
    p[4]={x:.36,y:.7,z:0};
  }
  return {landmarks:p,handedness:'Right',confidence};
}
test('recognizes thumbs-up and raised hand from landmark geometry',()=>{
  assert.ok(scoreGesture(makeHand('thumbs-up'),'thumbs-up')>.68);
  assert.ok(scoreGesture(makeHand('raised-hand'),'raised-hand')>.68);
  assert.ok(scoreGesture(makeHand('neutral'),'raised-hand')<.68);
});
test('requires a stable window and fires only once while held',()=>{
  const engine=new GestureEngine(), hand=makeHand('thumbs-up');
  assert.equal(engine.update([hand],0,config).events.length,0);
  assert.equal(engine.update([hand],150,config).events.length,0);
  assert.equal(engine.update([hand],310,config).events.length,1);
  assert.equal(engine.update([hand],500,config).events.length,0);
  assert.equal(engine.update([hand],1800,config).events.length,0);
});
test('requires release before a repeated gesture can fire again',()=>{
  const engine=new GestureEngine(), hand=makeHand('thumbs-up'), none:HandTrack[]=[];
  engine.update([hand],0,config);engine.update([hand],320,config);
  engine.update(none,400,config);engine.update(none,850,config);
  engine.update([hand],900,config);
  assert.equal(engine.update([hand],1320,config).events.length,1);
});
test('enforces cooldown after release before allowing a second trigger',()=>{
  const engine=new GestureEngine(), hand=makeHand('thumbs-up'), none:HandTrack[]=[];
  engine.update([hand],0,config);
  const first=engine.update([hand],310,config);
  assert.equal(first.events.length,1);
  engine.update(none,400,config);
  engine.update(none,850,config);
  engine.update([hand],900,config);
  const cooling=engine.update([hand],1200,config);
  assert.equal(cooling.events.length,0);
  assert.equal(cooling.statuses.find((item)=>item.gesture==='thumbs-up')?.phase,'cooldown');
  const ready=engine.update([hand],1320,config);
  assert.equal(ready.events.length,1);
});

test('rejects low-confidence hand classifications',()=>{
  const engine=new GestureEngine(), weak=makeHand('thumbs-up',.2);
  assert.equal(scoreGesture(weak,'thumbs-up'),0);
  assert.equal(engine.update([weak],0,config).events.length,0);
});
test('reports tracking loss after hand detections disappear',()=>{
  const engine=new GestureEngine();
  engine.update([makeHand('raised-hand')],0,config);
  const update=engine.update([],1000,config);
  assert.equal(update.trackingLost,true);
});

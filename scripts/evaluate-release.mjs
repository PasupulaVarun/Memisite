import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const cues = ['smile','surprise','brow','wink','tilt','turn','pout','like','wave','peace','fist','point','down','love'];
const labels = new Set([...cues, 'none']);
const conditions = ['normal','dim','backlit'];
export const requiredDevices = ['android-chrome','mac-chrome','mac-safari','iphone-safari'];
const valid = (value, message) => { if (!value) throw new Error(message); };
const rate = (a,b) => b ? a/b : null;
function scores(rows, key) {
  let tp=0, fp=0, fn=0;
  const perCue = Object.fromEntries(cues.map(cue => {
    const t=rows.filter(r => r.truth===cue && r[key]===cue).length;
    const p=rows.filter(r => r.truth!==cue && r[key]===cue).length;
    const n=rows.filter(r => r.truth===cue && r[key]!==cue).length;
    tp+=t; fp+=p; fn+=n;
    return [cue,{support:t+n,precision:rate(t,t+p),recall:rate(t,t+n),f1:rate(2*t,2*t+p+n)}];
  }));
  const present=Object.values(perCue).filter(v=>v.support>0);
  return {perCue,macroF1:rate(present.reduce((a,v)=>a+(v.f1??0),0),present.length),microF1:rate(2*tp,2*tp+fp+fn)};
}
export function evaluate(input) {
  valid(input && input.schema===2 && Array.isArray(input.devices),'Expected schema 2 and devices array');
  const seen=new Set();
  const devices=input.devices.map(d=>{
    valid(d && typeof d.id==='string' && d.id && !seen.has(d.id),'Device ID missing or duplicated');
    seen.add(d.id);
    valid(typeof d.browserVersion==='string' && d.browserVersion.trim() && typeof d.osVersion==='string' && d.osVersion.trim(),'Record browser and OS versions');
    valid(Array.isArray(d.conditions) && Array.isArray(d.exits) && Array.isArray(d.sessions),'Device evidence missing');
    const names=new Set();
    const trialIds=new Set();
    const groups=d.conditions.map(g=>{
      valid(conditions.includes(g.lighting) && !names.has(g.lighting),'Invalid or duplicate lighting condition');
      names.add(g.lighting);
      valid(Array.isArray(g.trials) && g.heldOut===true,'Trials must be declared held out');
      for(const r of g.trials) {
        valid(typeof r.id==='string' && r.id && !trialIds.has(r.id),'Trial IDs must be unique within the device');
        trialIds.add(r.id);
        valid(labels.has(r.truth) && labels.has(r.standard) && labels.has(r.personal),'Invalid label');
        valid(labels.has(r.live) && r.triggered === (r.live !== 'none'),'Record the independent live label and consistent trigger flag');
        valid(typeof r.observed === 'boolean','Record tracking continuity');
        if(r.truth==='none') valid(r.latencyMs===null,'Neutral trials have no latency');
        else if(r.live===r.truth) valid(Number.isFinite(r.latencyMs) && r.latencyMs>=0,'Correct live trigger requires measured latency');
        else valid(r.latencyMs===null,'Unsuccessful trials must have null latency');
      }
      const standard=scores(g.trials,'standard'), personal=scores(g.trials,'personal');
      const live=scores(g.trials,'live');
      const misses=g.trials.filter(r=>r.truth!=='none' && !r.triggered).length;
      const interrupted=g.trials.filter(r=>!r.observed).length;
      const neutral=g.trials.filter(r=>r.truth==='none');
      const latency=g.trials.map(r=>r.latencyMs).filter(v=>v!==null).sort((a,b)=>a-b);
      const falseRate=rate(neutral.filter(r=>r.triggered).length,neutral.length);
      const coverage=cues.every(c=>personal.perCue[c].support>=10) && neutral.length>=100;
      const maxLatency=latency.length?latency.at(-1):null;
      return {lighting:g.lighting,coverage,trialCount:g.trials.length,neutralCount:neutral.length,standard,personal,live,misses,interrupted,neutralFalseTriggerRate:falseRate,latencySamples:latency.length,maxLatencyMs:maxLatency,p95LatencyMs:latency.length?latency[Math.ceil(latency.length*.95)-1]:null,pass:coverage && interrupted===0 && live.macroF1>=.9 && live.microF1>=.9 && personal.macroF1>=.9 && personal.microF1>=.9 && falseRate!==null && falseRate<=.02 && maxLatency!==null && maxLatency<=500};
    });
    valid(d.exits.every(x=>typeof x==='boolean'),'Camera exits must record pass/fail');
    valid(d.sessions.every(s=>Number.isFinite(s.minutes)&&s.minutes>=0&&typeof s.crashed==='boolean'),'Invalid session record');
    const cameraReleaseRate=rate(d.exits.filter(Boolean).length,d.exits.length);
    const long=d.sessions.filter(s=>s.minutes>=30);
    const crashFreeRate=rate(long.filter(s=>!s.crashed).length,long.length);
    const allConditions=conditions.every(c=>names.has(c));
    const reliability=['segmentation','memory','videoExport','visibleTiming'].filter(key=>d.review?.[key]!==true);
    const physical=d.source==='physical';
    return {physical, pendingReview:reliability, id:d.id,browserVersion:d.browserVersion,osVersion:d.osVersion,groups,cameraReleaseRate,exitCount:d.exits.length,crashFreeRate,longSessionCount:long.length,pass:physical && !reliability.length && allConditions && groups.every(g=>g.pass) && d.exits.length>=10 && cameraReleaseRate===1 && long.length>=1 && d.sessions.every(s=>!s.crashed) && crashFreeRate===1};
  });
  const missingDevices=requiredDevices.filter(id=>!seen.has(id));
  return {schema:2,devices,missingDevices,pass:missingDevices.length===0 && devices.every(d=>d.pass)};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const files=process.argv.slice(2);
    valid(files.length,'Supply at least one evidence file');
    const devices=files.flatMap(file=>{
      const input=JSON.parse(readFileSync(file,'utf8'));
      valid(input.schema===2 && Array.isArray(input.devices),'Expected schema 2 and devices array');
      return input.devices;
    });
    const result=evaluate({schema:2,devices});
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.pass?0:1;
  } catch(error) {
    console.error(error.message);
    process.exitCode=2;
  }
}

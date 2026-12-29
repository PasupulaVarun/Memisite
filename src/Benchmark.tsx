import { useEffect, useRef, useState } from 'react';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import { cueIds, cues, type Cue } from '../reactionEngine';
import type { Label } from '../poseLearning';
import { readProfile } from './adaptiveProfile';
import { LiveReactions } from './reactionSample';
import { byId, defaultPicks } from './catalog';
import { ReactionOverlay } from './Reactions';
import { localTest } from './localTest';

const lights = ['normal', 'dim', 'backlit'];
function shuffled() {
  const deck: Label[] = [...Array<Label>(100).fill('none'), ...cueIds.flatMap(c => Array<Cue>(10).fill(c))];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function begin(truth: Label) {
  const start = performance.now();
  return {
    truth, start, last: start, end: start + (truth === 'none' ? 5000 : 2500),
    stable: null as number | null, standard: 'none' as Label, personal: 'none' as Label,
    detector: new LiveReactions(), fired: null as Cue | null, painted: null as number | null,
    observed: true, frames: 0,
  };
}
function finish(t: ReturnType<typeof begin>, id: string) {
  const live = t.painted === null ? 'none' : t.fired ?? 'none';
  const correct = live !== 'none' && live === t.truth;
  return {
    id, truth: t.truth, standard: t.standard, personal: t.personal, live, triggered: live !== 'none', detectorFired: !!t.fired,
    observed: t.observed && t.frames >= 3 && t.end - t.last <= 500 &&
      (t.truth !== 'none' || t.stable !== null) && (!t.fired || t.painted !== null),
    frames: t.frames, windowMs: t.end - t.start,
    latencyMs: correct && t.painted !== null && t.stable !== null ? Math.ceil(t.painted - t.stable) : null,
  };
}
export default function Benchmark() {
  const camera = useCamera();
  const [model] = useState(readProfile);
  const [decks] = useState(() => lights.map(shuffled));
  const [rows, setRows] = useState<ReturnType<typeof finish>[]>([]);
  const [device, setDevice] = useState('android-chrome');
  const [os, setOS] = useState('');
  const [browser, setBrowser] = useState('');
  const [held, setHeld] = useState(false);
  const [light, setLight] = useState(0);
  const [running, setRunning] = useState(false);
  const [reaction, setReaction] = useState<Cue | null>(null);
  const [notice, setNotice] = useState('');
  const trial = useRef<ReturnType<typeof begin> | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const group = rows.filter(r => r.id.startsWith(lights[light] + '-'));
  const truth = decks[light][group.length];
  const enabled = camera.state.status === 'camera-ready' && camera.previewLive;
  const vision = useVisionTracking({
    videoRef: camera.videoRef, enabled,
    onFrame(frame) {
      const t = trial.current;
      if (!t || frame.timestampMs < t.start || frame.timestampMs > t.end || document.hidden) return;
      if (frame.timestampMs - t.last > 500) t.observed = false;
      t.last = frame.timestampMs;
      t.frames++;
      const { match } = t.detector.observe(frame, model);
      const sample = t.detector.latest(frame.timestampMs);
      if (sample && t.stable === null) {
        t.stable = sample.time;
        t.standard = sample.defaultUnknown ? 'none' : sample.baseline;
        t.personal = sample.personalUnknown || sample.uncertain ? 'none' : sample.predicted;
      }
      if (match && !t.fired) {
        t.fired = match.cue;
        setReaction(match.cue);
      }
    },
  });
  // Browser paint estimate only. Device review still needs independent visible timing.
  useEffect(() => {
    const t = trial.current;
    if (!reaction || !t) return;
    let handle = 0;
    function check() {
      if (!t || trial.current !== t) return;
      const img = panel.current?.querySelector('img');
      if (img?.complete && img.naturalWidth && img.getBoundingClientRect().width > 0) {
        handle = requestAnimationFrame(() => {
          if (!document.hidden && trial.current === t) t.painted = performance.now();
        });
      } else handle = requestAnimationFrame(check);
    }
    handle = requestAnimationFrame(check);
    return () => cancelAnimationFrame(handle);
  }, [reaction]);
  useEffect(() => {
    function hide() {
      if (document.hidden && trial.current) trial.current.observed = false;
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.clearTimeout(timer.current);
      trial.current = null;
    };
  }, []);
  function record() {
    if (!truth || trial.current) return;
    const t = begin(truth);
    trial.current = t;
    setRunning(true);
    setNotice('');
    timer.current = window.setTimeout(() => {
      trial.current = null;
      const row = finish(t, lights[light] + '-' + group.length);
      setRows(old => [...old, row]);
      setNotice(row.observed ? 'Recorded. Relax before the next trial.' : 'Incomplete tracking or display. This run cannot qualify.');
      setRunning(false);
      setReaction(null);
    }, t.end - t.start);
  }
  function download() {
    const conditions = lights.map(lighting => ({
      lighting, heldOut: held, trials: rows.filter(r => r.id.startsWith(lighting + '-')),
    })).filter(g => g.trials.length);
    const evidence = {schema: 2, devices: [{
      id: device, osVersion: os.trim(), browserVersion: browser.trim(), conditions,
      source: localTest ? 'synthetic' : 'unverified', exits: [], sessions: [], review: {},
      calibrationExamples: model.examples.length, speed: model.speed, timing: 'overlay-frame-estimate',
    }]};
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(evidence)], {type:'application/json'}));
    a.download = 'memisite-' + device + '-benchmark.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const active = rows.length > 0 || running;
  const ready = enabled && vision.status === 'tracking-ready';
  const item = reaction && byId.get(defaultPicks[reaction]);
  return <main id="main" className="wrap train-page" style={{maxWidth:660,paddingBlock:24,display:'grid',gap:14}}>
    <a href="#train" onClick={camera.stop}>Back to training</a>
    <h1>Held-out benchmark</h1>
    <p>Profile frozen · {model.examples.length} examples · {model.speed}. Use a separate calibration session. No learning, media storage or uploads. Download before leaving. Results stay in memory.</p>
    <fieldset disabled={active} style={{display:'flex',gap:10,flexWrap:'wrap',minWidth:0}}>
      <legend>Test environment</legend>
      <select aria-label="Benchmark device" value={device} onChange={e=>setDevice(e.target.value)}>
        {['android-chrome','mac-chrome','mac-safari','iphone-safari'].map(id=><option key={id}>{id}</option>)}
      </select>
      <input aria-label="OS version" placeholder="OS version" value={os} onChange={e=>setOS(e.target.value)} />
      <input aria-label="Browser version" placeholder="Browser version" value={browser} onChange={e=>setBrowser(e.target.value)} />
      <label><input type="checkbox" checked={held} onChange={e=>setHeld(e.target.checked)} /> These trials were not used to train or calibrate.</label>
    </fieldset>
    <label>Lighting <select disabled={running} value={light} onChange={e=>setLight(Number(e.target.value))}>
      {lights.map((l,i)=><option key={l} value={i}>{l}</option>)}
    </select> · {group.length}/240 · {rows.length}/720 total</label>
    <div ref={panel} style={{position:'relative',overflow:'hidden',background:'#171717',borderRadius:16}}>
      <video muted autoPlay playsInline ref={camera.videoRef} onPlaying={camera.onPreviewPlaying}
        style={{width:'100%',height:'30vh',objectFit:'cover',transform:'scaleX(-1)'}} />
      {item && <ReactionOverlay motion={false} item={item} />}
    </div>
    <p role="status">{camera.state.status === 'error' ? 'Camera unavailable. Check permissions and retry.' : vision.error ? 'Tracking failed. Restart the camera.' : ready ? 'Tracker ready' : camera.state.status}</p>
    <button className="pill secondary" onClick={camera.state.status === 'camera-ready' || camera.state.status === 'requesting-permission' ? camera.stop : () => void camera.start()}>
      {camera.state.status === 'camera-ready' || camera.state.status === 'requesting-permission' ? 'Stop camera' : 'Start camera'}
    </button>
    <strong>{truth ? (truth === 'none' ? 'Stay neutral for 5 seconds' : cues[truth] + ' · hold for 2.5 seconds') : 'Complete. Switch lighting or download.'}</strong>
    <p>Set the pose first, then record. Keep it steady until the trial ends. Release between trials.</p>
    <button className="pill primary" disabled={!ready || running || !truth || !held || !os.trim() || !browser.trim()} onClick={record}>{running ? 'Measuring…' : 'Record trial'}</button>
    <p aria-live="polite">{notice}</p>
    <button className="pill secondary" disabled={!rows.length || running} onClick={download}>Download benchmark</button>
    <small>Timing estimates use the first stable sample and the loaded overlay. Studio camera exits, stability and visible latency require separate device review.</small>
  </main>;
}

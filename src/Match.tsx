import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, CameraOff, Download, PenLine, Search, Shuffle, Sparkles } from 'lucide-react';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import type { Channels } from '../mediapipeBackend';
import { cameraErrorCopy } from '../cameraMessages';
import { cues } from '../reactionEngine';
import { blankModel } from './adaptiveProfile';
import { LiveReactions } from './reactionSample';
import { downloadFile } from './labMedia';
import Reel from './Reel';
import { Favorite } from './Media';
import { mixes, MixDeck, themes, type Mix } from './mixes';
import { matchText } from './matchSearch';
import type { Settings } from './Site';
import './match.css';

const prompts = ['All tests passed', 'My Wi-Fi died', 'Viva tomorrow', 'Hostel dinner', 'తెలుగు'];
const example = mixes.find(m => m.id === 'mix-green-11')!;

export default function Match({settings}: {settings: Settings}) {
  const [liveMode, setLiveMode] = useState(false);
  const [channels, setChannels] = useState<Channels>('both');
  const [item, setItem] = useState(() => {
    const id=location.hash.split('/')[1];
    return mixes.find(m=>m.id===id) ?? example;
  });
  const [theme, setTheme] = useState('All');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const deck = useRef(new MixDeck());
  const queue = useRef<Mix[]>([]);
  const image = useRef<HTMLImageElement>(null);
  const result = useRef<HTMLElement>(null);
  const detector = useRef(new LiveReactions());
  const [model] = useState(blankModel);
  const camera = useCamera();
  const active = camera.state.status === 'camera-ready';
  const requesting = camera.state.status === 'requesting-permission';
  const on = active || requesting;
  const {stop} = camera;

  function show(m:Mix, note:string) {
    if (m.id !== item.id) {
      setLoading(true);
      setItem(m);
    }
    setNotice(note);
    setError('');
  }
  const vision = useVisionTracking({
    enabled: liveMode && active && camera.previewLive,
    channels, videoRef: camera.videoRef,
    onFrame(frame) {
      if (document.hidden || !active || saving || document.querySelector('dialog[open]')) return;
      const result=detector.current.observe(frame,model);
      if (!result.match) return;
      const cue=result.match.cue;
      const next=deck.current.next(cue,theme);
      show(next,cues[cue]+' matched'+(theme!=='All' && theme!==next.topic ? ' · outside your topic' : ''));
      settings.play(next.sound);
    },
  });
  useEffect(() => {
    if (!active) detector.current = new LiveReactions();
  },[active,channels]);
  useEffect(() => {
    if (active && vision.status==='error') {
      stop();
      setError('Tracking unavailable. Try starting again or use text matching.');
    }
  },[active,vision.status,stop]);

  function mode(value:boolean) {
    if (value === liveMode) return;
    stop();
    setLiveMode(value);
    setNotice('');
    setError('');
    queue.current=[];
    setQuery('');
  }
  function search(value:string) {
    setQuery(value);
    const ranked = matchText(value);
    queue.current=ranked.slice(1);
    if (ranked.length) show(ranked[0],ranked.length+' related memes');
    else setNotice('No close match. Try a shorter phrase or shuffle.');
    if (window.matchMedia('(max-width:820px)').matches) {
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      result.current?.scrollIntoView({block:'nearest',behavior:settings.motion?'smooth':'instant'});
    }
  }
  function next() {
    const related=queue.current.shift();
    if (related) return show(related,'Related match');
    if (!liveMode) setQuery('');
    let choice=deck.current.next(undefined,theme);
    if (choice.id===item.id) choice=deck.current.next(undefined,theme);
    show(choice,'Shuffled');
  }
  async function save() {
    const source=image.current;
    if (!source || !source.naturalWidth || saving) return;
    setSaving(true);
    try {
      // The only export source is the selected local illustration, never the video.
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=720;
      canvas.getContext('2d')!.drawImage(source,0,0,720,720);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error();
      downloadFile(blob,'memisite-'+item.id+'.png');
    } catch {
      setError('Could not create the PNG. Try another meme or open Meme Lab.');
    } finally { setSaving(false); }
  }
  const state=camera.state;
  return (
    <main className="wrap match-page" id="main" tabIndex={-1}>
      <div className="match-bar">
        <span><Sparkles size={16}/> MEME MATCH</span>
        <a href="#library">Library <ArrowRight size={15}/></a>
      </div>
      <div className="match-grid">
        <div className="match-controls">
          <h1>Find your <em>reaction.</em></h1>
          <p>{mixes.length.toLocaleString('en-US')} captioned memes. Pick a moment or let the camera match one privately.</p>
          <div role="group" aria-label="Matching mode" className="match-tabs">
            <button aria-pressed={!liveMode} onClick={()=>mode(false)}><Search size={17}/> No camera</button>
            <button aria-pressed={liveMode} onClick={()=>mode(true)}><Camera size={17}/> Live match</button>
          </div>
          {!liveMode ? <>
            <form onSubmit={e=>{e.preventDefault();search(query)}}>
              <label htmlFor="moment">What happened?</label>
              <div className="match-field">
                <input id="moment" value={query} maxLength={160} autoComplete="off"
                  placeholder="My code finally worked" onChange={e=>{setQuery(e.target.value);queue.current=[];setNotice('')}} />
                <button className="pill primary" disabled={!query.trim()}>Match</button>
              </div>
            </form>
            <div className="match-suggestions">{prompts.map(p=>
              <button key={p} onClick={()=>search(p)}>{p}</button>)}</div>
          </> : <div className="match-live">
            <p>Only the meme appears. Your camera runs on this device without a microphone, recording or training.</p>
            <label>Match using
              <select disabled={on} value={channels} onChange={e=>setChannels(e.target.value as Channels)}>
                <option value="both">Face and hands</option><option value="face">Face only</option>
                <option value="hands">Hands only</option>
              </select>
            </label>
            <div className="match-camera">
              <button className={'pill '+(on?'secondary':'primary')} onClick={on?stop:()=>{setError('');setNotice('');void camera.start()}}>
                {on?<CameraOff size={17}/>:<Camera size={17}/>}
                {active?'Stop camera':requesting?'Cancel':'Start camera'}
              </button>
              <span data-active={active} role="status">{active ? (vision.status==='tracking-ready'?'Camera on · matching':'Camera on · loading') : requesting?'Connecting…':'Camera off'}</span>
            </div>
            {state.status==='error' && <p role="alert">{cameraErrorCopy[state.error].title}. You can still match by text.</p>}
          </div>}
          <video ref={camera.videoRef} className="match-sensor" aria-hidden="true" autoPlay muted playsInline onPlaying={camera.onPreviewPlaying} />
          <label className="match-topic">{liveMode?'Preferred topic':'Shuffle topic'}
            <select value={theme} onChange={e=>{
              const selected=e.target.value;
              setTheme(selected);queue.current=[];setQuery('');
              show(deck.current.next(undefined,selected),'Topic changed');
            }}>
              {['All',...themes].map(t=><option key={t}>{t}</option>)}
            </select>
          </label>
          <small>{liveMode?'Reactions take priority if your topic has no match.':'Search runs locally across all topics. No permission needed.'}</small>
        </div>
        <section ref={result} className="match-result" aria-label="Matched meme">
          <div className="match-print">
            <img ref={image} key={item.id} src={item.poster} alt={item.name}
              onLoad={()=>setLoading(false)} onError={()=>{setLoading(true);setError('Meme unavailable. Try another match.')}}/>
          </div>
          <div className="match-meta">
            <span aria-live="polite">{notice || 'Featured'} · {item.topic}</span>
            <Favorite item={item} saved={settings.saved.has(item.id)} toggle={()=>settings.toggleSaved(item)}/>
          </div>
          <div className="match-actions">
            <button className="pill secondary" onClick={next}><Shuffle size={17}/> Next meme</button>
            <button className="pill primary" onClick={save} disabled={loading||saving}><Download size={17}/> Save PNG</button>
            <a className="pill secondary" href={'#lab/new/'+item.id} onClick={stop}><PenLine size={16}/> Edit</a>
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
      </div>
      <Reel item={item} stop={stop}/>
    </main>
  );
}

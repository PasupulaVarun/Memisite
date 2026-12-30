import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Clapperboard, Link2, Trash2 } from 'lucide-react';
import { clips, mediaById } from './project';
import { downloadFile } from './labMedia';
import { maxCuts, readReel, reelPath, type Cut } from './reel';
import type { Mix } from './mixes';

export default function Reel({item,stop}:{item:Mix;stop:()=>void}) {
  const [cuts,setCuts]=useState(()=>readReel(location.hash));
  const [clip,select]=useState(clips[0].id);
  const [progress,tick]=useState<number|null>(null);
  const [message,say]=useState(()=>location.hash.startsWith('#match/reel/') && !cuts.length ? 'Invalid reel link. Start a new selection.' : '');
  const [link,setLink]=useState('');
  const [preview,setPreview]=useState<{url:string;blob:Blob}|null>(null);
  const task=useRef<AbortController|null>(null);
  const busy=progress!==null;
  const full=cuts.length>=maxCuts;
  useEffect(()=>()=>task.current?.abort(),[]);
  useEffect(()=>()=>{if (preview) URL.revokeObjectURL(preview.url)},[preview]);
  function update(next:Cut[]) {
    setPreview(null);
    setLink('');
    say('');
    setCuts(next);
  }
  function add(id:string) {
    if (!full) update([...cuts,{id,seconds:2}]);
  }
  async function render() {
    if (task.current) return;
    stop();
    const controller=new AbortController();
    task.current=controller;
    tick(0);
    say('');
    try {
      const {renderReel}=await import('./renderReel');
      const blob=await renderReel(cuts,controller.signal,tick);
      if (!controller.signal.aborted) setPreview({blob,url:URL.createObjectURL(blob)});
    } catch (err) {
      say(controller.signal.aborted ? 'Export canceled.' :
        err instanceof Error && err.message.startsWith('Video encoding unavailable') ? err.message :
        'Could not finish the reel. Try a shorter sequence or another browser.');
    } finally {
      task.current=null;
      tick(null);
    }
  }
  async function copy() {
    const url=location.origin+location.pathname+reelPath(cuts);
    setLink(url);
    try { await navigator.clipboard.writeText(url); say('Edit link copied.'); }
    catch { say('Select and copy the link below.'); }
  }

  return <section className="mix-reel" aria-label="Reaction reel">
    <header>
      <h2><Clapperboard size={22}/> Reaction reel</h2>
      <button className="pill secondary" disabled={busy||full} onClick={()=>add(item.id)}>Add this meme</button>
    </header>
    <p>{cuts.length}/{maxCuts} cards · {cuts.reduce((s,c)=>s+c.seconds,0)}s · Silent video</p>
    {cuts.length>0 && <>
      <fieldset disabled={busy}>
        <div className="clip-pick">
          <select aria-label="Animation clip" value={clip} onChange={e=>select(e.target.value)}>
            {clips.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className="pill secondary" disabled={full} onClick={()=>add(clip)}>Add clip</button>
        </div>
        <ol>
          {cuts.map(({id,seconds},i)=>{
            const m=mediaById.get(id)!;
            return <li key={i+id}>
              <img src={m.poster} alt=""/>
              <div><b>{m.name}</b>
                <label>{seconds}s
                  <input type="range" min={1} max={4} step={0.5} value={seconds} aria-label={'Duration '+(i+1)}
                    onChange={e=>update(cuts.map((c,j)=>i===j?{...c,seconds:Number(e.target.value)}:c))}/>
                </label>
              </div>
              <button className="icon-button" aria-label={'Move up '+(i+1)} disabled={!i} onClick={()=>{
                const list=[...cuts];
                [list[i-1],list[i]]=[list[i],list[i-1]];
                update(list);
              }}><ArrowUp size={17}/></button>
              <button className="icon-button" aria-label={'Remove card '+(i+1)} onClick={()=>update(cuts.filter((_,j)=>i!==j))}><Trash2 size={17}/></button>
            </li>;
          })}
        </ol>
        <div className="clip-pick">
          <button className="pill secondary" onClick={copy}><Link2 size={16}/> Copy edit link</button>
          {preview ? <button className="pill primary" onClick={()=>downloadFile(preview.blob,'memisite-reel.'+preview.blob.type.split('/')[1])}>Save video</button> :
            <button className="pill primary" disabled={cuts.length<2} onClick={render}>Render reel</button>}
        </div>
      </fieldset>
      {busy && <button className="pill secondary" onClick={()=>task.current?.abort()}>Cancel · {progress}%</button>}
      {preview && <video aria-label="Reel preview" controls playsInline muted src={preview.url}/>}
      <small>Add at least two cards to render. Rendering stops the camera. Copy an editable snapshot before leaving. Anyone with the link can open the selected cards and timing.</small>
      {link && <input className="work-input" aria-label="Editable reel link" readOnly value={link} onFocus={e=>e.target.select()}/>}
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}

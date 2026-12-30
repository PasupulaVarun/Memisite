import { canEncodeVideo, CanvasSource, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat } from 'mediabunny';
import { mediaSource } from './project';
import { loadSource, seek } from './labMedia';
import type { Cut } from './reel';

const size=720, fps=24, bitrate=3000000;

export async function renderReel(cuts:Cut[], signal:AbortSignal, progress:(n:number)=>void) {
  const config={width:size,height:size,bitrate};
  const supported = async (codec:'avc'|'vp8')=>canEncodeVideo(codec,config).catch(()=>false);
  const codec = await supported('avc') ? 'avc' : await supported('vp8') ? 'vp8' : null;
  if (!codec) throw new Error('Video encoding unavailable in this browser. Save PNGs or copy the edit link.');
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  const target=new BufferTarget();
  const output=new Output({target,format:codec==='avc'?new Mp4OutputFormat():new WebMOutputFormat()});
  const track=new CanvasSource(canvas,{codec,bitrate});
  output.addVideoTrack(track);
  const total=cuts.reduce((n,c)=>n+c.seconds*fps,0);
  let tick=0;
  try {
    await output.start();
    for (const cut of cuts) {
      signal.throwIfAborted();
      const src=await loadSource(mediaSource(cut.id),signal);
      try {
        const video=src.asset instanceof HTMLVideoElement ? src.asset : null;
        const w=video ? video.videoWidth : (src.asset as HTMLImageElement).naturalWidth;
        const h=video ? video.videoHeight : (src.asset as HTMLImageElement).naturalHeight;
        const scale=size/Math.max(w,h);
        const frames=cut.seconds*fps;
        for (let i=0;i<frames;i++,tick++) {
          signal.throwIfAborted();
          if (video) await seek(video,(i/fps)%src.duration,signal);
          ctx.fillStyle='#101013';
          ctx.fillRect(0,0,size,size);
          ctx.drawImage(src.asset,(size-w*scale)/2,(size-h*scale)/2,w*scale,h*scale);
          await track.add(tick/fps,1/fps);
          if (tick%6===0) progress(Math.floor(100*(tick+1)/total));
        }
      } finally { src.free(); }
    }
    track.close();
    await output.finalize();
    signal.throwIfAborted();
    if (!target.buffer?.byteLength) throw new Error('No frames encoded');
    return new Blob([target.buffer],{type:codec==='avc'?'video/mp4':'video/webm'});
  } finally {
    if (output.state==='started') await output.cancel().catch(()=>{});
  }
}

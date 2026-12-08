import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { containRect } from '../../overlayGeometry';
import type { LatestTracking } from '../../useVisionTracking';
import { getDeviceProfile } from '../../deviceProfile';
import { defaultCaptionSettings, type CaptionSettings } from '../../captionConfig';

interface Props { videoRef: RefObject<HTMLVideoElement | null>; latest: MutableRefObject<LatestTracking | null>; effectId: string | null; captionSettings?: CaptionSettings; }
interface P { x: number; y: number; }
interface Target extends P { scale: number; angle: number; }
const STALE_MS = 450;

function mapped(points: { x: number; y: number }[], index: number, frame: ReturnType<typeof containRect>): P | null {
  const p = points[index];
  return p ? { x: frame.x + (1 - p.x) * frame.width, y: frame.y + p.y * frame.height } : null;
}
function targetFor(points: { x: number; y: number }[], frame: ReturnType<typeof containRect>): Target | null {
  const left = mapped(points, 234, frame), right = mapped(points, 454, frame);
  const top = mapped(points, 10, frame), bottom = mapped(points, 152, frame);
  if (!left || !right || !top || !bottom) return null;
  const dx = right.x - left.x, dy = right.y - left.y;
  return { x: (left.x + right.x) / 2, y: (top.y + bottom.y) / 2, scale: Math.max(24, Math.hypot(dx, dy)), angle: Math.atan2(dy, dx) };
}
function drawSticker(ctx: CanvasRenderingContext2D, t: Target) {
  const size = t.scale * .34;
  ctx.save(); ctx.translate(t.x, t.y - t.scale * .72); ctx.rotate(t.angle * .2);
  ctx.font = `900 ${size}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * .09); ctx.strokeStyle = '#271447'; ctx.shadowColor = '#0008'; ctx.shadowBlur = size * .2;
  ctx.strokeText('★', 0, 0); ctx.fillStyle = '#ffd166'; ctx.fillText('★', 0, 0);
  ctx.font = `800 ${size * .28}px system-ui`; ctx.fillStyle = '#fff'; ctx.fillText('MAIN', 0, size * .48); ctx.restore();
}
function drawGlasses(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[], frame: ReturnType<typeof containRect>) {
  const a = mapped(points, 33, frame), b = mapped(points, 133, frame), c = mapped(points, 362, frame), d = mapped(points, 263, frame);
  if (!a || !b || !c || !d) return;
  const eyeW = Math.hypot(b.x - a.x, b.y - a.y), radius = Math.max(8, eyeW * .72);
  ctx.save(); ctx.lineWidth = Math.max(3, eyeW * .18); ctx.strokeStyle = '#171323'; ctx.fillStyle = 'rgba(75,48,115,.82)';
  ctx.beginPath();
  ctx.ellipse((a.x+b.x)/2,(a.y+b.y)/2,radius,radius*.72,Math.atan2(b.y-a.y,b.x-a.x),0,Math.PI*2);
  ctx.ellipse((c.x+d.x)/2,(c.y+d.y)/2,radius,radius*.72,Math.atan2(c.y-d.y,c.x-d.x),0,Math.PI*2);
  ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.stroke(); ctx.restore();
}
function drawCaption(ctx: CanvasRenderingContext2D, target: Target, width: number, height: number, settings: CaptionSettings) {
  const text = settings.text.trim();
  if (!text) return;
  const boxWidth = Math.min(width - 24, Math.max(220, target.scale * 1.9));
  const boxHeight = Math.max(38, Math.min(58, target.scale * .34));
  const fontSize = Math.max(15, Math.min(30, target.scale * .15));
  let y = height / 2;
  if (settings.placement === 'above-face') y = target.y - target.scale * .82;
  if (settings.placement === 'below-face') y = target.y + target.scale * .82;
  if (settings.placement === 'top') y = Math.max(boxHeight / 2 + 10, 44);
  if (settings.placement === 'bottom') y = height - Math.max(boxHeight / 2 + 10, 44);
  y = Math.max(boxHeight / 2 + 8, Math.min(height - boxHeight / 2 - 8, y));
  const desiredX = settings.placement === 'above-face' || settings.placement === 'below-face' ? target.x : width / 2;
  const x = Math.max(boxWidth / 2 + 8, Math.min(width - boxWidth / 2 - 8, desiredX));
  ctx.save();
  ctx.translate(x, y);
  if (settings.placement === 'above-face' || settings.placement === 'below-face') ctx.rotate(target.angle * .08);
  ctx.fillStyle = 'rgba(13,11,18,.88)';
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = `900 ${fontSize}px "${settings.font}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize * .12);
  ctx.strokeStyle = '#17131f';
  ctx.strokeText(text, 0, 0, boxWidth - 18);
  ctx.fillStyle = settings.color;
  ctx.fillText(text, 0, 0, boxWidth - 18);
  ctx.restore();
}

/** Rendering-only canvas. It consumes completed landmarks; inference remains in VisionService. */
export function CanvasEffectsLayer({ videoRef, latest, effectId, captionSettings = defaultCaptionSettings }: Props) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=canvasRef.current, video=videoRef.current;
    if(!canvas||!video||!effectId) return;
    const ctx=canvas.getContext('2d'); if(!ctx) return;
    let raf=0, width=0, height=0, last=performance.now(), smooth:Target|null=null, smoothPoints:{x:number;y:number;z?:number}[]|null=null;
    const resize=()=>{ const r=canvas.getBoundingClientRect(), dpr=Math.min(getDeviceProfile().canvasPixelRatio,Math.max(1,window.devicePixelRatio||1)); width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0); };
    const observer=new ResizeObserver(resize); observer.observe(canvas); resize();
    const render=(now:number)=>{
      const dt=Math.min(64,Math.max(0,now-last));last=now;ctx.clearRect(0,0,width,height);
      const current=latest.current;
      if(current&&now-current.receivedAt<STALE_MS&&video.videoWidth&&video.videoHeight){
        const face=current.result.faces[0];
        if(face?.landmarks.length){
          const frame=containRect(width,height,video.videoWidth,video.videoHeight), next=targetFor(face.landmarks,frame);
          if(next){
            const alpha=1-Math.exp(-dt/42);
            if(!smooth)smooth=next;
            else smooth={x:smooth.x+(next.x-smooth.x)*alpha,y:smooth.y+(next.y-smooth.y)*alpha,scale:smooth.scale+(next.scale-smooth.scale)*alpha,angle:smooth.angle+Math.atan2(Math.sin(next.angle-smooth.angle),Math.cos(next.angle-smooth.angle))*alpha};
            if(!smoothPoints) smoothPoints=face.landmarks.map((p)=>({x:p.x,y:p.y,z:p.z}));
            else smoothPoints=face.landmarks.map((p,i)=>{const old=smoothPoints?.[i]??p;return {x:old.x+(p.x-old.x)*alpha,y:old.y+(p.y-old.y)*alpha,z:p.z};});
            if(effectId==='face-sticker') drawSticker(ctx,smooth);
            if(effectId==='comic-glasses') drawGlasses(ctx,smoothPoints,frame);
            if(effectId==='meme-caption' && (captionSettings.placement === 'above-face' || captionSettings.placement === 'below-face')) drawCaption(ctx,smooth,width,height,captionSettings);
          }
        } else { smooth=null; smoothPoints=null; }
        if (effectId === 'meme-caption' && (captionSettings.placement === 'top' || captionSettings.placement === 'bottom')) {
          drawCaption(ctx, { x: width / 2, y: height / 2, scale: Math.min(width, height) * .5, angle: 0 }, width, height, captionSettings);
        }
      } else { smooth=null; smoothPoints=null; }
      raf=requestAnimationFrame(render);
    };
    raf=requestAnimationFrame(render);
    return ()=>{cancelAnimationFrame(raf);observer.disconnect();ctx.clearRect(0,0,width,height);};
  },[effectId,latest,videoRef,captionSettings]);
  return <canvas ref={canvasRef} className="effects__canvas" aria-hidden="true"/>;
}

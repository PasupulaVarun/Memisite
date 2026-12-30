import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AudioLines, Heart, Pause, Play, X } from 'lucide-react';
import { type Meme, sounds } from './catalog';
import { stopSound } from './sound';

export function Credit({ item }: { item: Meme }) {
  if (item.credit === 'Memisite' || item.credit === 'Community') return <span>{item.credit}</span>;
  if (!item.commons)
    return (
      <a href="https://imgflip.com/" target="_blank" rel="noreferrer">
        via Imgflip
      </a>
    );
  return (
    <span>
      <a href={'https://commons.wikimedia.org/wiki/File:' + item.commons} target="_blank" rel="noreferrer">
        {item.credit}
      </a>
      {item.type === 'GIF' && (
        <>
          {' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            CC BY-SA 4.0
          </a>
        </>
      )}
    </span>
  );
}

export function Media({ item, motion, eager = false }: { item: Meme; motion: boolean; eager?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(eager);
  const [blocked, setBlocked] = useState('');
  const [badLoop, setBadLoop] = useState('');
  useEffect(() => {
    if (eager || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const ob = new IntersectionObserver((entries) => setVisible(entries[0].isIntersecting), {
      rootMargin: '80px',
    });
    if (box.current) ob.observe(box.current);
    return () => ob.disconnect();
  }, [eager]);
  const animate = visible && motion;
  const stillGif = !animate && item.poster.endsWith('.gif');
  const wave = item.type === 'Sound';
  return (
    <span className={'media' + (wave ? ' waveform' : item.id.startsWith('mix-') ? ' mix-art' : item.id.startsWith('card-') ? ' caption-card' : '')} ref={box}>
      {wave ? (
        <>
          <AudioLines size={36} />
          <span className="bars" aria-hidden="true">
            {Array.from({ length: 32 }, (_, i) => (
              <i
                key={i}
                style={{
                  height: 4 + Math.abs(Math.sin(i * 8.7 + item.name.length) * Math.cos(i / 4)) * 27 + 'px',
                }}
              />
            ))}
          </span>
        </>
      ) : blocked === item.poster ? (
        <span className="media-fallback">
          {item.name}
          <small>Preview unavailable</small>
        </span>
      ) : (
        <>
          <img
            key={item.poster}
            crossOrigin="anonymous"
            src={item.poster}
            alt=""
            onLoad={(event) => {
              const im = event.currentTarget;
              const ratio = im.naturalWidth / im.naturalHeight;
              im.classList.toggle('full-template', ratio < 0.86 || ratio > 1.62);
            }}
            decoding="async"
            loading={eager ? 'eager' : 'lazy'}
            onError={() => setBlocked(item.poster)}
            aria-hidden="true"
            className={stillGif ? 'frozen' : ''}
          />
          {stillGif && <Frozen image={item.poster} />}
          {item.loop && animate && badLoop !== item.loop && (
            <video
              key={item.loop}
              src={item.loop}
              muted
              playsInline
              loop
              autoPlay
              onError={() => setBadLoop(item.loop!)}
              onPlaying={(e) => e.currentTarget.classList.add('moving')}
            />
          )}
        </>
      )}
    </span>
  );
}

function Frozen({ image }: { image: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      const c = ref.current;
      if (!c) return;
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      c.getContext('2d')?.drawImage(im, 0, 0);
    };
    im.src = image;
    return () => {
      im.onload = null;
    };
  }, [image]);
  return <canvas ref={ref} />;
}

export function Favorite({ item, saved, toggle }: { item: Meme; saved: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className="heart icon-button"
      aria-pressed={saved}
      onClick={toggle}
      aria-label={(saved ? 'Remove from favorites, ' : 'Add to favorites, ') + item.name}
    >
      <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

export function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      stopSound();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event)=>{event.preventDefault();close();}}
      aria-label={label}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-inner">
        <button className="icon-button dismiss" type="button" onClick={close} aria-label="Close">
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function MotionButton({ motion, toggle }: { motion: boolean; toggle: () => void }) {
  const Icon = motion ? Pause : Play;
  const label = motion ? 'Pause motion' : 'Play motion';
  return (
    <button
      type="button"
      className="icon-button motion-button"
      onClick={toggle}
      title={label}
      aria-label={label}
    >
      <Icon size={15} fill="currentColor" />
    </button>
  );
}

export function AudioCredit({ item }: { item: Meme }) {
  const [name, file, credit] = sounds[item.sound];
  return (
    <a href={'https://commons.wikimedia.org/wiki/File:' + file} target="_blank" rel="noreferrer">
      {name} · {credit}
    </a>
  );
}

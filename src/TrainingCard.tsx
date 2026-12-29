import { useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { Credit } from './Media';
import type { Card } from './trainingDeck';

export function TrainingCredit({ card }: { card: Card }) {
  if (card.original) return <Credit item={card.original} />;
  if (card.emoji)
    return (
      <>
        <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noreferrer">
          Google Noto
        </a>
        {' · '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
      </>
    );
  return (
    <a href="https://imgflip.com/" target="_blank" rel="noreferrer">
      Imgflip <ExternalLink size={12} />
    </a>
  );
}

export function TrainingCard({
  card,
  motion,
  ready,
  retry,
  local,
}: {
  card: Card;
  motion: boolean;
  ready: () => void;
  retry: () => void;
  local: () => void;
}) {
  const [src, setSrc] = useState(card.poster);
  const [status, setStatus] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [video, setVideo] = useState<'loading' | 'playing' | 'failed'>('loading');
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const freeze = src.endsWith('.gif') && !motion;
  useEffect(() => {
    if (status !== 'loading') return;
    const timer = setTimeout(() => setStatus('failed'), 12000);
    return () => clearTimeout(timer);
  }, [status, src]);
  useEffect(() => {
    if (!freeze || status !== 'ok' || !image.current || !canvas.current) return;
    const c = canvas.current;
    c.width = image.current.naturalWidth;
    c.height = image.current.naturalHeight;
    c.getContext('2d')?.drawImage(image.current, 0, 0);
  }, [freeze, status]);
  if (status === 'failed')
    return (
      <div className="train-failure">
        <strong>Media unavailable</strong>
        <span>Skip this card or use the local collection.</span>
        <button className="pill secondary" onClick={retry}>
          <RotateCcw size={16} />
          Retry
        </button>
        <button className="train-link" onClick={local}>
          Local only
        </button>
      </div>
    );
  return (
    <div className={'train-art' + (card.emoji ? ' emoji-art' : '') + (card.still ? ' still-art' : '')}>
      {status === 'loading' && <span className="train-loading">Loading media…</span>}
      <img
        src={src}
        alt={card.title}
        ref={image}
        referrerPolicy="no-referrer"
        style={{ visibility: freeze || (motion && video === 'playing') ? 'hidden' : 'visible' }}
        onLoad={() => {
          setStatus('ok');
          ready();
        }}
        onError={() => {
          if (!card.original && !card.still && !card.emoji && src === card.poster) {
            setSrc('https://i.imgflip.com/4/' + card.id + '.jpg');
          } else setStatus('failed');
        }}
      />
      {freeze && <canvas ref={canvas} aria-hidden="true" />}
      {card.loop && motion && video !== 'failed' && (
        <video
          playsInline
          autoPlay
          muted
          loop
          src={card.loop}
          onPlaying={() => setVideo('playing')}
          onError={() => setVideo('failed')}
        />
      )}
      {video === 'failed' && motion && (
        <span className="train-loading">Still preview · loop unavailable</span>
      )}
      {card.still && <strong>{card.title}</strong>}
    </div>
  );
}

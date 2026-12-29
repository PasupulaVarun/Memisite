import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CameraOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { captionColors, type CaptionSettings } from '../captionConfig';
import { downloadCapture } from '../captureImage';
import { cues, cueIds, type Cue } from '../reactionEngine';
import { demoArt, demoCaption, demoKey, drawDemo, firstArt, readDraft } from './demoCanvas';
import { Favorite } from './Media';
import type { Settings } from './Site';
import type { Meme } from './catalog';

const starters = ['animals-01', 'clay-05', 'campus-02', 'animals-02', 'clay-06', 'campus-21'];
const options = [
  ...starters.map((id) => demoArt.find((m) => m.id === id)!),
  ...demoArt.filter((m) => !starters.includes(m.id)),
];
const ideas = [
  demoCaption.text,
  'Me explaining why it worked yesterday',
  'When the group project becomes a solo project',
  'My code after I fixed one tiny bug',
  'The Wi-Fi came back at 11:59',
  'Bro said he tested it',
  'Me after one YouTube tutorial',
  'When the professor says “Surprise quiz”',
];

interface Props {
  initial?: Meme;
  settings?: Settings;
  useInStudio?: (item: Meme, caption: CaptionSettings, trigger: Cue) => void;
}

function startingDraft(initial?: Meme) {
  let saved = null;
  try {
    saved = readDraft(sessionStorage.getItem(demoKey));
  } catch {
    /* Optional per-tab draft. */
  }
  const item = initial && demoArt.includes(initial) ? initial : (saved?.item ?? firstArt);
  return {
    item,
    trigger: saved?.item === item ? saved.trigger : undefined,
    caption: saved?.caption ?? demoCaption,
  };
}

export default function Demo({ initial, settings, useInStudio }: Props) {
  const [draft, setDraft] = useState(() => startingDraft(initial));
  const { item, caption, trigger } = draft;
  const [page, setPage] = useState(() => Math.floor(options.indexOf(item) / 6));
  const [loaded, setLoaded] = useState<{ item: Meme; image: HTMLImageElement } | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [storage, setStorage] = useState(true);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = Math.ceil(options.length / 6);
  const ready = loaded?.item === item;
  useEffect(() => {
    let current = true;
    setFailed(false);
    const image = new Image();
    image.src = item.poster;
    Promise.all([
      image.decode(),
      document.fonts.load('800 72px "Bricolage Grotesque Variable"').catch(() => []),
    ])
      .then(() => {
        if (current) setLoaded({ image, item });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [item]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) {
      setFailed(true);
      return;
    }
    if (loaded?.item === item) drawDemo(ctx, loaded.image, caption);
  }, [item, loaded, caption]);

  function change(next: typeof draft, reset = false) {
    setDraft(next);
    setNotice('');
    // A link from the gallery seeds the first image. Don't override a newer tab draft on refresh.
    if (initial && location.hash.startsWith('#demo/') && (reset || next.item !== initial)) {
      history.replaceState(history.state, '', '#demo');
    }
    try {
      if (reset) sessionStorage.removeItem(demoKey);
      else
        sessionStorage.setItem(
          demoKey,
          JSON.stringify({ id: next.item.id, ...next.caption, trigger: next.trigger }),
        );
      setStorage(true);
    } catch {
      setStorage(false);
    }
  }
  function edit(patch: Partial<CaptionSettings>) {
    change({ ...draft, caption: { ...caption, ...patch } });
  }
  function download() {
    if (!canvas.current || busy || !ready || failed) return;
    setBusy(true);
    const failure = () => {
      setBusy(false);
      setNotice('Could not save the PNG. Your edit is still here. Try again.');
    };
    try {
      canvas.current.toBlob(async (blob) => {
        if (!blob) return failure();
        try {
          await downloadCapture(blob, 'memisite-' + item.id + '.png');
          setNotice('PNG requested. Check your downloads.');
          setBusy(false);
        } catch {
          failure();
        }
      }, 'image/png');
    } catch {
      failure();
    }
  }
  return (
    <main className="wrap quick" tabIndex={-1} id="main">
      <div className="quick-heading">
        <h1>Make a meme</h1>
        <span>
          <CameraOff size={16} /> Camera-free demo
        </span>
      </div>
      <div className="quick-grid">
        <section aria-label="Meme preview" className="quick-stage">
          <div className={'quick-art' + (caption.placement === 'top' ? ' text-top' : '')}>
            <canvas
              ref={canvas}
              width={1080}
              height={1080}
              role="img"
              aria-label={item.name + ' — ' + caption.text}
              hidden={!ready || failed}
            />
            {(!ready || failed) && (
              <p role="status">
                {failed ? 'Preview unavailable. Choose another reaction.' : 'Preparing preview…'}
              </p>
            )}
            {settings && (
              <Favorite
                item={item}
                saved={settings.saved.has(item.id)}
                toggle={() => settings.toggleSaved(item)}
              />
            )}
          </div>
          <div className="quick-credit">
            <strong>{item.name}</strong>
            <span>1080 × 1080 PNG</span>
          </div>
        </section>
        <section className="quick-tools" aria-label="Meme editor">
          <div className="quick-row">
            <h2>Pick a reaction</h2>
            <div className="quick-pages">
              <button aria-label="Previous reactions" onClick={() => setPage((page + count - 1) % count)}>
                <ChevronLeft size={18} />
              </button>
              <span>
                {page + 1} / {count}
              </span>
              <button aria-label="Next reactions" onClick={() => setPage((page + 1) % count)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="quick-picks">
            {options.slice(page * 6, page * 6 + 6).map((m) => (
              <button
                key={m.id}
                aria-label={m.name}
                title={m.name}
                aria-pressed={item === m}
                onClick={() => {
                  change({ ...draft, item: m });
                  settings?.play(m.sound);
                }}
              >
                <img src={m.poster} alt="" />
                {item === m && <Check size={17} strokeWidth={3} />}
              </button>
            ))}
          </div>
          {useInStudio ? (
            <label className="quick-tip quick-trigger">
              Trigger in Studio
              <select
                value={trigger ?? ''}
                onChange={(e) => change({ ...draft, trigger: (e.target.value as Cue) || undefined })}
              >
                <option value="">Auto · {cues[item.cue]}</option>
                {cueIds.map((id) => (
                  <option key={id} value={id}>
                    {cues[id]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="quick-tip">Choose from {options.length} images. Edit the caption below.</p>
          )}
          <div className="quick-row">
            <label htmlFor="quick-text">Your caption</label>
            <button
              className="quick-link"
              onClick={() => edit({ text: ideas[(ideas.indexOf(caption.text) + 1) % ideas.length] })}
            >
              <Shuffle size={15} /> Try a caption
            </button>
          </div>
          <div className="quick-input">
            <textarea
              id="quick-text"
              value={caption.text}
              maxLength={80}
              rows={2}
              placeholder="Type your own punchline…"
              onChange={(e) => edit({ text: e.target.value.replace(/[\r\n]+/g, ' ') })}
            />
            <small>{caption.text.length}/80</small>
          </div>
          <div className="quick-row quick-style">
            <div aria-label="Text color" role="group">
              {captionColors.map(({ label, value }) => (
                <button
                  key={value}
                  aria-label={label}
                  title={label}
                  aria-pressed={caption.color === value}
                  onClick={() => edit({ color: value })}
                >
                  <i style={{ background: value }} />
                </button>
              ))}
            </div>
            <div role="group" aria-label="Caption placement">
              {(['top', 'bottom'] as const).map((placement) => (
                <button
                  key={placement}
                  aria-pressed={caption.placement === placement}
                  onClick={() => edit({ placement })}
                >
                  {placement}
                </button>
              ))}
            </div>
          </div>
          <div className="quick-save">
            <button className="pill primary" disabled={busy || failed || !ready} onClick={download}>
              <Download size={18} />
              {busy ? 'Saving…' : 'Download PNG'}
            </button>
            {useInStudio && (
              <button
                className="pill secondary"
                onClick={() => useInStudio(item, caption, trigger ?? item.cue)}
              >
                Use in Studio <ArrowUpRight size={17} />
              </button>
            )}
          </div>
          {settings&&<button className="quick-link" onClick={()=>settings.editDemo(item,caption)}>Edit layers in Meme Lab <ArrowUpRight size={16}/></button>}
          <div className="quick-row quick-end">
            <small role="status">
              {notice || (storage ? 'Edits stay in this tab.' : 'Storage blocked. Save before leaving.')}
            </small>
            <button
              className="quick-link"
              onClick={() => {
                change({ item: firstArt, caption: demoCaption, trigger: undefined }, true);
                setPage(0);
              }}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

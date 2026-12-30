import { useEffect, useRef, useState, useLayoutEffect, type PointerEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Plus,
  Scissors,
  Sticker,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { captionColors } from '../captionConfig';
import {
  artwork,
  clips,
  mediaSource,
  clamp,
  kit,
  width,
  paint,
  layer,
  newProject,
  trim,
  hitTest,
  moveLayer,
  type Layer,
  type Hit,
  type Project,
  type Source,
} from './project';
import { downloadFile, loadPicture, loadSource, type Resource } from './labMedia';
import { openProject } from './workspace';
import { useDraft } from './useDraft';
import { Dialog } from './Media';
import { findMemes } from './catalog';

export default function Lab({ path, seed }: { path: string; seed?: Project }) {
  const [route, id] = path.split('/');
  const fresh = !route || route === 'new';
  const [project, set] = useState(() => (fresh ? (seed ?? newProject(id)) : null));
  const [error, fail] = useState(false);
  useEffect(() => {
    if (fresh) return;
    let active = true;
    openProject(route)
      .then((result) => {
        if (active) {
          set(result);
          if (!result) fail(true);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [route, fresh]);
  return (
    <main id="main" className="wrap work-page lab" tabIndex={-1}>
      {project ? (
        <Editor initial={project} />
      ) : error ? (
        <div className="space-empty">
          <h1>Project unavailable</h1>
          <p>This draft may have been removed or saved in a different browser.</p>
          <a className="pill primary" href="#space">
            My Space
          </a>
        </div>
      ) : (
        <p role="status">Opening project…</p>
      )}
    </main>
  );
}
function MediaPicker({ pick, close }: { pick: (source: Source) => void; close: () => void }) {
  const [search, set] = useState('');
  const [video, mode] = useState(false);
  const [limit, setLimit] = useState(36);
  const visible = findMemes(search, 'All', undefined, video ? clips : artwork);
  return (
    <Dialog label="Choose media" close={close}>
      <div className="lab-picker">
        <h2>Choose media</h2>
        <div className="topic-chips">
          <button aria-pressed={!video} onClick={() => {mode(false);setLimit(36)}}>
            Images
          </button>
          <button aria-pressed={video} onClick={() => {mode(true);setLimit(36)}}>
            Videos
          </button>
        </div>
        <input
          type="search"
          className="work-input"
          value={search}
          placeholder="Find a template…"
          aria-label="Find a template"
          onChange={(e) => {set(e.target.value);setLimit(36)}}
        />
        <div>
          {visible.slice(0,limit).map((m) => (
            <button key={m.id} onClick={() => pick(mediaSource(m.id))}>
              <img src={m.poster} loading="lazy" alt="" />
              {m.name}
            </button>
          ))}
        </div>
        {visible.length > limit && <button className="pill secondary" onClick={()=>setLimit(n=>n+36)}>More templates</button>}
        {!visible.length && <p>No matches. Try another search.</p>}
      </div>
    </Dialog>
  );
}
const seconds = (v: number) => v.toFixed(2) + 's';
function Editor({ initial }: { initial: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const {
    draft: p,
    update,
    prepare,
    status,
    failed,
    copy,
    copying,
    latest,
    flush,
  } = useDraft(initial, canvas);
  const [selected, select] = useState<string | undefined>(initial.layers[0]?.id);
  const [resource, setResource] = useState<Resource | null>(null);
  const [busy, loading] = useState(true);
  const [time, setTime] = useState(0);
  const [playing, play] = useState(false);
  const [media, pick] = useState(false);
  const [adding, add] = useState(false);
  const [error, fail] = useState('');
  const [message, notify] = useState('');
  const [isExporting, exporting] = useState(false);
  const [images, ready] = useState(new Map<string, HTMLImageElement>());
  const [bound, setBound] = useState<Hit>();
  const [redo, setRedo] = useState<Layer[][]>([]);
  const [undo, setUndo] = useState<Layer[][]>([]);
  const mini = useRef<HTMLCanvasElement>(null);
  const uploader = useRef<HTMLInputElement>(null);
  const hits = useRef<Hit[]>([]);
  const drag = useRef<{ id: string; pointer: number; dx: number; dy: number; started: boolean } | null>(null);
  const request = useRef<AbortController>();
  const recording = useRef<AbortController>();
  const active = useRef<Resource>();
  const video = resource?.asset instanceof HTMLVideoElement ? resource.asset : null;
  const duration = p.source.duration;
  const current = p.layers.find((l) => l.id === selected);
  const [formats, setFormats] = useState<string[]>();
  const [type, setType] = useState('');
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!video) return;
    let cancelled = false;
    import('./encode')
      .then((module) => module.formats())
      .catch(() => [] as string[])
      .then((result) => {
        if (!cancelled) {
          setFormats(result);
          setType(result[0] ?? '');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [video]);
  const locked = busy || isExporting || copying;
  const stickersReady = p.layers.every((l) => l.kind === 'text' || images.has(l.value));
  async function load(source: Source, replace: boolean) {
    request.current?.abort();
    const task = (request.current = new AbortController());
    fail('');
    notify('');
    loading(true);
    pick(false);
    play(false);
    active.current?.asset instanceof HTMLVideoElement && active.current.asset.pause();
    try {
      const next = await loadSource(source, task.signal);
      if (task.signal.aborted) {
        next.free();
        return;
      }
      active.current?.free();
      active.current = next;
      if (replace)
        update({
          source: { ...source, duration: next.duration },
          fit: 'contain',
          inPoint: 0,
          outPoint: next.duration,
          name: latest.current.name === latest.current.source.title ? source.title : latest.current.name,
        });
      else if (next.duration && !source.duration)
        prepare({ source: { ...source, duration: next.duration }, inPoint: 0, outPoint: next.duration });
      const at = replace ? 0 : initial.inPoint;
      if (next.asset instanceof HTMLVideoElement && at) next.asset.currentTime = at;
      setTime(at);
      setResource(next);
    } catch {
      if (!task.signal.aborted)
        fail('Could not open this media. Try a JPEG, PNG, WebP, MP4 or WebM your browser can play.');
    } finally {
      if (!task.signal.aborted) loading(false);
    }
  }
  useEffect(() => {
    void load(initial.source, false);
    let live = true;
    void Promise.all(
      kit.map(async (name) => [name, await loadPicture('/stickers/' + name + '.svg')] as const),
    )
      .then((rows) => {
        if (live) ready(new Map(rows));
      })
      .catch(() => {
        if (live) fail('Sticker pack unavailable. Reload or remove stickers before export.');
      });
    return () => {
      live = false;
      request.current?.abort();
      recording.current?.abort();
      active.current?.free();
      active.current = undefined;
    };
  }, []);
  function render() {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !resource) return;
    const t = video?.currentTime ?? 0;
    hits.current = paint(ctx, p, resource.asset, images, t);
    if (mini.current && canvas.current && (!playing || mini.current.offsetWidth))
      mini.current.getContext('2d')?.drawImage(canvas.current, 0, 0, 240, 240);
    if (video) setTime(t);
    if (!playing && !isExporting) setBound(hits.current.find((h) => h.layer.id === selected));
  }
  useLayoutEffect(() => {
    if (isExporting) return;
    let handle = 0;
    function tick() {
      if (video && playing && (video.currentTime >= p.outPoint || video.ended)) {
        video.pause();
        play(false);
        if (video.currentTime > p.outPoint) video.currentTime = p.outPoint;
      } else if (playing) handle = requestAnimationFrame(tick);
      render();
    }
    tick();
    video?.addEventListener('seeked', render);
    return () => {
      cancelAnimationFrame(handle);
      video?.removeEventListener('seeked', render);
    };
  }, [resource, p, selected, playing, isExporting, images]);
  function pause() {
    video?.pause();
    play(false);
  }
  function scrub(t: number) {
    if (!video) return;
    pause();
    video.currentTime = t;
    setTime(t);
  }
  async function preview() {
    if (!video) return;
    if (playing) {
      pause();
      return;
    }
    if (video.currentTime < p.inPoint || video.currentTime >= p.outPoint - 0.025)
      video.currentTime = p.inPoint;
    try {
      await video.play();
      if (!video.paused) play(true);
    } catch {
      fail('Playback failed. Try another clip.');
    }
  }
  function changeTrim(handle: 'in' | 'out', value: number) {
    const next = trim(
      handle === 'in' ? value : p.inPoint,
      handle === 'out' ? value : p.outPoint,
      duration,
      handle,
    );
    update(next);
    scrub(handle === 'in' ? next.inPoint : next.outPoint);
  }
  function stack(next: Layer[], key = selected, history = true) {
    if (history) {
      const previous = latest.current.layers;
      setUndo((old) => [...old.slice(-29), previous]);
      setRedo([]);
    }
    update({ layers: next });
    select(key);
  }
  function restore(back: boolean) {
    const list = back ? undo : redo;
    const next = list.at(-1);
    if (!next) return;
    (back ? setRedo : setUndo)((old) => [...old, p.layers]);
    (back ? setUndo : setRedo)(list.slice(0, -1));
    stack(next, next.find((l) => l.id === selected)?.id ?? next.at(-1)?.id, false);
  }
  function patch(id: string, delta: Partial<Layer>, history = true) {
    stack(
      latest.current.layers.map((l) => (l.id === id ? { ...l, ...delta } : l)),
      id,
      history,
    );
  }
  function insert(l: Layer) {
    if (p.layers.length >= 16) return;
    pause();
    add(false);
    stack([...p.layers, l], l.id);
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  function startDrag(e: PointerEvent<HTMLCanvasElement>) {
    if (locked || !e.isPrimary) return;
    const { x, y } = point(e),
      l = hitTest(hits.current, x, y);
    if (!l) return;
    pause();
    select(l.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, id: l.id, dx: x - l.x, dy: y - l.y, started: false };
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || locked || d.pointer !== e.pointerId) return;
    const { x, y } = point(e);
    patch(d.id, { x: clamp(x - d.dx, 0.02, 0.98), y: clamp(y - d.dy, 0.02, 0.98) }, !d.started);
    d.started = true;
  }
  function importFile(file?: File) {
    if (!file) return;
    if (
      !['image/png', 'image/webp', 'image/jpeg', 'video/webm', 'video/mp4', 'video/quicktime'].includes(
        file.type,
      ) ||
      !file.size ||
      file.size > 64 * 1024 * 1024
    ) {
      fail('Choose a PNG, WebP, JPEG, WebM, MP4 or MOV up to 64 MB.');
      return;
    }
    void load(
      {
        kind: file.type.startsWith('video') ? 'video' : 'image',
        title: file.name.split('.').slice(0, -1).join('.').slice(0, 48) || 'My upload',
        duration: 0,
        file,
      },
      true,
    );
  }
  async function output(clip: boolean) {
    if (!resource || !canvas.current || locked) return;
    pause();
    flush();
    fail('');
    notify('');
    setProgress(0);
    exporting(true);
    const task = (recording.current = new AbortController());
    try {
      const blob =
        clip && video
          ? await (await import('./encode')).encode(p, video, images, type, task.signal, setProgress)
          : await new Promise<Blob>((resolve, reject) =>
              canvas.current!.toBlob((data) => (data ? resolve(data) : reject()), 'image/png'),
            );
      if (task.signal.aborted) return;
      const ext = blob.type.split('/')[1];
      downloadFile(
        blob,
        'memisite-' + (p.name.replace(/[^a-z0-9]+/gi, '-').slice(0, 50) || 'meme') + '.' + ext,
      );
      notify('Download requested · ' + ext.toUpperCase());
    } catch {
      if (!task.signal.aborted)
        fail(
          clip
            ? 'Video export stopped. Try a shorter clip, a different format or a PNG frame.'
            : 'Could not export. Wait for the image and try again.',
        );
    } finally {
      if (task.signal.aborted) notify('Export cancelled');
      exporting(false);
      recording.current = undefined;
    }
  }
  const atLimit = p.layers.length >= 16;
  return (
    <>
      <header className="work-title">
        <div>
          <h1>Meme Lab</h1>
          <span className="work-note" role="status">
            {!failed && status === 'Saved on device' && <Check size={15} />} {status}
          </span>
        </div>
        <a className="pill secondary" href="#space">
          <FolderOpen size={18} /> My Space
        </a>
      </header>
      <div className="lab-grid">
        <section className="lab-left" aria-label="Preview">
          <div className="lab-stage">
            <div className="lab-square">
              <canvas
                ref={canvas}
                width={width}
                height={width}
                aria-label="Drag layers on your meme"
                tabIndex={0}
                onPointerDown={startDrag}
                onPointerMove={move}
                onLostPointerCapture={() => {
                  drag.current = null;
                }}
                onKeyDown={(e) => {
                  if (
                    !current ||
                    locked ||
                    !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const step = e.shiftKey ? 0.05 : 0.01;
                  patch(current.id, {
                    x: clamp(
                      current.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
                      0.02,
                      0.98,
                    ),
                    y: clamp(
                      current.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0),
                      0.02,
                      0.98,
                    ),
                  });
                }}
              />
              {bound && !playing && !isExporting && (
                <div
                  className="lab-selection"
                  style={{
                    left: bound.layer.x * 100 + '%',
                    top: bound.layer.y * 100 + '%',
                    width: (bound.w / width) * 100 + '%',
                    height: (bound.h / width) * 100 + '%',
                    transform: 'translate(-50%,-50%) rotate(' + bound.layer.rotation + 'deg)',
                  }}
                />
              )}
              {busy && <span className="lab-busy">Loading media…</span>}
            </div>
          </div>
          {video && duration > 0 ? (
            <fieldset className="trim-panel" disabled={locked}>
              <div>
                <button onClick={preview} aria-label={playing ? 'Pause clip' : 'Play trim'}>
                  {playing ? <Pause /> : <Play />}
                </button>
                <input
                  type="range"
                  aria-label="Playhead"
                  min="0"
                  max={duration}
                  step=".01"
                  value={time}
                  onChange={(e) => scrub(+e.target.value)}
                />
                <span>{seconds(time)}</span>
              </div>
              <div className="clip-strip">
                <div
                  style={{
                    left: (p.inPoint / duration) * 100 + '%',
                    right: (1 - p.outPoint / duration) * 100 + '%',
                  }}
                />
              </div>
              {(['in', 'out'] as const).map((handle) => (
                <label key={handle}>
                  {handle === 'in' ? 'Start' : 'End'}
                  <input
                    type="range"
                    min="0"
                    max={duration}
                    step=".01"
                    aria-label={'Trim ' + handle}
                    value={handle === 'in' ? p.inPoint : p.outPoint}
                    onChange={(e) => changeTrim(handle, +e.target.value)}
                  />
                  <span>{seconds(handle === 'in' ? p.inPoint : p.outPoint)}</span>
                </label>
              ))}
              <small>
                <Scissors size={14} /> {seconds(p.outPoint - p.inPoint)} selected · Silent export
              </small>
            </fieldset>
          ) : (
            <p className="work-note">Drag layers to position them, or focus the canvas and use arrow keys.</p>
          )}
          <div className="lab-out">
            {isExporting ? (
              <>
                <span role="status">Exporting {video ? progress + '%' : 'PNG'}…</span>
                <button className="pill secondary" onClick={() => recording.current?.abort()}>
                  Cancel export
                </button>
              </>
            ) : (
              <>
                {video && formats && formats.length > 1 && (
                  <select
                    className="work-input"
                    aria-label="Export format"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    {formats.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
                {video && type && (
                  <button
                    aria-label={'Export ' + type}
                    className="pill primary"
                    disabled={locked || !stickersReady || p.outPoint - p.inPoint > 90}
                    onClick={() => output(true)}
                  >
                    <Download size={17} /> {formats && formats.length > 1 ? 'Export' : 'Export ' + type}
                  </button>
                )}
                <button
                  className={'pill ' + (video && type ? 'secondary' : 'primary')}
                  disabled={locked || !resource || !stickersReady}
                  onClick={() => output(false)}
                >
                  <Download size={17} />
                  {video ? 'Save frame' : 'Download PNG'}
                </button>
              </>
            )}
          </div>
          {video && p.outPoint - p.inPoint > 90 && (
            <p className="work-note">Trim to 90 seconds or less to keep the download in memory.</p>
          )}
          {video && !formats && <p className="work-note">Checking export support…</p>}
          {video && formats && !type && (
            <p className="work-note">
              Video recording is unavailable in this browser. Save a frame or reopen the project in a
              supported browser.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {message && (
            <p className="work-note" role="status">
              {message}
            </p>
          )}
        </section>
        <fieldset disabled={locked} className="lab-tools">
          <div className="lab-name">
            <input
              className="work-input"
              value={p.name}
              placeholder="Untitled"
              aria-label="Project name"
              maxLength={48}
              onChange={(e) => update({ name: e.target.value })}
            />
            {status === 'Edits autosave here' ? (
              <button
                className="pill secondary"
                onClick={() => {
                  update({});
                  flush();
                }}
              >
                Save draft
              </button>
            ) : (
              <button className="icon-button" onClick={copy} title="Save a copy" aria-label="Save a copy">
                <Copy size={18} />
              </button>
            )}
          </div>
          <div className="lab-buttons">
            <button
              onClick={() => {
                pause();
                pick(true);
              }}
            >
              <ImageIcon /> Templates
            </button>
            <button onClick={() => uploader.current?.click()}>
              <Upload /> Import
            </button>
            <button onClick={() => update({ fit: p.fit === 'cover' ? 'contain' : 'cover' })}>
              {p.fit === 'cover' ? 'Fit inside' : 'Fill square'}
            </button>
          </div>
          <input
            type="file"
            hidden
            ref={uploader}
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
            onChange={(e) => {
              importFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <p className="work-note">
            Photos and videos up to 64 MB. Your edits and imported files save in this browser.
          </p>
          <div className="mini-preview">
            <canvas width="240" height="240" ref={mini} aria-hidden="true" />
            <button onClick={() => canvas.current?.scrollIntoView({ block: 'center' })}>
              Back to canvas <ArrowUp size={16} />
            </button>
          </div>
          <div className="layer-head">
            <h2>
              <Layers size={20} /> Layers
            </h2>
            <div>
              <button disabled={!undo.length} onClick={() => restore(true)}>
                Undo
              </button>
              <button disabled={!redo.length} onClick={() => restore(false)}>
                Redo
              </button>
            </div>
          </div>
          <div className="lab-buttons">
            <button
              disabled={atLimit}
              onClick={() =>
                insert(layer('text', 'YOUR CAPTION', 0.5, p.source.mediaId?.startsWith('card-') ? 0.52 : 0.2))
              }
            >
              <Plus />
              <Type /> Text
            </button>
            <button disabled={atLimit} aria-expanded={adding} onClick={() => add(!adding)}>
              <Plus />
              <Sticker /> Sticker
            </button>
          </div>
          {adding && (
            <div className="lab-stickers">
              {kit.map((s) => (
                <button
                  key={s}
                  aria-label={'Add ' + s.replaceAll('-', ' ')}
                  onClick={() => insert(layer('sticker', s))}
                >
                  <img alt="" src={'/stickers/' + s + '.svg'} />
                </button>
              ))}
            </div>
          )}
          {atLimit && <small>16 layers. Remove one to add another.</small>}
          <div className="layer-list">
            {[...p.layers].reverse().map((l) => (
              <button
                key={l.id}
                aria-pressed={selected === l.id}
                onClick={() => {
                  select(l.id);
                  if (video && (time < l.from * duration || time > l.to * duration))
                    scrub((duration * (l.from + l.to)) / 2);
                }}
              >
                {l.kind === 'text' ? (
                  <Type size={17} />
                ) : (
                  <img src={'/stickers/' + l.value + '.svg'} alt="" />
                )}
                <span>{l.kind === 'text' ? l.value || 'Text' : l.value.replaceAll('-', ' ')}</span>
              </button>
            ))}
          </div>
          {!current && <p className="work-note">Add text or a sticker to begin.</p>}
          {current && (
            <div className="layer-edit">
              {current.kind === 'text' && (
                <>
                  <textarea
                    className="work-input"
                    value={current.value}
                    maxLength={120}
                    aria-label="Layer text"
                    onChange={(e) => patch(current.id, { value: e.target.value })}
                  />
                  <div className="layer-colors">
                    {captionColors.map((c) => (
                      <button
                        key={c.value}
                        aria-label={c.label + ' text'}
                        aria-pressed={current.color.toLowerCase() === c.value}
                        style={{ background: c.value }}
                        onClick={() => patch(current.id, { color: c.value })}
                      />
                    ))}
                  </div>
                </>
              )}
              {(['size', 'rotation'] as const).map((k) => (
                <label key={k}>
                  {k === 'size' ? 'Size' : 'Rotate'}
                  <input
                    type="range"
                    min={k === 'size' ? (current.kind === 'text' ? 32 : 95) : -180}
                    max={k === 'size' ? (current.kind === 'text' ? 156 : 800) : 180}
                    value={current[k]}
                    onChange={(e) => patch(current.id, { [k]: +e.target.value })}
                  />
                  <output>
                    {current[k]}
                    {k === 'size' ? 'px' : '°'}
                  </output>
                </label>
              ))}
              {video &&
                duration > 0 &&
                (['from', 'to'] as const).map((k) => (
                  <label key={k}>
                    {k === 'from' ? 'Show' : 'Hide'}
                    <input
                      type="range"
                      aria-label={k === 'from' ? 'Layer start' : 'Layer end'}
                      min="0"
                      max="1"
                      step=".01"
                      value={current[k]}
                      onChange={(e) => {
                        const v =
                          k === 'from'
                            ? Math.min(+e.target.value, current.to - 0.01)
                            : Math.max(+e.target.value, current.from + 0.01);
                        patch(current.id, { [k]: v });
                        scrub(duration * (v + (k === 'from' ? 0.002 : -0.002)));
                      }}
                    />
                    <output>{seconds(current[k] * duration)}</output>
                  </label>
                ))}
              <div className="lab-buttons">
                <button
                  aria-label="Move forward"
                  disabled={p.layers.at(-1) === current}
                  onClick={() => stack(moveLayer(p.layers, current.id, 1))}
                >
                  <ArrowUp />
                </button>
                <button
                  aria-label="Move backward"
                  disabled={p.layers[0] === current}
                  onClick={() => stack(moveLayer(p.layers, current.id, -1))}
                >
                  <ArrowDown />
                </button>
                <button
                  aria-label="Duplicate layer"
                  disabled={atLimit}
                  onClick={() =>
                    insert({
                      ...current,
                      id: crypto.randomUUID(),
                      y: current.y > 0.82 ? current.y - 0.14 : current.y + 0.14,
                    })
                  }
                >
                  <Copy />
                </button>
                <button
                  aria-label="Remove layer"
                  onClick={() => {
                    const next = p.layers.filter((l) => l !== current);
                    stack(next, next.at(-1)?.id);
                    if (!next.length) select(undefined);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          )}
        </fieldset>
      </div>
      {media && <MediaPicker pick={(s) => load(s, true)} close={() => pick(false)} />}
    </>
  );
}

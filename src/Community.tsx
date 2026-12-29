import { localTest } from './localTest';
import { useEffect, useRef, useState } from 'react';
import { Check, Flag, RefreshCw, Trash2, Upload, Users } from 'lucide-react';
import { type Cue, cues, cueIds } from '../reactionEngine';
import type { Meme } from './catalog';
import { Dialog, Media } from './Media';
import { removalKey, type Feed } from './community';
import { maxSelection, prepareUpload } from './prepareUpload';

interface Props {
  feed: Feed;
  community: boolean;
  toggle: (active: boolean) => void;
  useMeme: (m: Meme) => void;
}
const accepted = 'image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/quicktime,video/webm';
export function CommunityTools({ feed, community, toggle, useMeme }: Props) {
  const [open, setOpen] = useState(false);
  if (localTest) return <p className="shared-note">Local test · Bundled media only. Community sharing is off.</p>;
  return (
    <>
      <div className="community-tools">
        <button
          aria-pressed={community}
          onClick={() => {
            toggle(!community);
            if (!community) void feed.refresh();
          }}
        >
          <Users size={16} />
          Community {feed.items.length || ''}
        </button>
        <button onClick={() => setOpen(true)}>
          <Upload size={16} />
          Upload meme
        </button>
        {community && (
          <button title="Reload community" aria-label="Reload community" onClick={() => void feed.refresh()}>
            <RefreshCw size={15} />
          </button>
        )}
      </div>
      {community && (
        <small className="shared-note" role="status">
          {feed.status === 'loading'
            ? 'Loading the shared library…'
            : feed.status === 'error'
              ? 'Could not refresh uploads. Try reloading the community.'
              : !feed.items.length
                ? 'No shared memes here yet. Upload the first one.'
                : 'Public posts from other people. Open a preview in the library to report a post.'}
        </small>
      )}
      {open && (
        <UploadDialog
          feed={feed}
          close={() => setOpen(false)}
          shared={() => toggle(true)}
          useMeme={(m) => {
            setOpen(false);
            useMeme(m);
          }}
        />
      )}
    </>
  );
}
function UploadDialog({
  feed,
  shared,
  close,
  useMeme,
}: {
  feed: Feed;
  shared: () => void;
  close: () => void;
  useMeme: (m: Meme) => void;
}) {
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [cue, setCue] = useState<Cue>('smile');
  const [permission, setPermission] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<{ meme: Meme; persistent: boolean }>();
  const box = useRef<HTMLDivElement>(null);
  const invalid = () => {
    setReady(false);
    setError('Cannot preview this file. Try another format.');
  };
  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  function choose(next?: File) {
    setReady(false);
    setError('');
    setPermission(false);
    setFile(undefined);
    if (!next) return;
    if (!accepted.split(',').includes(next.type) || !next.size) {
      setError('Choose a supported image, GIF or video.');
      return;
    }
    if (next.size > maxSelection) {
      setError('Choose a file up to 64 MB.');
      return;
    }
    setFile(next);
  }
  async function publish() {
    const preview = box.current?.querySelector('img,video') as HTMLVideoElement | HTMLImageElement | null;
    if (!file || !permission || !preview || !name.trim() || !ready || busy) return;
    setError('');
    try {
      setBusy('Preparing media…');
      const body = await prepareUpload(file, preview);
      setBusy('Publishing…');
      const published = await feed.publish(body, name, cue, file.type === 'image/gif');
      setResult(published);
      shared();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed. Try again.');
    } finally {
      setBusy('');
    }
  }
  return (
    <Dialog
      label="Upload meme"
      close={() => {
        if (!busy) close();
      }}
    >
      {result ? (
        <div className="guide upload-form">
          <h2>Published to Community</h2>
          <div className="upload-preview">
            <Media item={result.meme} motion={false} eager />
          </div>
          <p>
            Anyone can use “{result.meme.name}” with {cues[result.meme.cue].toLowerCase()}.
            {result.persistent
              ? ' You can remove it from this browser in the meme library.'
              : ' Removal is available for this session only.'}
          </p>
          <button className="pill primary" onClick={() => useMeme(result.meme)}>
            Use in Studio
          </button>
          <button className="pill secondary" onClick={close}>
            View community
          </button>
        </div>
      ) : (
        <form
          className="guide upload-form"
          onSubmit={(e) => {
            e.preventDefault();
            void publish();
          }}
        >
          <h2>Share a meme</h2>
          {import.meta.env.DEV && (
            <small>Development mode. Posts are local and disappear when this server restarts.</small>
          )}
          <label className="upload-file">
            <Upload size={20} />
            {file?.name || 'Choose a photo, GIF or video'}
            <input
              type="file"
              accept={accepted}
              aria-label="Choose meme file"
              disabled={!!busy}
              onChange={(e) => choose(e.currentTarget.files?.[0])}
            />
          </label>
          {url && file && (
            <div ref={box} className="upload-preview">
              {file.type.startsWith('video/') ? (
                <video
                  key={url}
                  src={url}
                  playsInline
                  controls
                  muted
                  preload="auto"
                  onLoadedData={() => setReady(true)}
                  onError={invalid}
                />
              ) : (
                <img
                  key={url}
                  src={url}
                  alt="Your upload preview"
                  onLoad={() => setReady(true)}
                  onError={invalid}
                />
              )}
            </div>
          )}
          <small>
            JPG, PNG, WebP, AVIF, GIF, MP4, MOV or WebM. Up to 64 MB. Larger files need browser compression.
            Animation uses the first 8 seconds without sound.
          </small>
          <label>
            Title
            <input
              placeholder="Give your meme a name"
              required
              maxLength={60}
              disabled={!!busy}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Reaction
            <select value={cue} disabled={!!busy} onChange={(e) => setCue(e.target.value as Cue)}>
              {cueIds.map((k) => (
                <option value={k} key={k}>
                  {cues[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="share-agree">
            <input
              required
              type="checkbox"
              disabled={!!busy}
              checked={permission}
              onChange={(e) => setPermission(e.target.checked)}
            />
            I have the right and everyone’s permission to share this publicly for reuse. No private or
            explicit content.
          </label>
          <small>
            Only the chosen file, title and pose are shared. Keep this browser’s site data to remove your
            post.
          </small>
          {error && <p role="alert">{error}</p>}
          <button
            className="pill primary"
            type="submit"
            disabled={!permission || !name.trim() || !ready || !!busy}
          >
            {busy || 'Publish to community'}
          </button>
        </form>
      )}
    </Dialog>
  );
}

export function PostAction({ item, feed, done }: { item: Meme; feed: Feed; done: () => void }) {
  const owned = !!removalKey(item.id);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    try {
      await feed.moderate(item.id, owned ? 'delete' : 'report');
      done();
    } catch {
      setError('Could not update this post. Retry in a moment.');
      setBusy(false);
    }
  }
  return (
    <div className="post-actions">
      <button disabled={busy} onClick={() => void submit()}>
        {confirm ? <Check size={16} /> : owned ? <Trash2 size={16} /> : <Flag size={16} />}
        {owned
          ? confirm
            ? 'Remove for everyone'
            : 'Delete my upload'
          : confirm
            ? 'Report and hide'
            : 'Report post'}
      </button>
      {confirm && (
        <button disabled={busy} onClick={() => setConfirm(false)}>
          Cancel
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

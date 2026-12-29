import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { writerFor } from './workspace';
import type { Project } from './project';

function thumbnail(canvas: HTMLCanvasElement | null) {
  if (!canvas) return '';
  try {
    const out = document.createElement('canvas');
    out.width = out.height = 324;
    out.getContext('2d')?.drawImage(canvas, 0, 0, 324, 324);
    return out.toDataURL('image/jpeg', 0.77);
  } catch {
    return '';
  }
}

export function useDraft(initial: Project, canvas: RefObject<HTMLCanvasElement>) {
  const [draft, set] = useState(initial);
  const [save] = useState(() => writerFor(initial));
  const [status, say] = useState(initial.updated ? 'Saved on device' : 'Edits autosave here');
  const [failed, setFailed] = useState(false);
  const pending = useRef<Project | null>(null);
  const latest = useRef(initial);
  const timer = useRef(0);
  const mounted = useRef(false);
  const [route] = useState(() => location.hash);
  const [copying, setCopying] = useState(false);
  function flush() {
    clearTimeout(timer.current);
    const snapshot = pending.current;
    if (!snapshot) return;
    pending.current = null;
    void save(snapshot, thumbnail(canvas.current))
      .then(() => {
        if (!mounted.current) return;
        if (location.hash === route && route !== '#lab/' + snapshot.id)
          history.replaceState(history.state, '', '#lab/' + snapshot.id);
        if (snapshot === latest.current) {
          setFailed(false);
          say('Saved on device');
        }
      })
      .catch((e) => {
        if (mounted.current) {
          setFailed(true);
          say(
            e instanceof Error && e.message.includes('another tab')
              ? e.message
              : 'Save failed. Export before leaving.',
          );
        }
      });
  }
  useLayoutEffect(() => {
    mounted.current = true;
    const hide = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => {
      mounted.current = false;
      flush();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', flush);
    };
  }, []);
  function prepare(patch: Partial<Project>) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    set(next);
  }
  function update(patch: Partial<Project>) {
    const next = { ...latest.current, ...patch };
    latest.current = pending.current = next;
    set(next);
    say('Saving…');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 330);
  }
  async function copy() {
    flush();
    setCopying(true);
    const next = {
      ...latest.current,
      id: crypto.randomUUID(),
      updated: 0,
      name: (latest.current.name || 'Untitled').slice(0, 40) + ' copy',
    };
    try {
      await writerFor(next)(next, thumbnail(canvas.current));
      if (mounted.current) location.hash = 'lab/' + next.id;
    } catch {
      setFailed(true);
      say('Cannot save a copy. Check device storage.');
    } finally {
      if (mounted.current) setCopying(false);
    }
  }
  return { draft, update, prepare, status, failed, copy, copying, latest, flush };
}

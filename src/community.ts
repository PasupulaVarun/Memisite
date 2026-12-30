import { localTest } from './localTest';
import { useCallback, useEffect, useRef, useState } from 'react';
import { byId, isShared, sounds, type Meme } from './catalog';
import { cueIds } from '../reactionEngine';

const endpoint = '/api/community';
const hiddenKey = 'memisite:reported:v1';
const ownerKey = 'memisite:published:v1:';
const sessionKeys = new Map<string, string>();
const hidden = new Set<string>();
try {
  const previous = JSON.parse(localStorage.getItem(hiddenKey) || '[]');
  if (Array.isArray(previous)) previous.filter(isShared).forEach((id) => hidden.add(id));
} catch {
  /* Storage is optional for browsing and reporting. */
}

export function sharedMeme(raw: unknown): Meme | null {
  const row = raw as Partial<Meme> | null;
  if (
    !row ||
    !isShared(row.id) ||
    !row.cue ||
    !cueIds.includes(row.cue) ||
    typeof row.name !== 'string' ||
    !row.name.trim() ||
    row.name.length > 60 ||
    !(row.type === 'GIF' || row.type === 'Video' || row.type === 'Image')
  )
    return null;
  const src = endpoint + '?id=' + row.id + '&asset=';
  const sound = ['like', 'peace', 'love', 'wave'].includes(row.cue)
    ? 'applause'
    : ['brow', 'surprise', 'tilt'].includes(row.cue)
      ? 'gasp'
      : ['fist', 'down', 'point'].includes(row.cue)
        ? 'boom'
        : 'laugh';
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    cue: row.cue,
    sound,
    tags: 'community shared upload ' + sounds[sound][0],
    poster: src + 'poster',
    loop: row.type === 'Image' ? undefined : src + 'loop',
    credit: 'Community',
  };
}

export function removalKey(id: string) {
  try {
    return localStorage.getItem(ownerKey + id) ?? sessionKeys.get(id);
  } catch {
    return sessionKeys.get(id);
  }
}
export async function api(url: string, options?: RequestInit) {
  const response = await fetch(url, { ...options, cache: 'no-store', signal: AbortSignal.timeout(60000) });
  if (response.status === 413) throw new Error('File too large. Try a shorter clip or a smaller image.');
  const body = await response.json().catch(() => null);
  if (!body || !response.ok)
    throw new Error(body?.error || 'Could not reach the shared library. Please retry.');
  return body;
}

export function useCommunity(page: string) {
  const [items, setItems] = useState<Meme[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const sequence = useRef(0);
  const replace = useCallback((list: Meme[]) => {
    for (const id of byId.keys()) if (isShared(id)) byId.delete(id);
    for (const m of list) byId.set(m.id, m);
    setItems(list);
    setStatus('ready');
  }, []);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const { items: rows } = await api(endpoint);
      if (!Array.isArray(rows)) throw Error('Invalid response');
      const valid = rows.map(sharedMeme).filter((m): m is Meme => !!m && !hidden.has(m.id));
      if (sequence.current === request) replace(valid);
    } catch {
      if (sequence.current === request) setStatus('error');
    }
  }, [replace]);
  useEffect(() => {
    if (localTest || page==='match' || page==='lab' || page==='arena' || page==='space' || page === 'home' || page === 'train' || page === 'demo') return;
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      sequence.current++;
      window.removeEventListener('focus', refresh);
    };
  }, [page, refresh]);

  async function publish(file: Blob, name: string, cue: string, asGif: boolean) {
    const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    // Make sure this browser can retain a removal capability before sharing publicly.
    try {
      localStorage.setItem(ownerKey + 'check', '1');
      localStorage.removeItem(ownerKey + 'check');
    } catch {
      throw Error('Allow browser storage so you can remove your post later.');
    }
    const { item } = await api(endpoint, {
      method: 'POST',
      body: new Blob([file], { type: 'application/octet-stream' }),
      headers: {
        'X-Memisite-Action': 'publish',
        'X-Memisite-Name': encodeURIComponent(name.trim()),
        'X-Memisite-Consent': 'public',
        'X-Memisite-Cue': cue,
        'X-Memisite-Key': key,
        'X-Memisite-Format': asGif ? 'GIF' : 'auto',
      },
    });
    const meme = sharedMeme(item);
    if (!meme) throw Error('Invalid upload response. Refresh the shared library.');
    sessionKeys.set(meme.id, key);
    let persistent = true;
    try {
      localStorage.setItem(ownerKey + meme.id, key);
    } catch {
      persistent = false;
    }
    sequence.current++;
    replace([meme, ...items.filter((m) => m.id !== meme.id)]);
    return { meme, persistent };
  }
  async function moderate(id: string, action: 'delete' | 'report') {
    await api(endpoint + '?id=' + id, {
      method: 'POST',
      headers: {
        'X-Memisite-Action': action,
        ...(action === 'delete' ? { 'X-Memisite-Key': removalKey(id) || '' } : {}),
      },
    });
    sessionKeys.delete(id);
    hidden.add(id);
    try {
      localStorage.removeItem(ownerKey + id);
      localStorage.setItem(hiddenKey, JSON.stringify([...hidden].slice(-200)));
    } catch {
      /* The server already accepted this action. */
    }
    sequence.current++;
    replace(items.filter((m) => m.id !== id));
  }
  return { items, status, refresh, publish, moderate };
}
export type Feed = ReturnType<typeof useCommunity>;

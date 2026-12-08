import { useEffect, useRef, useState } from 'react';
import {
  parseStudioCreations,
  parseStudioCreationExport,
  removeStudioCreation,
  renameStudioCreation,
  upsertStudioCreation,
  type StudioCreation,
  type StudioCreationSnapshot,
} from '../../studioCreations';

const STORAGE_KEY = 'memisite:creations:v1';

function readCreations(): StudioCreation[] {
  try {
    return parseStudioCreations(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function downloadCreation(creation: StudioCreation) {
  const content = JSON.stringify({ format: 'memisite-creation', version: 1, creation }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${creation.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'memisite-creation'}.memisite.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Props {
  snapshot: StudioCreationSnapshot;
  onLoad: (snapshot: StudioCreationSnapshot) => void;
}

export function MyCreations({ snapshot, onLoad }: Props) {
  const [creations, setCreations] = useState<StudioCreation[]>(readCreations);
  const [name, setName] = useState('My first creation');
  const [selectedId, setSelectedId] = useState('');
  const [message, setMessage] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(creations));
    } catch {
      setMessage('Browser storage is full or unavailable. Export a creation to keep a backup.');
    }
  }, [creations]);

  const saveCurrent = () => {
    const now = Date.now();
    const existing = creations.find((item) => item.id === selectedId);
    const creation: StudioCreation = {
      id: existing?.id ?? `creation-${now}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim().slice(0, 40),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      snapshot,
    };
    if (!creation.name) return;
    setCreations((current) => upsertStudioCreation(current, creation));
    setSelectedId(creation.id);
    setName(creation.name);
    setMessage('Creation saved on this device.');
  };

  const renameSelected = () => {
    if (!selectedId || !name.trim()) return;
    setCreations((current) => renameStudioCreation(current, selectedId, name));
    setMessage('Creation renamed.');
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setCreations((current) => removeStudioCreation(current, selectedId));
    setSelectedId('');
    setMessage('Creation deleted from this browser.');
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const imported = parseStudioCreationExport(await file.text());
      if (!imported) {
        setMessage('That file is not a valid Memisite creation export.');
        return;
      }
      const copy = { ...imported, id: `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, updatedAt: Date.now() };
      setCreations((current) => upsertStudioCreation(current, copy));
      setSelectedId(copy.id);
      setName(copy.name);
      setMessage('Creation imported. Select Open to apply it to the studio.');
    } catch {
      setMessage('Could not read that file. Try a Memisite JSON export.');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const selected = creations.find((item) => item.id === selectedId);

  return (
    <section className="my-creations" aria-labelledby="my-creations-title">
      <div className="my-creations__heading">
        <div><h2 id="my-creations-title">Your saved setups</h2><p>Save the effect, caption, gesture rules and background settings you have configured.</p></div>
        <span className="my-creations__count">{creations.length}/30 saved</span>
      </div>
      <div className="my-creations__save">
        <label className="field">
          <span className="field__label">Creation name</span>
          <input className="field__input" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="Name this creation" />
        </label>
        <div className="my-creations__actions">
          <button className="btn btn--primary" type="button" onClick={saveCurrent} disabled={!name.trim() || (!selectedId && creations.length >= 30)}>Save current setup</button>
          <button className="btn btn--secondary" type="button" onClick={renameSelected} disabled={!selected || !name.trim()}>Rename selected</button>
        </div>
      </div>

      {creations.length === 0 ? <div className="my-creations__empty"><strong>No creations saved yet</strong><p>Configure an effect, caption, gesture mapping or background, then save it here.</p></div> : (
        <div className="my-creations__list">
          {creations.slice().sort((a, b) => b.updatedAt - a.updatedAt).map((creation) => (
            <article className={creation.id === selectedId ? 'my-creation is-selected' : 'my-creation'} key={creation.id}>
              <button className="my-creation__select" type="button" onClick={() => { setSelectedId(creation.id); setName(creation.name); setMessage(''); }} aria-pressed={creation.id === selectedId}>
                <span className="my-creation__icon">✨</span>
                <span><strong>{creation.name}</strong><small>{creation.snapshot.selectedEffectId ?? 'No effect'} · Updated {new Date(creation.updatedAt).toLocaleDateString()}</small></span>
              </button>
              <div className="my-creation__actions">
                <button className="btn btn--primary" type="button" onClick={() => { onLoad(creation.snapshot); setSelectedId(creation.id); setName(creation.name); setMessage('Setup opened in the live studio.'); }}>Open</button>
                <button className="btn btn--secondary" type="button" onClick={() => downloadCreation(creation)}>Export</button>
                <button className="btn btn--secondary" type="button" onClick={() => { setCreations((current) => removeStudioCreation(current, creation.id)); if (selectedId === creation.id) setSelectedId(''); setMessage('Creation deleted from this browser.'); }}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="my-creations__import">
        <button className="btn btn--secondary" type="button" onClick={() => importRef.current?.click()}>Import creation JSON</button>
        <input ref={importRef} className="sr-only" type="file" accept=".json,application/json" onChange={(event) => void importFile(event.target.files?.[0])} />
        {selected && <button className="btn btn--secondary" type="button" onClick={() => downloadCreation(selected)}>Export selected</button>}
      </div>
      <p className="my-creations__privacy">Saved setups stay in this browser. Exports contain settings only — no camera frames, photos or video. Clearing browser data can remove local saves, so export important setups.</p>
      {message && <p className="my-creations__message" role="status">{message}</p>}
    </section>
  );
}

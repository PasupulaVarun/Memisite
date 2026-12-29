import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Clapperboard,
  Heart,
  Layers,
  Plus,
  ScanFace,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import { currentProfile, profiles } from '../poseLearning';
import { readProfile } from './adaptiveProfile';
import { loadRules } from './rules';
import { listProjects, removeProject, type Card } from './workspace';
import { Dialog } from './Media';
import { parseStudioCreations } from '../studioCreations';

function setupCount() {
  try {
    return parseStudioCreations(localStorage.getItem('memisite:creations:v1')).length;
  } catch {
    return 0;
  }
}
export default function MySpace({ favorites }: { favorites: number }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState('');
  const [target, choose] = useState<Card | null>(null);
  const [filter, setFilter] = useState('');
  const profile = currentProfile();
  useEffect(() => {
    let mounted = true;
    const load = () =>
      listProjects()
        .then((list) => {
          if (mounted) {
            setCards(list);
            setError('');
          }
        })
        .catch(() => {
          if (mounted) setError('This browser blocked local projects. Check site storage permissions.');
        });
    void load();
    window.addEventListener('focus', load);
    return () => {
      mounted = false;
      window.removeEventListener('focus', load);
    };
  }, []);
  const filtered = cards?.filter((c) => c.name.toLowerCase().includes(filter.trim().toLowerCase()));
  async function remove() {
    if (!target) return;
    try {
      await removeProject(target.id, target.updated);
      setCards((old) => old?.filter((c) => c.id !== target.id) ?? null);
      setError('');
    } catch {
      setError('Could not delete this version. Reload My Space to see the latest changes.');
    }
    choose(null);
  }
  return (
    <main className="wrap work-page" id="main" tabIndex={-1}>
      <header className="work-title">
        <div>
          <span className="work-overline">
            <ShieldCheck size={16} /> On this device
          </span>
          <h1>My Space</h1>
        </div>
        <a className="pill primary" href="#lab">
          <Plus size={18} /> New project
        </a>
      </header>
      <div className="space-links">
        <a href="#favorites">
          <Heart />
          <span>
            Favorites<b>{favorites} saved</b>
          </span>
          <ArrowUpRight />
        </a>
        <a href="#studio/creations">
          <Layers />
          <span>
            Studio setups<b>{setupCount()} saved</b>
          </span>
          <ArrowUpRight />
        </a>
        <a href="#studio/rules">
          <Zap />
          <span>
            Effect rules
            <b>
              {loadRules(profile).length} in {profiles[profile]}
            </b>
          </span>
          <ArrowUpRight />
        </a>
        <a href="#train">
          <ScanFace />
          <span>
            Training
            <b>
              {readProfile().examples.length} examples · {profiles[profile]}
            </b>
          </span>
          <ArrowUpRight />
        </a>
      </div>
      <div className="space-filter">
        <h2>Lab projects</h2>
        {!!cards?.length && (
          <input
            className="work-input"
            type="search"
            placeholder="Find a project…"
            aria-label="Find a project"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
      </div>
      <p className="work-note">
        Drafts and imported media stay in this browser. Anyone using it can open them. Export a copy before
        clearing site data.
      </p>
      {error && <p role="alert">{error}</p>}
      {!cards && !error && <p role="status">Opening projects…</p>}
      {!!cards && !cards.length && (
        <div className="space-empty">
          <div>
            <img src="/media/campus/01.webp" alt="" />
            <img src="/media/clay/06.webp" alt="" />
          </div>
          <h2>Start your first edit</h2>
          <p>Move a caption or trim a clip in Meme Lab. Your work will appear here automatically.</p>
          <a className="pill secondary" href="#lab">
            <Clapperboard size={18} /> Open Meme Lab
          </a>
        </div>
      )}
      {!!cards?.length && !filtered?.length && <p>No saved project matches that name.</p>}
      <section className="project-list" aria-label="Saved projects">
        {filtered?.map((c) => (
          <article key={c.id}>
            <a href={'#lab/' + c.id}>
              {c.thumbnail ? (
                <img src={c.thumbnail} alt="" />
              ) : (
                <span className="project-placeholder">
                  <Layers />
                </span>
              )}
              <h3>{c.name}</h3>
              <small>
                {c.video ? 'Video' : 'Image'} · {c.layers} {c.layers === 1 ? 'layer' : 'layers'} ·{' '}
                {new Date(c.updated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </small>
            </a>
            <button className="icon-button" aria-label={'Delete ' + c.name} onClick={() => choose(c)}>
              <Trash2 size={18} />
            </button>
          </article>
        ))}
      </section>
      {target && (
        <Dialog label="Delete project" close={() => choose(null)}>
          <div className="guide">
            <h2>Delete “{target.name}”?</h2>
            <p>
              This removes the draft, all its layers and its local source from My Space. Your downloaded files
              stay on your device.
            </p>
            <button className="pill secondary" onClick={() => choose(null)}>
              Keep project
            </button>{' '}
            <button className="pill primary" onClick={remove}>
              Delete project
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}

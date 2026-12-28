import { useEffect, useMemo, useState } from 'react';
import {
  filterMemeTemplates,
  memeCategories,
  memeTemplates,
  type MemeLibraryCategory,
} from '../../memeLibrary';

interface Props {
  selectedEffectId: string | null;
  onApply: (effectId: string) => void;
  cameraReady: boolean;
}

const FAVORITES_KEY = 'memisite:meme-favorites:v1';

function readFavorites(): Set<string> {
  try {
    const stored = window.localStorage.getItem(FAVORITES_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export function MemeLibrary({ selectedEffectId, onApply, cameraReady }: Props) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(6);
  const [category, setCategory] = useState<MemeLibraryCategory>('All');
  const [favorites, setFavorites] = useState<Set<string>>(readFavorites);
  const visibleTemplates = useMemo(
    () => filterMemeTemplates(query, category, favorites),
    [query, category, favorites],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
    } catch {
      // The library remains usable when browser storage is unavailable.
    }
  }, [favorites]);

  const toggleFavorite = (id: string) => {
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="meme-library" aria-labelledby="meme-library-title">
      <div className="meme-library__heading">
        <div>
          <h2 id="meme-library-title">Meme templates</h2>
          <p>Pick a template and apply it to your live Studio preview.</p>
        </div>
        <span className="meme-library__count" aria-live="polite">{visibleTemplates.length} of {memeTemplates.length}</span>
      </div>

      <label className="meme-library__search">
        <span className="sr-only">Search meme templates</span>
        <input
          className="field__input"
          type="search"
          value={query}
          onChange={(event) => { setLimit(6); setQuery(event.target.value); }}
          placeholder="Search templates or tags…"
        />
      </label>

      <div className="meme-library__categories" role="group" aria-label="Filter meme templates">
        {memeCategories.map((item) => (
          <button
            key={item}
            type="button"
            className={category === item ? 'chip is-active' : 'chip'}
            aria-pressed={category === item}
            onClick={() => { setLimit(6); setCategory(item); }}
          >
            {item === 'Favorites' ? `Favorites (${favorites.size})` : item}
          </button>
        ))}
      </div>

      {!cameraReady && (
        <p className="meme-library__hint" role="status">
          You can choose a template now. Start Camera to see it appear on your live preview.
        </p>
      )}

      {visibleTemplates.length > 0 ? (
        <div className="meme-library__grid">
          {visibleTemplates.slice(0, limit).map((template) => {
            const selected = selectedEffectId === template.effectId;
            const favorite = favorites.has(template.id);
            return (
              <article className={selected ? 'meme-card is-selected' : 'meme-card'} key={template.id}>
                <div className="meme-card__visual" aria-hidden="true">
                  {template.preview.startsWith('/stickers/') ?
                    <img alt="" src={template.preview} width="56" height="56" loading="lazy" /> :
                    <span>{template.preview}</span>}
                  <small>{template.name}</small>
                </div>
                <div className="meme-card__body">
                  <div className="meme-card__meta">
                    <span>{template.category}</span>
                    <button
                      className={favorite ? 'meme-card__favorite is-favorite' : 'meme-card__favorite'}
                      type="button"
                      aria-label={favorite ? `Remove ${template.name} from favorites` : `Add ${template.name} to favorites`}
                      aria-pressed={favorite}
                      onClick={() => toggleFavorite(template.id)}
                    >
                      {favorite ? '★' : '☆'}
                    </button>
                  </div>
                  <h3>{template.name}</h3>
                  <p>{template.description}</p>
                  <div className="meme-card__tags">
                    {template.tags.slice(0, 3).map((tag) => <span key={tag}>#{tag}</span>)}
                  </div>
                  <div className="meme-card__footer">
                    <small>{template.attribution}</small>
                    <button
                      className={selected ? 'btn btn--secondary' : 'btn btn--primary'}
                      type="button"
                      onClick={() => onApply(template.effectId)}
                      aria-pressed={selected}
                    >
                      {selected ? 'Applied' : 'Apply'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {visibleTemplates.length > limit && (
            <button className="text-link" onClick={() => setLimit(limit + 6)}>Show more</button>
          )}
        </div>
      ) : (
        <div className="meme-library__empty" role="status">
          <strong>No templates found</strong>
          <p>Try another search term or choose a different category.</p>
          <button className="btn btn--secondary" type="button" onClick={() => { setQuery(''); setCategory('All'); }}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}

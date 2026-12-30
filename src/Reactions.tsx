import { useState } from 'react';
import { ArrowRight, CirclePlay, Pin, Search, Sparkles, Volume2, X } from 'lucide-react';
import { catalog, byId, defaultPicks, findMemes, sounds, type Meme } from './catalog';
import { cues, cueIds, type Cue } from '../reactionEngine';
import { Credit, Media } from './Media';
import { CommunityTools } from './Community';
import type { Settings } from './Site';

export type Choices = Record<Cue, string>;
export const visualFor = (item: Meme) => (item.type === 'Sound' ? { ...item, type: 'Image' as const } : item);

interface PanelProps {
  settings: Settings;
  current?: Meme;
  choices: Choices;
  auto: boolean;
  rotate: boolean;
  onRotate: (rotate: boolean) => void;
  onAuto: (auto: boolean) => void;
  onPick: (item: Meme, cue?: Cue) => void;
  onReset: () => void;
  onClear: () => void;
  coach: React.ReactNode;
}

export function ReactionPanel({
  settings,
  current,
  choices,
  auto,
  rotate,
  onRotate,
  onAuto,
  onPick,
  onReset,
  onClear,
  coach,
}: PanelProps) {
  return (
    <section className="react-panel">
      <div className="react-head">
        <h2>
          <Sparkles size={20} /> Auto reactions
        </h2>
        <button
          className="react-switch"
          role="switch"
          aria-checked={auto}
          aria-label="Auto reactions"
          onClick={() => onAuto(!auto)}
        >
          <i />
        </button>
      </div>
      {auto && <label className="switch-label">
        <input type="checkbox" checked={rotate} onChange={e=>onRotate(e.target.checked)} />
        Shuffle matching memes
      </label>}
      <p>{auto ? (rotate ? 'A new match each time. Choose a row to use fixed picks instead.' : 'Your picks stay assigned. Tap a row to preview.') : 'Pick a reaction to keep on screen.'}</p>
      <a className="text-link" href="#match">Meme Match · keep your camera off screen</a>
      {current && (
        <div className="react-current">
          <strong>{current.name}</strong>
          <button
            title="Play sound"
            aria-label={'Play ' + sounds[current.sound][0]}
            onClick={() => settings.play(current.sound, true)}
          >
            <Volume2 size={18} />
          </button>
          {auto && (
            <button title="Pin reaction" aria-label="Pin reaction" onClick={() => onAuto(false)}>
              <Pin size={17} />
            </button>
          )}
          <button title="Clear reaction" aria-label="Clear reaction" onClick={onClear}>
            <X size={19} />
          </button>
        </div>
      )}
      {coach}
      <div className="react-list">
        {cueIds.map((key) => {
          const item = byId.get(choices[key]) ?? byId.get(defaultPicks[key])!;
          return (
            <button
              key={key}
              className="cue"
              aria-label={'Preview ' + cues[key] + ', ' + item.name}
              aria-pressed={current?.id === item.id}
              onClick={() => onPick(item, key)}
            >
              <Media item={visualFor(item)} motion={false} />
              <span>
                <strong>{cues[key]}</strong>
                <small>{item.name}</small>
              </span>
              <CirclePlay size={19} />
            </button>
          );
        })}
      </div>
      <button className="text-link" onClick={onReset}>
        Restore default reactions
      </button>
    </section>
  );
}

export function Picker({ settings, current, onPick }: Pick<PanelProps, 'settings' | 'current' | 'onPick'>) {
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(18);
  const [onlySaved, setOnlySaved] = useState(false);
  const [community,setCommunity]=useState(false);
  const feed=settings.community;
  const source=community?feed.items:onlySaved?[...catalog,...feed.items]:catalog;
  const matches = findMemes(search, 'All', onlySaved ? settings.saved : undefined,source);
  return (
    <section className="react-panel">
      <h2>Choose a reaction</h2>
      <p>Pick a meme to assign it to a pose.</p>
      <CommunityTools feed={feed} community={community} useMeme={item=>onPick(item,item.cue)}
        toggle={enabled=>{setCommunity(enabled);setOnlySaved(false);setSearch('');setLimit(18);}}/>
      <label className="find">
        <Search size={16} />
        <input
          type="search"
          placeholder="Search reactions…"
          aria-label="Search reactions"
          value={search}
          onChange={(e) => {
            setLimit(18);
            setSearch(e.target.value);
          }}
        />
      </label>
      <label className="switch-label">
        <input
          type="checkbox"
          checked={onlySaved}
          onChange={(e) => {
            setLimit(18);
            setOnlySaved(e.target.checked);
          }}
        />{' '}
        Favorites only
      </label>
      <div className="small-grid">
        {matches.slice(0, limit).map((item) => (
          <button key={item.id} aria-pressed={current?.id === item.id} onClick={() => onPick(item, item.cue)}>
            <Media item={item} motion={false} />
            <strong>{item.name}</strong>
            <small>
              {cues[item.cue]} <ArrowRight size={12} />
            </small>
          </button>
        ))}
      </div>
      {matches.length > limit && (
        <button className="text-link" onClick={() => setLimit((n) => n + 18)}>
          Show more
        </button>
      )}
      {!matches.length && (!community || feed.items.length>0) && (
        <p>{onlySaved ? 'No matching favorites. Try showing all reactions.' : 'Try another search.'}</p>
      )}
    </section>
  );
}

export function ReactionOverlay({ item, motion }: { item: Meme; motion: boolean }) {
  return (
    <div key={item.id} className={item.id.startsWith('mix-') ? 'reaction-overlay reaction-mix' : 'reaction-overlay'}>
      <Media item={visualFor(item)} motion={motion} eager />
      {item.credit !== 'Memisite' && <div>
        <Credit item={item} />
      </div>}
    </div>
  );
}
export function initialChoices(item?: Meme, trigger?: Cue): Choices {
  return item ? { ...defaultPicks, [trigger ?? item.cue]: item.id } : { ...defaultPicks };
}

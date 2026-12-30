import { useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  Camera,
  CirclePlay,
  CircleHelp,
  PencilLine,
  Clapperboard,
  Flame,
  GalleryVerticalEnd, Gamepad2, FolderOpen,
  Heart,
  Image,
  LayoutGrid,
  Play,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import { catalog, byId, featuredMemes, findMemes, sounds, type Meme, type Format } from './catalog';
import {categories,type Category} from './search';
import { cues } from '../reactionEngine';
import { AudioCredit, Credit, Dialog, Favorite, Media, MotionButton } from './Media';
import { CommunityTools, PostAction } from './Community';
import type { Settings } from './Site';

const filters: [Format | 'All', string, LucideIcon][] = [
  ['All', 'All', LayoutGrid],
  ['GIF', 'GIFs', GalleryVerticalEnd],
  ['Image', 'Images', Image],
  ['Video', 'Videos', Clapperboard],
  ['Sound', 'Sounds', AudioLines],
];

interface Props {
  page: 'home' | 'library' | 'favorites';
  settings: Settings;
  help: () => void;
  toggleMotion: () => void;
}

function Hero({
  help,
  inspect,
  motion,
}: Pick<Props, 'help'> & { inspect: (item: Meme) => void; motion: boolean }) {
  const art = useRef<HTMLDivElement>(null);
  function lean(x: number, y: number) {
    if (!art.current) return;
    art.current.style.setProperty('--move-x', x + 'px');
    art.current.style.setProperty('--move-y', y + 'px');
  }
  return (
    <section
      className="splash"
      aria-labelledby="headline"
      onPointerMove={(event) => {
        if (!motion || event.pointerType !== 'mouse') return;
        const r = event.currentTarget.getBoundingClientRect();
        lean(
          ((event.clientX - r.left) / r.width - 0.5) * 22,
          ((event.clientY - r.top) / r.height - 0.5) * 18,
        );
      }}
      onPointerLeave={() => lean(0, 0)}
    >
      <div className="orbit" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="hero-art" ref={art}>
        {['animals-01', 'clay-06', 'animals-02', 'campus-05'].map((id, index) => {
          const item = byId.get(id)!;
          return (
            <div key={id} className={'float float-' + index}>
              <button onClick={() => inspect(item)} aria-label={'Preview ' + item.name}>
                <Media item={item} motion={motion} eager />
              </button>
              <img
                className="decal"
                src={
                  '/stickers/' +
                  ['face-with-tears-of-joy', 'fire', 'hundred-points', 'exploding-head'][index] +
                  '.svg'
                }
                alt=""
              />
              {index === 0 && (
                <svg className="rays" viewBox="0 0 70 70" aria-hidden="true">
                  <path d="M8 41L2 12M23 45L30 5M40 52L62 26" />
                </svg>
              )}
              {index === 1 && (
                <svg className="curl" viewBox="0 0 149 71" aria-hidden="true">
                  <path d="M143 9C118 49 64 44 76 21C93 -11 115 54 10 62M22 46L6 62L31 67" />
                </svg>
              )}
              {index === 2 && (
                <svg className="spark" viewBox="0 0 94 96" aria-hidden="true">
                  <path d="M38 7Q39 40 7 47Q39 46 37 81Q42 48 70 47Q39 43 38 7ZM75 3Q75 20 61 22Q76 21 75 37Q77 22 91 22Q76 19 75 3Z" />
                </svg>
              )}
              {index === 3 && (
                <svg className="bursts" viewBox="0 0 64 68" aria-hidden="true">
                  <path d="M14 21L52 7M19 37L56 38M11 51L36 64" />
                </svg>
              )}
            </div>
          );
        })}
      </div>
      <div className="headline">
        <div className="live-kicker">
          <i /> MEMISITE · 2.2
        </div>
        <h1 id="headline">
          Your moment.
          <br />
          <em>
            Your meme.
            <svg className="swish" viewBox="0 0 340 25" aria-hidden="true">
              <path pathLength="1" d="M5 19 Q133 -4 334 8 Q193 6 92 21" />
            </svg>
          </em>
        </h1>
        <p>
          Type a situation or match a live reaction.
          <br /> Your face can stay off screen.
        </p>
        <div className="splash-actions">
          <a className="pill primary" href="#match">
            <ArrowRight size={21} strokeWidth={2.3} />
            Meme Match
          </a>
          <a className="pill secondary" href="#demo">
            <CirclePlay size={20} />
            Try demo
          </a>
        </div>
        <div className="demo-note">
          No training or camera required
          <button onClick={help}><CircleHelp size={15}/> How it works</button>
        </div>
      </div>
    </section>
  );
}

export function Gallery({ page, settings, help, toggleMotion }: Props) {
  const [community, setCommunity] = useState(false);
  const [query, setQuery] = useState('');
  const [type, setType] = useState<Format | 'All'>('All');
  const [topic,setTopic]=useState<Category>('All');
  const [limit, setLimit] = useState(15);
  const [selected, inspect] = useState<Meme | null>(null);
  const { motion, saved, toggleSaved, play, useMeme } = settings;
  const home = page === 'home';
  const favorites = page === 'favorites';
  const featured = home && !query && type === 'All';
  const feed = settings.community;
  const source = community ? feed.items : favorites ? [...catalog,...feed.items] : catalog;
  const results = findMemes(query, type, favorites ? saved : undefined,source,topic);
  const filtered = featured ? featuredMemes : results.slice(0, limit);
  const HeaderIcon = favorites ? Heart : featured ? Flame : LayoutGrid;
  const show = (item: Meme) => {
    inspect(item);
    if (item.type === 'Sound') play(item.sound, true);
    else play(item.sound);
  };
  const reset = () => {
    setQuery('');
    setType('All');setTopic('All');
    setLimit(15);
  };
  const Title = home ? 'h2' : 'h1';
  return (
    <main id="main" tabIndex={-1} className="landing">
      {home && <Hero help={help} inspect={show} motion={motion} />}
      {home&&<nav className="wrap mobile-work" aria-label="Creative tools">
        <a href="#lab"><Clapperboard size={19}/> Meme Lab</a>
        <a href="#arena"><Gamepad2 size={20}/> Arena</a>
        <a href="#space"><FolderOpen size={18}/> My Space</a>
      </nav>}
      <section className={'wrap collection' + (home ? '' : ' directory')} aria-label="Meme collection">
        <div className="collection-row">
          <Title>
            <HeaderIcon className="title-icon" size={27} fill={featured ? 'currentColor' : 'none'} />
            {favorites ? 'Favorites' : featured ? 'Fan favorites' : 'Meme library'}
          </Title>
          <div className="collection-actions">
            <MotionButton motion={motion} toggle={toggleMotion} />
            {featured && (
              <a className="more-link" href="#library">
                All {results.length} →
              </a>
            )}
          </div>
        </div>
        {page === 'library' && !community && <a className="more-link" href="#match">Match a situation or live reaction <ArrowRight size={16}/></a>}
        {page === 'library' && <CommunityTools feed={feed} community={community}
          toggle={enabled=>{setCommunity(enabled);reset();}} useMeme={useMeme}/>}
        <div className="library-tools">
          <div className="formats" role="group" aria-label="Media type">
            {filters.map(([value, label, Icon]) => (
              <button
                key={value}
                aria-pressed={type === value}
                onClick={() => {
                  setType(value);
                  setLimit(15);
                }}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
          <label className="find">
            <Search size={18} />
            <input
              type="search"
              placeholder={page==='library'?'Search exams, coding, తెలుగు…':'Search memes…'}
              aria-label="Search memes"
              value={query}
              onChange={(e) => {
                setLimit(15);
                setQuery(e.target.value);
              }}
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </label>
        </div>
        {page==='library'&&!community&&<div className="topic-chips" role="group" aria-label="Category">
          {(['All',...categories] as const).map(c=><button key={c} aria-pressed={topic===c} onClick={()=>{setTopic(c);setLimit(15)}}>{c==='All'?'All topics':c}</button>)}
        </div>}
        {!featured && results.length > 0 && (
          <p className="results-count" role="status">
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </p>
        )}
        <div className="mosaic">
          {filtered.map((item) => (
            <article className="tile" key={item.id}>
              <div className="tile-top">
                <button
                  className="tile-trigger"
                  aria-label={'Preview ' + item.name}
                  onClick={() => show(item)}
                >
                  <Media item={item} motion={motion} />
                  <span className="tile-tag">
                    {item.type === 'GIF' ? (
                      'GIF'
                    ) : item.type === 'Video' ? (
                      <>
                        <Play fill="currentColor" size={10} /> VIDEO
                      </>
                    ) : item.type === 'Sound' ? (
                      'SFX'
                    ) : (
                      <Image size={14} />
                    )}
                  </span>
                  <span className="tile-hover">
                    {item.type === 'Image' ? <Search size={21} /> : <Play size={20} fill="currentColor" />}
                  </span>
                </button>
                <Favorite item={item} saved={saved.has(item.id)} toggle={() => toggleSaved(item)} />
              </div>
              <button className="tile-title" onClick={() => show(item)}>
                {item.name}
              </button>
              <div className="tile-credit">
                {cues[item.cue]} · <Credit item={item} />
              </div>
            </article>
          ))}
        </div>
        {results.length === 0 && (!community || feed.items.length > 0) && (
          <div className="empty" role="status">
            {favorites && !saved.size ? (
              <>
                <Heart size={38} />
                <h2>No favorites yet</h2>
                <p>Tap a heart to keep a meme here on this device.</p>
                <a className="pill secondary" href="#library">
                  Browse memes <ArrowRight size={16} />
                </a>
              </>
            ) : (
              <>
                <h2>No matches</h2>
                <p>Try another name, expression or format.</p>
              {page==='library'&&!community&&<div className="topic-chips">{['debugging','exam','telugu college'].map(s=><button key={s} onClick={()=>{reset();setQuery(s)}}>{s}</button>)}</div>}
                <button className="pill secondary" onClick={reset}>
                  Clear filters
                </button>
              </>
            )}
          </div>
        )}
        {!featured && results.length > filtered.length && (
          <div className="more">
            <button className="pill secondary" onClick={() => setLimit((x) => x + 15)}>
              Show more
            </button>
          </div>
        )}
      </section>
      {selected && (
        <Dialog close={() => inspect(null)} label={selected.name}>
          <div className="detail">
            <div className="detail-art">
              <Media item={selected} motion={motion} eager />
            </div>
            <div className="detail-caption">
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {selected.type} · <Credit item={selected} />
                </p>
              </div>
              <Favorite item={selected} saved={saved.has(selected.id)} toggle={() => toggleSaved(selected)} />
            </div>
            <p>Try it with “{cues[selected.cue]}” in Studio.</p>
            <div className="detail-actions">
              <button className="pill primary" onClick={() => useMeme(selected)}>
                <Camera size={17} />
                Use in Studio
              </button>
              {selected.credit==='Memisite' && <a className="pill secondary" href={'#lab/new/'+selected.id}><Clapperboard size={17}/> Edit in Meme Lab</a>}
              {selected.id.startsWith('mix-') && <a className="pill secondary" href={'#match/'+selected.id}>Meme only</a>}
              {selected.credit === 'Memisite' && selected.poster.endsWith('.webp') && (
                <a className="pill secondary" href={'#demo/' + selected.id}>
                  <PencilLine size={17} /> Add caption
                </a>
              )}
              <button className="pill secondary" onClick={() => play(selected.sound, true)}>
                <AudioLines size={17} />
                {sounds[selected.sound][0]}
              </button>
            </div>
            {selected.credit === 'Community' && <PostAction item={selected} feed={feed}
              done={()=>{if(saved.has(selected.id))toggleSaved(selected);inspect(null);}}/>}
            {selected.type !== 'Sound' && (
              <small>
                Sound by <AudioCredit item={selected} />
              </small>
            )}
          </div>
        </Dialog>
      )}
    </main>
  );
}

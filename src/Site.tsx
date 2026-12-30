import { useEffect, useState, lazy, Suspense } from 'react';
import {
  ArrowUpRight,
  Camera,
  Menu,
  Volume2,
  VolumeX,
  X,
  ShieldCheck,
  ScanFace,
  Smile,
  Sparkles,
} from 'lucide-react';
import { byId, isShared, type Meme, type Sound, sounds } from './catalog';
import { AudioCredit, Dialog, MotionButton } from './Media';
import { enableSound, playSound, stopSound } from './sound';
import { useCommunity, type Feed } from './community';
import { localTest } from './localTest';
import type { Cue } from '../reactionEngine';
import type { CaptionSettings } from '../captionConfig';
import { Gallery } from './Gallery';

import {layer,newProject,type Project} from './project';
const Match=lazy(()=>import('./Match'));
const Lab=lazy(()=>import('./Lab'));
const MySpace=lazy(()=>import('./MySpace'));
const Arena=lazy(()=>import('./Arena'));
const QuickSetup = lazy(() => import('./QuickSetup'));
const Demo = lazy(() => import('./Demo'));
const Studio = lazy(() => import('./App'));
const Benchmark = lazy(() => import('./Benchmark'));
const Training = lazy(() => import('./Training'));
type Page = 'match' | 'home' | 'library' | 'favorites' | 'studio' | 'train' | 'demo' | 'lab'|'space'|'arena';
const getPage = (): Page => {
  const route = location.hash.slice(1).split('/')[0];
  return route === 'match'||route === 'lab'||route==='space'||route==='arena'||route === 'demo' || route === 'train' || route === 'library' || route === 'favorites' || route === 'studio' ? route : 'home';
};
const favoriteKey = 'memisite:reactions:v1';
function getSaved(): Set<string> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(favoriteKey) || '[]');
    if (Array.isArray(data)) return new Set(data.filter((id) => byId.has(id) || isShared(id)));
  } catch {
    /* Storage is optional */
  }
  return new Set();
}
export interface Settings {
  community: Feed;
  motion: boolean;
  sound: boolean;
  saved: Set<string>;
  toggleSaved: (item: Meme) => void;
  play: (sound: Sound, explicit?: boolean) => void;
  editCapture: (blob:Blob)=>void;
  editDemo:(item:Meme,caption:CaptionSettings)=>void;
  useMeme: (item: Meme) => void;
}

export default function Site() {
  const [page, setPage] = useState(getPage);
  const [menu, setMenu] = useState(false);
  const [info, setInfo] = useState<'help' | 'privacy' | null>(null);
  const [motion, setMotion] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [sound, setSound] = useState(false);
  const [saved, setSaved] = useState(getSaved);
  const [toast, setToast] = useState('');
  const community = useCommunity(page);
  const [selectedId, setSelectedId] = useState(() => location.hash.split('/')[1]);
  const selected = byId.get(selectedId);
  const [seed,setSeed]=useState<Project>();
  const [path,changePath]=useState(()=>location.hash.split('/').slice(1).join('/'));
  function lab(project:Project){
    setSeed(project);location.hash='lab/new';
  }
  const [handoff, setHandoff] = useState<{ id: string; caption: CaptionSettings; cue: Cue } | null>(null);
  const hide = () => {
    setMenu(false);
    setInfo(null);
  };
  useEffect(() => {
    function navigate() {
      if(getPage()!=='lab')setSeed(undefined);
      changePath(location.hash.split('/').slice(1).join('/'));
      if (getPage() !== 'studio') setHandoff(null);
      setPage(getPage());
      setSelectedId(location.hash.split('/')[1]);
      hide();
      stopSound();
      window.scrollTo(0, 0);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false);
    }
    const hideSound = () => {
      if (document.hidden) stopSound();
    };
    window.addEventListener('hashchange', navigate);
    document.addEventListener('keydown', escape);
    document.addEventListener('visibilitychange', hideSound);
    return () => {
      window.removeEventListener('hashchange', navigate);
      document.removeEventListener('keydown', escape);
      document.removeEventListener('visibilitychange', hideSound);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2400);
    return () => clearTimeout(timer);
  }, [toast]);
  const toggleSaved = (item: Meme) => {
    const next = new Set(saved);
    if (!next.delete(item.id)) next.add(item.id);
    setSaved(next);
    try {
      localStorage.setItem(favoriteKey, JSON.stringify([...next]));
    } catch {
      setToast('Favorites will last until you reload this page.');
    }
  };
  const onAudioError = () => {
    setSound(false);
    setToast('Sound unavailable. Check your browser audio settings.');
  };
  const toggleAudio = () => {
    if (sound) stopSound();
    else enableSound().catch(onAudioError);
    setSound(!sound);
  };
  const settings: Settings = {
    community,
    sound,
    motion,
    saved,
    toggleSaved,
    play: (clip, explicit) => {
      if (sound || explicit) playSound(clip).catch(onAudioError);
    },
    editCapture:(blob)=>{
      const p=newProject();lab({...p,layers:[],name:'Studio shot',source:{title:'Studio shot',file:blob,kind:'image',duration:0}})
    },
    editDemo:(m,c)=>{
      lab({...newProject(m.id),layers:c.text?[{...layer('text',c.text,.5,c.placement==='top'?.14:.86),color:c.color}]:[]})
    },
    useMeme: (item) => {
      location.hash = 'studio/' + item.id;
    },
  };
  const studio = page === 'studio';
  return (
    <div className={'site' + (motion ? '' : ' still')}>
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="mast">
        <div className="wrap mast-inner">
          <a href="#home" aria-label="Memisite home" className="wordmark" onClick={hide}>
            <img src={new URL('../favicon.svg', import.meta.url).href} alt="" />
            Memisite
          </a>
          <nav className={'site-links' + (menu ? ' expanded' : '')} aria-label="Site navigation">
            {(['home', 'library','lab', 'train','arena','space', 'favorites'] as const).map((key, i) => (
              <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined} onClick={e=>{if(key==='lab'&&page==='lab')e.preventDefault();hide()}}>
                {['Home', 'Meme library', 'Meme Lab', 'Train','Arena', 'My Space', 'Favorites'][i]}
                {key === 'favorites' && saved.size > 0 && <sup>{saved.size}</sup>}
              </a>
            ))}
          </nav>
          <div className="mast-actions">
            {studio && <MotionButton motion={motion} toggle={() => setMotion(!motion)} />}
            <button
              className="icon-button audio-toggle"
              aria-pressed={sound}
              onClick={toggleAudio}
              aria-label={sound ? 'Mute reaction sounds' : 'Enable reaction sounds'}
              title={sound ? 'Mute sounds' : 'Enable sounds'}
            >
              {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            {!studio && (
              <a className="pill primary mast-cta" href="#studio" onClick={hide}>
                Open Studio <ArrowUpRight size={17} strokeWidth={2.6} />
              </a>
            )}
            <button
              className="icon-button hamburger"
              aria-expanded={menu}
              aria-label={menu ? 'Close menu' : 'Open menu'}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {page==='match' ? <Suspense fallback={<p className="waiting" role="status">Opening Meme Match…</p>}><Match key={selectedId} settings={settings}/></Suspense> : page==='lab'||page==='space'||page==='arena'?<Suspense fallback={<p className="waiting" role="status">Opening workspace…</p>}>{page==='lab'?<Lab key={path} path={path} seed={seed}/>:page==='arena'?<Arena/>:<MySpace favorites={saved.size}/>}</Suspense>:page === 'demo' ? (
        <Suspense fallback={<p className="waiting" role="status">Opening demo…</p>}>
          <Demo key={selectedId} initial={selected} settings={settings} useInStudio={(item, caption, cue) => {
            setHandoff({ id: item.id, caption, cue });
            settings.useMeme(item);
          }} />
        </Suspense>
      ) : page === 'train' ? (
        <Suspense fallback={<p className="waiting" role="status">Opening training…</p>}>
          {selectedId === 'benchmark' ? <Benchmark /> : selectedId === 'setup' ? <QuickSetup /> :
            <Training key={selectedId} startTesting={selectedId === 'test'} motion={motion} toggleMotion={() => setMotion(!motion)} />}
        </Suspense>
      ) : studio ? (
        <Suspense
          fallback={
            <p className="waiting" role="status">
              Opening Studio…
            </p>
          }
        >
          {isShared(selectedId) && !selected ? (
            <main className="waiting" id="main">
              {community.status==='loading' ? 'Loading shared meme…' :
                <>This upload is unavailable. <a href="#studio">Open Studio</a> · <a href="#library">Browse memes</a></>}
            </main>
          ) : <Studio key={selectedId} settings={settings} initial={selected}
             initialCue={handoff && handoff.id === selectedId ? handoff.cue : undefined}
             initialCaption={handoff && handoff.id === selectedId ? handoff.caption : undefined} />}
        </Suspense>
      ) : (
        <Gallery
          key={page}
          page={page}
          settings={settings}
          help={() => setInfo('help')}
          toggleMotion={() => setMotion(!motion)}
        />
      )}
      <footer className="wrap site-footer">
        <span>
          Memisite <span className="muted">/</span>{' '}
          {localTest ? '2.2 · Local test' : <a href="https://imgflip.com/" target="_blank" rel="noreferrer">
            Meme templates via Imgflip
          </a>}
        </span>
        <button onClick={() => setInfo('privacy')}>
          <ShieldCheck size={16} /> Privacy &amp; credits
        </button>
      </footer>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {info && (
        <Dialog close={hide} label={info === 'help' ? 'How it works' : 'Privacy and credits'}>
          {info === 'help' ? (
            <div className="guide">
              <h2>How it works</h2>
              <p><a href="#match" onClick={hide}>Meme Match</a> finds a meme from text. Optional live matching keeps your camera image out of the result. <a href="#demo" onClick={hide}>Try the demo</a> to choose a reaction, edit a caption and download a PNG.</p>
              <div>
                <Camera />
                <p>
                  <strong>Start your camera</strong>Open Studio and allow video access. You can also try
                  reactions without a camera.
                </p>
              </div>
              <div>
                <ScanFace />
                <p>
                  <strong>Make a face</strong>Smile, raise your eyebrows or hold up a hand for a moment. Relax
                  between poses to trigger another reaction.
                </p>
              </div>
              <div>
                <Smile />
                <p>
                  <strong>Make it yours</strong>Choose a trigger in the demo or pin a meme in Studio. Add a caption and review your shot before saving.
                </p>
              </div>
              <p>Missed a pose? <a href="#train/setup" onClick={hide}>Try quick setup</a> to teach Studio your movements.</p>
              <a className="pill primary" href="#studio" onClick={hide}>
                <Sparkles size={18} /> Try Studio
              </a>
            </div>
          ) : (
            <div className="guide">
              <h2>Privacy &amp; credits</h2>
              <p>
                In Meme Match, text stays on this device. Live match processes the camera locally without showing your image or including it in a download. The regular Studio shows the camera and can capture a photo. Your camera starts only when you press Start camera. Face and hand tracking runs on this
                device. Camera frames and tracking data stay in your browser. Training and confirmed corrections save
                movement scores in the selected local profile. Other people using this browser can switch profiles.
                Use Forget examples to clear the selected profile. Quick setup holds scores in memory until you choose Save or leave setup. Leaving Train stops your camera.
              </p>
              {localTest ? <p>This test build uses bundled media. Community uploads and publishing are disabled.</p> : <p>
                Publish to community shares the file you choose, its title and pose with everyone.
                We process the file on the server and save a re-encoded copy without audio. Keep
                this browser’s site data to remove posts. Reports and upload limits use network identifiers
                stored as keyed hashes. Other people can save copies of public posts.
              </p>}
              <p>
                Reviewing a photo, leaving Studio or hiding this tab stops the camera. Photos stay in memory
                until you retake or leave Studio. Favorites, presets and saved setups use this browser’s local
                storage. The demo remembers your artwork, trigger and caption in this tab. Reset clears that draft.
                Reaction timing and one previous training version stay in this browser. Forget examples clears both.
                Feedback counts last for this Studio visit. A diagnostic report downloads only when you ask for it.
              </p>
              {!localTest && <p>
                <a href="https://imgflip.com/" target="_blank" rel="noreferrer">
                  Imgflip
                </a>{' '}
                and{' '}
                <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">
                  Wikimedia Commons
                </a>{' '}
                host media. Train also loads animated Noto Emoji from Google. Like other web requests, these may share your IP address and requested media with
                the host. The cards include links to their sources. GIF templates may play as silent videos.
              </p>}
              <p>
                Background photography from{' '}
                <a href="https://unsplash.com/" target="_blank" rel="noreferrer">
                  Unsplash
                </a>
                . Noto Emoji artwork © Google Inc., distributed under the{' '}
                <a href="/noto-license.txt" target="_blank" rel="noreferrer">
                  Apache 2.0 license
                </a>
                .
              </p>
              <p>Meme Lab saves imported files, edits and thumbnails in this browser. Delete a draft in My Space to remove it. Game rounds do not save camera samples or change your training. Effect rules are stored with your local profile.</p>
              <h3>Sound credits</h3>
              <p>Shortened, leveled effects from Wikimedia Commons.</p>
              {Object.keys(sounds).map((id) => (
                <AudioCredit key={id} item={byId.get(id)!} />
              ))}
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}

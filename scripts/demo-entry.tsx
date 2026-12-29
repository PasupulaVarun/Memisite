import { createRoot } from 'react-dom/client';
import Demo from '../src/Demo';
import { demoArt } from '../src/demoCanvas';
import '../index.css';

// The single-file, camera-free editor shares the same renderer and controls as #demo.
// All art, fonts, styles and scripts are embedded by build-demo.mjs.
declare const art: Record<string, string>;
for (const item of demoArt) item.poster = art[item.id];
createRoot(document.getElementById('root')!).render(
  <div className="site">
    <header className="mast">
      <div className="wrap mast-inner">
        <div className="wordmark"><img src="__MEMISITE_LOGO__" alt="" />Memisite</div>
        <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 14 }}>2.0 · Offline</span>
      </div>
    </header>
    <Demo />
  </div>
);

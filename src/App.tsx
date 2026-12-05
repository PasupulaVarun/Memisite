import { useCamera } from '../useCamera';
import { cameraErrorCopy } from '../cameraMessages';

export default function App() {
  const { state, previewLive, videoRef, start, stop, onPreviewPlaying } = useCamera();
  const isRequesting = state.status === 'requesting-permission';
  const isReady = state.status === 'camera-ready';
  const hasError = state.status === 'error';

  return (
    <div className="shell">
      <header className="topnav">
        <div className="topnav__inner">
          <a className="brand" href="/" aria-label="Memisite home">
            <span className="brand__mark" aria-hidden="true">M</span>
            <span className="brand__name">Memisite</span>
          </a>
          <span className={`badge ${isReady ? 'badge--live' : 'badge--accent'}`} role="status">
            {isReady ? 'Camera active' : isRequesting ? 'Connecting camera' : hasError ? 'Camera error' : 'Camera off'}
          </span>
        </div>
      </header>

      <main className="shell__main page">
        <div className="page-header">
          <div>
            <h1 className="page-header__title">Your creative studio</h1>
            <p className="page-header__intro">
              Start your camera when you are ready. Your live video stays in this browser and is never uploaded.
            </p>
          </div>
        </div>

        <section className="studio" aria-label="Camera studio">
          <div className="studio__main">
            <div className="stage" data-state={state.status} aria-label="Live camera preview">
              <video
                ref={videoRef}
                className="stage__video"
                autoPlay
                muted
                playsInline
                onPlaying={onPreviewPlaying}
                aria-label="Your live camera preview"
                hidden={!isReady}
              />

              {!isReady && (
                <div className="stage__content" aria-live="polite" aria-atomic="true">
                  {isRequesting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      <h2 className="stage__title">Waiting for camera access</h2>
                      <p className="stage__text">Your browser may ask you to allow camera access. You can cancel at any time.</p>
                    </>
                  ) : hasError ? (
                    <>
                      <h2 className="stage__title">{cameraErrorCopy[state.error].title}</h2>
                      <p className="stage__text">{cameraErrorCopy[state.error].body}</p>
                    </>
                  ) : (
                    <>
                      <h2 className="stage__title">Your camera is off</h2>
                      <p className="stage__text">Press Start Camera to turn on your camera and see the live preview here.</p>
                    </>
                  )}
                  <div className="stage__actions">
                    {isRequesting ? (
                      <button className="btn btn--secondary" onClick={stop}>Cancel</button>
                    ) : (
                      <button className="btn btn--primary" onClick={start}>
                        {hasError ? 'Try again' : 'Start Camera'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {isReady && !previewLive && (
                <div className="stage__content" role="status" aria-live="polite">
                  <span className="spinner" aria-hidden="true" />
                  <h2 className="stage__title">Starting live preview</h2>
                  <p className="stage__text">The camera is connected. Waiting for video playback.</p>
                </div>
              )}

              {isReady && previewLive && (
                <div className="live-pill">
                  <span className="live-pill__dot" aria-hidden="true" />
                  {previewLive ? 'LIVE PREVIEW' : 'CAMERA CONNECTED'}
                </div>
              )}
            </div>

            <div className="capture-bar">
              {isReady ? (
                <button className="btn btn--secondary" onClick={stop}>Stop Camera</button>
              ) : isRequesting ? (
                <button className="btn btn--secondary" onClick={stop}>Cancel Request</button>
              ) : (
                <button className="btn btn--primary" onClick={start} disabled={isRequesting}>
                  {hasError ? 'Try Again' : 'Start Camera'}
                </button>
              )}
              <p className="capture-bar__hint">
                {isReady
                  ? 'Camera is active. Stop it when you finish.'
                  : 'Camera permission is requested only after you press Start Camera.'}
              </p>
            </div>
          </div>

          <aside className="studio__panel">
            <section className="prose">
              <h2>Camera privacy</h2>
              <p>Memisite requests camera access only after you choose Start Camera.</p>
              <p>Live frames are used locally by this browser session. They are not uploaded or stored by Memisite.</p>
            </section>
            <section className="prose">
              <h2>Camera status</h2>
              <p role="status">
                {isReady ? 'Connected — live preview is available.' :
                  isRequesting ? 'Connecting — waiting for the browser permission response.' :
                  hasError ? cameraErrorCopy[state.error].title :
                  'Off — no camera stream is active.'}
              </p>
              {isReady && <p>Use Stop Camera to release the camera and turn off its indicator.</p>}
            </section>
          </aside>
        </section>
      </main>

      <footer className="footer">
        <div className="footer__inner">
          <span>Memisite · Make memes move with you.</span>
          <span>Camera processing stays on your device.</span>
        </div>
      </footer>
    </div>
  );
}

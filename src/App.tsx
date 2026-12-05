import { useState } from 'react';
import { useCamera } from '../useCamera';
import { cameraErrorCopy } from '../cameraMessages';
import { useVisionTracking } from '../useVisionTracking';
import { visionErrorCopy } from '../visionMessages';
import { DebugOverlay } from './components/DebugOverlay';
import { EffectsPanel } from './components/EffectsPanel';
import { CanvasEffectsLayer } from './effects/CanvasEffectsLayer';\nimport { GestureControls } from './components/GestureControls';\nimport { useGestureEngine } from './hooks/useGestureEngine';\nimport type { GestureId, GestureMapping } from '../gestureEngine';

export default function App() {
  const { state, previewLive, videoRef, start, stop, onPreviewPlaying } = useCamera();
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);\n  const [gestureEnabled, setGestureEnabled] = useState(false);\n  const [gestureMappings, setGestureMappings] = useState<GestureMapping[]>([\n    { gesture: 'thumbs-up', effectId: 'face-sticker', enabled: true },\n    { gesture: 'raised-hand', effectId: 'meme-caption', enabled: true },\n  ]);
  const isRequesting = state.status === 'requesting-permission';
  const isReady = state.status === 'camera-ready';
  const hasError = state.status === 'error';
  const trackingEnabled = (debugEnabled || Boolean(selectedEffectId) || gestureEnabled) && isReady && previewLive;
  const vision = useVisionTracking({ enabled: trackingEnabled, videoRef });\n  const gestures = useGestureEngine({\n    enabled: gestureEnabled && trackingEnabled && vision.status === 'tracking-ready',\n    latest: vision.latest,\n    onTrigger: (event) => {\n      const mapping = gestureMappings.find((item) => item.gesture === event.gesture && item.enabled);\n      if (mapping) setSelectedEffectId(mapping.effectId);\n    },\n  });\n  const updateGestureMapping = (gesture: GestureId, patch: Partial<GestureMapping>) => {\n    setGestureMappings((current) => current.map((item) => item.gesture === gesture ? { ...item, ...patch } : item));\n  };
  const missingFace = vision.stats.msWithoutFace > 1500;
  const missingHands = vision.stats.msWithoutHand > 1500;
  const visionFailed = vision.status === 'error';
  const visionError = visionErrorCopy[vision.error === 'unsupported' ? 'unsupported' : vision.error === 'inference' ? 'inference' : 'model-load'];

  const resetEffects = () => setSelectedEffectId(null);

  return (
    <div className="shell">
      <header className="topnav"><div className="topnav__inner">
        <a className="brand" href="/" aria-label="Memisite home"><span className="brand__mark">M</span><span className="brand__name">Memisite</span></a>
        <span className={`badge ${isReady ? 'badge--live' : 'badge--accent'}`} role="status">
          {isReady ? 'Camera active' : isRequesting ? 'Connecting camera' : hasError ? 'Camera error' : 'Camera off'}
        </span>
      </div></header>

      <main className="shell__main page">
        <div className="page-header"><div>
          <h1 className="page-header__title">Your creative studio</h1>
          <p className="page-header__intro">Start your camera when you are ready. Face and hand tracking runs locally in this browser; video frames are never uploaded.</p>
        </div></div>

        <section className="studio" aria-label="Camera studio">
          <div className="studio__main">
            <div className="stage" data-state={state.status} aria-label="Live camera preview">
              <video ref={videoRef} className="stage__video" autoPlay muted playsInline onPlaying={onPreviewPlaying} aria-label="Your live camera preview" hidden={!isReady} />
              {trackingEnabled && vision.status === 'tracking-ready' && debugEnabled && <DebugOverlay videoRef={videoRef} latest={vision.latest} />}
              {trackingEnabled && vision.status === 'tracking-ready' && selectedEffectId && <CanvasEffectsLayer videoRef={videoRef} latest={vision.latest} effectId={selectedEffectId} />}

              {!isReady && <div className="stage__content" aria-live="polite" aria-atomic="true">
                {isRequesting ? <><span className="spinner" /><h2 className="stage__title">Waiting for camera access</h2><p className="stage__text">Your browser may ask you to allow camera access. You can cancel at any time.</p></> :
                  hasError ? <><h2 className="stage__title">{cameraErrorCopy[state.error].title}</h2><p className="stage__text">{cameraErrorCopy[state.error].body}</p></> :
                    <><h2 className="stage__title">Your camera is off</h2><p className="stage__text">Press Start Camera to turn on your camera and see the live preview here.</p></>}
                <div className="stage__actions">{isRequesting ? <button className="btn btn--secondary" onClick={stop}>Cancel</button> :
                  <button className="btn btn--primary" onClick={start}>{hasError ? 'Try again' : 'Start Camera'}</button>}</div>
              </div>}

              {isReady && !previewLive && <div className="stage__content" role="status" aria-live="polite"><span className="spinner" /><h2 className="stage__title">Starting live preview</h2><p className="stage__text">The camera is connected. Waiting for video playback.</p></div>}
              {isReady && previewLive && <div className="live-pill"><span className="live-pill__dot" />LIVE PREVIEW</div>}
              {trackingEnabled && vision.status === 'loading-model' && <div className="effect-status"><span className="spinner spinner--small" />Loading face tracking…</div>}
              {trackingEnabled && visionFailed && <div className="effect-status effect-status--error">{visionError.title} — {visionError.body}</div>}
              {trackingEnabled && vision.status === 'tracking-ready' && selectedEffectId && vision.stats.faces === 0 && missingFace && <div className="effect-status">Move into the frame to activate this face effect.</div>}
            </div>

            <div className="capture-bar">
              {isReady ? <button className="btn btn--secondary" onClick={stop}>Stop Camera</button> :
                isRequesting ? <button className="btn btn--secondary" onClick={stop}>Cancel Request</button> :
                  <button className="btn btn--primary" onClick={start}>{hasError ? 'Try Again' : 'Start Camera'}</button>}
              <p className="capture-bar__hint">{isReady ? 'Camera is active. Stop it when you finish.' : 'Camera permission is requested only after you press Start Camera.'}</p>
            </div>

            <section className="debug-panel" aria-labelledby="debug-title">
              <div className="debug-panel__header"><div><h2 id="debug-title">Landmark debug</h2><p className="debug-panel__subtext">Face mesh and hand skeleton, drawn over the live preview.</p></div>
                <button className={`btn ${debugEnabled ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setDebugEnabled((enabled) => !enabled)} disabled={!isReady || !previewLive} aria-pressed={debugEnabled}>{debugEnabled ? 'Turn debug off' : 'Debug landmarks'}</button>
              </div>
              {!isReady || !previewLive ? <p className="debug-panel__message">Start the camera to enable landmark tracking.</p> :
                !debugEnabled ? <p className="debug-panel__message">Tracking debug is off. Selecting an effect will load face tracking automatically.</p> :
                  vision.status === 'loading-model' ? <div className="debug-panel__message debug-panel__loading"><span className="spinner spinner--small" />Loading face and hand models…</div> :
                    visionFailed ? <div className="debug-panel__message debug-panel__error" role="alert"><strong>{visionError.title}</strong><p>{visionError.body}</p><div className="stage__actions"><button className="btn btn--primary" onClick={vision.retry}>Retry tracking</button><button className="btn btn--secondary" onClick={() => setDebugEnabled(false)}>Continue without tracking</button></div></div> :
                      <>
                        <ul className="debug-metrics" aria-live="polite">
                          <li><strong>{vision.stats.fps.toFixed(1)}</strong><span>inferences / sec</span></li>
                          <li><strong>{vision.stats.inferenceMs.toFixed(1)} ms</strong><span>inference time</span></li>
                          <li><strong>{vision.stats.faces}</strong><span>faces detected</span></li>
                          <li><strong>{vision.stats.hands.length}</strong><span>hands detected</span></li>
                        </ul>
                        <div className="debug-panel__message">{vision.stats.faces === 0 && vision.stats.hands.length === 0 ?
                          missingFace && missingHands ? 'No face or hands detected. Move into the frame and check that the room is well lit.' : 'Looking for a face or hands…' :
                            'Tracking is active. Move your head and hands to check that the landmarks follow.'}</div>
                        {vision.stats.hands.length > 0 && <ul className="confidence-list">{vision.stats.hands.map((hand, index) => <li key={index}>{hand.handedness} hand confidence: {(hand.confidence * 100).toFixed(0)}%</li>)}</ul>}
                        {vision.stats.faces > 0 && <p className="debug-panel__note">FaceLandmarker does not expose a per-face confidence score.</p>}
                      </>}
            </section>
          </div>

          <aside className="studio__panel">
            <EffectsPanel selectedEffectId={selectedEffectId} onSelect={setSelectedEffectId} onReset={resetEffects} disabled={!isReady || !previewLive} />\n            <GestureControls enabled={gestureEnabled} onEnabledChange={setGestureEnabled} mappings={gestureMappings} onMappingChange={updateGestureMapping} statuses={gestures.statuses} trackingLost={gestures.trackingLost} trackingReady={trackingEnabled && vision.status === 'tracking-ready'} onManualActivate={setSelectedEffectId} />
            <section className="prose"><h2>Camera privacy</h2><p>Memisite requests camera access only after you choose Start Camera.</p><p>Camera frames are processed locally by MediaPipe in your browser. They are not uploaded or stored by Memisite.</p></section>
            <section className="prose"><h2>Rendering pipeline</h2><p>Effects read the latest face landmarks from the vision service. Canvas 2D draws overlays independently from camera capture and model inference.</p><p>Tracking is capped at 20 inferences per second. Rendering uses requestAnimationFrame and releases its canvas resources when an effect is reset or the camera stops.</p></section>
          </aside>
        </section>
      </main>
      <footer className="footer"><div className="footer__inner"><span>Memisite · Make memes move with you.</span><span>Camera and landmark processing stay on your device.</span></div></footer>
    </div>
  );
}

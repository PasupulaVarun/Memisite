import { useEffect, useRef, useState } from 'react';
import { useCamera } from '../useCamera';
import { cameraErrorCopy } from '../cameraMessages';
import { useVisionTracking } from '../useVisionTracking';
import { visionErrorCopy } from '../visionMessages';
import { DebugOverlay } from './components/DebugOverlay';
import { EffectsPanel } from './components/EffectsPanel';
import { CanvasEffectsLayer } from './effects/CanvasEffectsLayer';
import { GestureControls } from './components/GestureControls';
import { useGestureEngine } from './hooks/useGestureEngine';
import type { GestureId, GestureMapping } from '../gestureEngine';
import { createCaptureFilename, createStudioCapture, downloadCapture } from '../captureImage';
import { CaptureReview } from './components/CaptureReview';
import { usePersonSegmentation } from '../usePersonSegmentation';
import { VirtualBackgroundLayer } from './components/VirtualBackgroundLayer';
import { VirtualBackgroundControls } from './components/VirtualBackgroundControls';
import { StudioNavigation, type StudioTab } from './components/StudioNavigation';
import { MemeLibrary } from './components/MemeLibrary';
import { CaptionEditor } from './components/CaptionEditor';
import { GestureLab } from './components/GestureLab';
import { defaultGestureConfig, type GestureConfig } from '../gestureEngine';
import type { GesturePreset } from '../gesturePresets';
import { defaultCaptionSettings, type CaptionSettings } from '../captionConfig';
import { MyCreations } from './components/MyCreations';
import type { StudioCreationSnapshot } from '../studioCreations';
import { DeviceCheck } from './components/DeviceCheck';

const workspaceCopy: Record<StudioTab, { title: string; intro: string }> = {
  studio: { title: 'Your creative studio', intro: 'Your live workspace stays open while you explore tools. Camera and tracking run locally in this browser.' },
  memes: { title: 'Meme library', intro: 'Browse and apply meme templates to your Studio composition.' },
  effects: { title: 'Effects', intro: 'Choose an effect and see it in the persistent live Studio preview.' },
  backgrounds: { title: 'Backgrounds', intro: 'Control the existing local person-segmentation backgrounds.' },
  captions: { title: 'Captions', intro: 'Write and style a caption, then apply it to your live composition.' },
  gestures: { title: 'Gesture Lab', intro: 'Map hand gestures to effects, tune detection, and save reusable local presets.' },
  creations: { title: 'My Creations', intro: 'Save, reopen and manage your studio setups on this device.' },
  'device-check': { title: 'Device Check', intro: 'Check browser support and record real-device QA results before release.' },
};

export default function App() {
  const { state, previewLive, videoRef, start, stop, onPreviewPlaying } = useCamera();
  const stageRef = useRef<HTMLDivElement>(null);
  const [captureBlob, setCaptureBlob] = useState<Blob | null>(null);
  const [captureUrl, setCaptureUrl] = useState<string | null>(null);
  const [captureFilename, setCaptureFilename] = useState('');
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [isReviewingCapture, setIsReviewingCapture] = useState(false);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [captionSettings, setCaptionSettings] = useState<CaptionSettings>(defaultCaptionSettings);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [gestureConfig, setGestureConfig] = useState<GestureConfig>(defaultGestureConfig);
  const [virtualBackgroundEnabled, setVirtualBackgroundEnabled] = useState(false);
  const [virtualBackgroundStyle, setVirtualBackgroundStyle] = useState<'blur' | 'studio'>('blur');
  const [gestureMappings, setGestureMappings] = useState<GestureMapping[]>([
    { gesture: 'thumbs-up', effectId: 'face-sticker', enabled: true },
    { gesture: 'raised-hand', effectId: 'meme-caption', enabled: true },
  ]);
  const isRequesting = state.status === 'requesting-permission';
  const isReady = state.status === 'camera-ready';
  const hasError = state.status === 'error';
  const trackingEnabled = (debugEnabled || Boolean(selectedEffectId) || gestureEnabled) && isReady && previewLive;
  const vision = useVisionTracking({ enabled: trackingEnabled, videoRef });
  const segmentation = usePersonSegmentation(virtualBackgroundEnabled && isReady && previewLive, videoRef);
  const gestures = useGestureEngine({
    enabled: gestureEnabled && trackingEnabled && vision.status === 'tracking-ready',
    latest: vision.latest,
    config: gestureConfig,
    onTrigger: (event) => {
      const mapping = gestureMappings.find((item) => item.gesture === event.gesture && item.enabled);
      if (mapping) setSelectedEffectId(mapping.effectId);
    },
  });
  const updateGestureMapping = (gesture: GestureId, patch: Partial<GestureMapping>) => {
    setGestureMappings((current) => current.map((item) => item.gesture === gesture ? { ...item, ...patch } : item));
  };
  const missingFace = vision.stats.msWithoutFace > 1500;
  const missingHands = vision.stats.msWithoutHand > 1500;
  const visionFailed = vision.status === 'error';
  const visionError = visionErrorCopy[vision.error === 'unsupported' ? 'unsupported' : vision.error === 'inference' ? 'inference' : 'model-load'];

  const resetEffects = () => setSelectedEffectId(null);

  useEffect(() => () => {
    if (captureUrl) URL.revokeObjectURL(captureUrl);
  }, [captureUrl]);

  const handleCapture = async () => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video || !isReady || !previewLive) return;
    setCaptureError(null);
    try {
      const overlay = stage.querySelector<HTMLCanvasElement>('.effects__canvas');
      const blob = await createStudioCapture({ video, overlay, stage });
      const url = URL.createObjectURL(blob);
      setCaptureUrl(url);
      setCaptureBlob(blob);
      setCaptureFilename(createCaptureFilename());
      setIsReviewingCapture(true);
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : 'Photo capture failed. Your live preview is still available; try again.');
    }
  };

  const handleDownload = async () => {
    if (!captureBlob || !captureFilename) return;
    try {
      await downloadCapture(captureBlob, captureFilename);
      setCaptureError(null);
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : 'Download failed. Your captured preview is still available; try again.');
    }
  };

  const handleRetake = () => {
    setIsReviewingCapture(false);
    setCaptureBlob(null);
    setCaptureUrl(null);
    setCaptureFilename('');
    setCaptureError(null);
  };

  return (
    <div className="shell">
      <header className="topnav"><div className="topnav__inner">
        <a className="brand" href="/" aria-label="Memisite home"><span className="brand__mark">M</span><span className="brand__name">Memisite</span></a>
        <StudioNavigation activeTab={activeTab} onChange={setActiveTab} />
        <span className={`badge ${isReady ? 'badge--live' : 'badge--accent'}`} role="status">
          {isReady ? 'Camera active' : isRequesting ? 'Connecting camera' : hasError ? 'Camera error' : 'Camera off'}
        </span>
      </div></header>

      <main className="shell__main page">
        <div className="page-header"><div>
          <h1 className="page-header__title">{isReviewingCapture ? 'Your photo' : workspaceCopy[activeTab].title}</h1>
          <p className="page-header__intro">{isReviewingCapture ? 'Review the finished image before downloading it.' : workspaceCopy[activeTab].intro}</p>
        </div></div>

        {isReviewingCapture && captureUrl && captureFilename ? (
          <CaptureReview src={captureUrl} filename={captureFilename} error={captureError} onDownload={handleDownload} onRetake={handleRetake} onReturn={() => setIsReviewingCapture(false)} />
        ) : <section className="studio" aria-label="Camera studio">
          <div className="studio__main">
            <div ref={stageRef} className={`stage ${segmentation.status === "ready" ? "stage--virtual-background" : ""}`} data-state={state.status} role="region" aria-label="Live camera preview">
              <video ref={videoRef} className="stage__video" autoPlay muted playsInline onPlaying={onPreviewPlaying} aria-label="Your live camera preview" hidden={!isReady} />
              {segmentation.status === 'ready' && <VirtualBackgroundLayer videoRef={videoRef} latest={segmentation.latest} background={virtualBackgroundStyle} />}
              {trackingEnabled && vision.status === 'tracking-ready' && debugEnabled && <DebugOverlay videoRef={videoRef} latest={vision.latest} />}
              {trackingEnabled && vision.status === 'tracking-ready' && selectedEffectId && <CanvasEffectsLayer videoRef={videoRef} latest={vision.latest} effectId={selectedEffectId} captionSettings={captionSettings} />}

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
              <button className="btn btn--primary" onClick={handleCapture} disabled={!isReady || !previewLive}>Capture Photo</button>
              {isReady ? <button className="btn btn--secondary" onClick={stop}>Stop Camera</button> :
                isRequesting ? <button className="btn btn--secondary" onClick={stop}>Cancel Request</button> :
                  <button className="btn btn--secondary" onClick={start}>{hasError ? 'Try Again' : 'Start Camera'}</button>}
              {captureBlob && <button className="btn btn--secondary" onClick={() => setIsReviewingCapture(true)}>Review last capture</button>}
              <p className="capture-bar__hint">{isReady ? 'Capture includes the mirrored camera frame, active virtual background and visual effects.' : 'Start the camera to take a photo. Images stay on this device.'}</p>
              {captureError && <p className="capture-review__error" role="alert">{captureError}</p>}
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
                        <ul className="debug-metrics">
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

          <aside className="studio__panel" aria-label={`${workspaceCopy[activeTab].title} tools`}>
            {activeTab === 'studio' && <>
              <EffectsPanel selectedEffectId={selectedEffectId} onSelect={setSelectedEffectId} onReset={resetEffects} disabled={!isReady || !previewLive} />
              <VirtualBackgroundControls enabled={virtualBackgroundEnabled} background={virtualBackgroundStyle} status={segmentation.status} error={segmentation.error} onEnabledChange={setVirtualBackgroundEnabled} onBackgroundChange={setVirtualBackgroundStyle} />
              <GestureControls enabled={gestureEnabled} onEnabledChange={setGestureEnabled} mappings={gestureMappings} onMappingChange={updateGestureMapping} statuses={gestures.statuses} trackingLost={gestures.trackingLost} trackingReady={trackingEnabled && vision.status === 'tracking-ready'} onManualActivate={setSelectedEffectId} />
              <section className="prose" aria-labelledby="privacy-notice-title"><h2 id="privacy-notice-title">Privacy notice</h2><p>Camera access starts only when you press Start Camera. Memisite uses video only — it does not request microphone access.</p><p>Face, hand and person-segmentation processing runs in this browser. Camera frames and captured photos are not uploaded to a Memisite server. Photos stay in this browser session unless you choose to save or share them.</p><p>Stop Camera ends the stream. Leaving the Studio or closing the page also releases camera tracks.</p></section>
              <section className="prose"><h2>Rendering pipeline</h2><p>Effects read the latest face landmarks from the vision service. Canvas 2D draws overlays independently from camera capture and model inference.</p><p>Tracking is capped at 20 inferences per second. Rendering uses requestAnimationFrame and releases its canvas resources when an effect is reset or the camera stops.</p></section>
            </>}
            {activeTab === 'effects' && <EffectsPanel selectedEffectId={selectedEffectId} onSelect={setSelectedEffectId} onReset={resetEffects} disabled={!isReady || !previewLive} />}
            {activeTab === 'backgrounds' && <VirtualBackgroundControls enabled={virtualBackgroundEnabled} background={virtualBackgroundStyle} status={segmentation.status} error={segmentation.error} onEnabledChange={setVirtualBackgroundEnabled} onBackgroundChange={setVirtualBackgroundStyle} />}
            {activeTab === 'memes' && <MemeLibrary selectedEffectId={selectedEffectId} onApply={setSelectedEffectId} cameraReady={isReady && previewLive} />}
            {activeTab === 'gestures' && <GestureLab enabled={gestureEnabled} onEnabledChange={setGestureEnabled} mappings={gestureMappings} onMappingChange={updateGestureMapping} statuses={gestures.statuses} trackingLost={gestures.trackingLost} trackingReady={trackingEnabled && vision.status === 'tracking-ready'} onManualActivate={setSelectedEffectId} config={gestureConfig} onConfigChange={(patch) => setGestureConfig((current) => ({ ...current, ...patch }))} onApplyPreset={(preset: GesturePreset) => { setGestureConfig(preset.config); setGestureMappings(preset.mappings); setGestureEnabled(preset.config.enabled); }} />}
            {activeTab === 'captions' && <CaptionEditor settings={captionSettings} onChange={(patch) => setCaptionSettings((current) => ({ ...current, ...patch }))} onApply={() => setSelectedEffectId('meme-caption')} selected={selectedEffectId === 'meme-caption'} />}
            {activeTab === 'device-check' && <DeviceCheck />}
            {activeTab === 'creations' && <MyCreations snapshot={{ selectedEffectId, captionSettings, gestureEnabled, gestureConfig, gestureMappings, virtualBackgroundEnabled, virtualBackgroundStyle }} onLoad={(snapshot: StudioCreationSnapshot) => { setSelectedEffectId(snapshot.selectedEffectId); setCaptionSettings(snapshot.captionSettings); setGestureEnabled(snapshot.gestureEnabled); setGestureConfig(snapshot.gestureConfig); setGestureMappings(snapshot.gestureMappings); setVirtualBackgroundEnabled(snapshot.virtualBackgroundEnabled); setVirtualBackgroundStyle(snapshot.virtualBackgroundStyle); setActiveTab('studio'); }} />}
          </aside>
        </section>}
      </main>
      <footer className="footer"><div className="footer__inner"><span>Memisite · Make memes move with you.</span><span>Camera and landmark processing stay on your device.</span></div></footer>
    </div>
  );
}

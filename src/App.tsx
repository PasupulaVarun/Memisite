import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCamera } from '../useCamera';
import { cameraErrorCopy } from '../cameraMessages';
import { useVisionTracking } from '../useVisionTracking';
import { visionErrorCopy } from '../visionMessages';
import { DebugOverlay } from './components/DebugOverlay';
import { EffectsPanel } from './components/EffectsPanel';
import { CanvasEffectsLayer } from './effects/CanvasEffectsLayer';
import type { FrameId } from './effects/frames';
import { isSegmentationMaskFresh } from '../segmentationRuntime';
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

import { Camera, CameraOff, ScanFace, ShieldCheck, SlidersHorizontal, VideoOff } from 'lucide-react';
import { initialChoices, Picker, ReactionOverlay, ReactionPanel, visualFor } from './Reactions';
import { byId, defaultPicks, type Meme } from './catalog';
import { type Cue, cues } from '../reactionEngine';
import type { Settings } from './Site';
import { Media } from './Media';
import { PoseCoach } from './PoseCoach';
import { readProfile, writeProfile } from './adaptiveProfile';
import { MixDeck } from './mixes';
import { LiveReactions, type Match, type Sample } from './reactionSample';
import { FeedbackReport, emptyFeedback } from './FeedbackReport';
import RulesPanel from './RulesPanel';
import { RuleMatcher, channels, loadRules, rulesKey, titleFor, actionName, type Rule } from './rules';
import { currentProfile } from '../poseLearning';
import { fitThresholds } from './calibration';
import { stopSound } from './sound';

const workspaceCopy: Record<StudioTab, { title: string }> = {
  studio: { title: 'Your creative studio' },
  memes: { title: 'Meme library' },
  effects: { title: 'Effects' },
  backgrounds: { title: 'Backgrounds' },
  captions: { title: 'Captions' },
  gestures: { title: 'Gesture Lab' },
  creations: { title: 'My Creations' },
  'device-check': { title: 'Device Check' },
};

export default function App({ settings, initial, initialCaption, initialCue }: { settings: Settings; initial?: Meme; initialCaption?: CaptionSettings; initialCue?: Cue }) {
  const [rotate, setRotate] = useState(!initial);
  const mixDeck = useRef(new MixDeck());
  const [auto, setAuto] = useState(true);
  const [choices, setChoices] = useState(() => initialChoices(initial, initialCue));
  const [current, setCurrent] = useState<Meme | undefined>(initial);
  const [previewCue, setPreviewCue] = useState<Cue | undefined>(initialCue ?? initial?.cue);
  const [detected, setDetected] = useState<Cue | null>(null);
  const [model, setModel] = useState(readProfile);
  const [match, setMatch] = useState<Match | null>(null);
  const [question, setQuestion] = useState<Sample | null>(null);
  const [counts, setCounts] = useState(emptyFeedback);
  const detector = useRef(new LiveReactions());
  useEffect(() => {
    if (!question) return;
    const timer = setTimeout(() => setQuestion(null), 8000);
    return () => clearTimeout(timer);
  }, [question]);
  const [capturing, setCapturing] = useState(false);
  const panel = useRef<HTMLElement>(null);

  function show(item: Meme, cue: Cue, source: 'manual' | 'correction' | 'live' = 'live') {
    if (source === 'manual') {
      setMatch(null);
      setQuestion(null);
    }
    setCurrent(item);
    setPreviewCue(cue);
    setDetected(source === 'live' ? cue : null);
    settings.play(item.sound, source === 'manual' && item.type === 'Sound');
  }
  const pick = (item: Meme, cue?: Cue) => {
    if (cue) setRotate(false);
    if (cue) setChoices((old) => ({ ...old, [cue]: item.id }));
    show(item, cue ?? item.cue, 'manual');
    const stage = stageRef.current;
    if (stage && stage.getBoundingClientRect().top < 0) {
      stage.scrollIntoView({ block: 'start', behavior: settings.motion ? 'smooth' : 'instant' });
    }
  };
  const clear = () => {
    setMatch(null);
    setQuestion(null);
    setCurrent(undefined);
    setPreviewCue(undefined);
    setDetected(null);
    stopSound();
  };
  const restore = () => {
    clear();
    setRotate(false);
    setChoices(initialChoices());
    setAuto(true);
  };

  const { state, previewLive, videoRef, start, stop, onPreviewPlaying } = useCamera();
  const stageRef = useRef<HTMLDivElement>(null);
  const [captureBlob, setCaptureBlob] = useState<Blob | null>(null);
  const [captureUrl, setCaptureUrl] = useState<string | null>(null);
  const [captureFilename, setCaptureFilename] = useState('');
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  useLayoutEffect(() => {
    if (location.hash === '#studio/rules') setActiveTab('gestures');
    if (location.hash === '#studio/creations') setActiveTab('creations');
  }, []);
  const [isReviewingCapture, setIsReviewingCapture] = useState(false);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [activeTab]);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [captionEnabled, setCaptionEnabled] = useState(!!initialCaption?.text.trim());
  const [frameId, setFrameId] = useState<FrameId | null>(null);
  const [failedScene, setFailedScene] = useState<string | null>(null);
  const photoError = useCallback((id: string) => setFailedScene(id), []);
  const applyEffect = (id: string | null) => {
    if (id === 'meme-caption') setCaptionEnabled(true);
    else setSelectedEffectId(id);
  };
  const [captionSettings, setCaptionSettings] = useState<CaptionSettings>(initialCaption ?? defaultCaptionSettings);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [gestureConfig, setGestureConfig] = useState<GestureConfig>(defaultGestureConfig);
  const [virtualBackgroundEnabled, setVirtualBackgroundEnabled] = useState(false);
  const [virtualBackgroundStyle, setVirtualBackgroundStyle] = useState('blur');
  const [gestureMappings, setGestureMappings] = useState<GestureMapping[]>([
    { gesture: 'thumbs-up', effectId: 'face-sticker', enabled: true },
    { gesture: 'raised-hand', effectId: 'meme-caption', enabled: true },
  ]);
  const [rules,setRules]=useState(()=>loadRules(currentProfile()));
  const [temporary,setTemporary]=useState(false);
  const [lastRule,setLastRule]=useState('');
  const matcher=useRef(new RuleMatcher());
  const override=useRef<{until:number;targets:Cue[]}|null>(null);
  function saveRules(next:Rule[]){
    setRules(next);setLastRule('');
    try{localStorage.setItem(rulesKey(currentProfile()),JSON.stringify(next));setTemporary(false)}
    catch{setTemporary(true)}
  }
  function runRule(rule:Rule,manual=false) {
    const [target,id]=rule.action.split('/');
    if(target==='frame')setFrameId(id==='off'?null:id as FrameId);
    if(target==='scene'){
      setFailedScene(null);setVirtualBackgroundEnabled(id!=='off');
      if(id!=='off')setVirtualBackgroundStyle(id);
    }
    if(target==='meme'){
      const item=byId.get(id);
      if(item)show(item,rule.join==='then'?rule.second:rule.first,'manual');
    }
    setLastRule((manual?'Test · ':titleFor(rule)+' · ')+actionName(rule)+(manual&&target!=='meme'&&!previewLive?' · Start the camera to see it.':''));
  }
  const isRequesting = state.status === 'requesting-permission';
  const isReady = state.status === 'camera-ready';
  const hasError = state.status === 'error';
  const needsFace =
    !!selectedEffectId ||
    (captionEnabled && !!captionSettings.text.trim() && captionSettings.placement.endsWith('-face'));
  const trackingEnabled =
    (debugEnabled || needsFace || gestureEnabled || auto) && isReady && previewLive && !isReviewingCapture;
  useEffect(() => {
    detector.current = new LiveReactions();
    if (!isReady || isReviewingCapture) stopSound();
    setMatch(null);
    setQuestion(null);
    setDetected(null);
  }, [isReady, auto, isReviewingCapture]);
  useEffect(()=>{matcher.current=new RuleMatcher();override.current=null},[auto,trackingEnabled,rules,model]);
  const vision = useVisionTracking({
    enabled: trackingEnabled,
    videoRef,
    onFrame: (frame) => {
      if (!auto || capturing || document.querySelector('dialog[open]')) return;
      const result = detector.current.observe(frame, model);
      if(rules.length){
        const poses=channels(frame,fitThresholds(model.examples));
        const hits=matcher.current.observe(rules,poses,frame.timestampMs);
        for(const rule of hits){
          runRule(rule);
          if(rule.action.startsWith('meme/')){
            override.current={until:frame.timestampMs+500,targets:rule.join==='single'?[rule.first]:[rule.first,rule.second]};
          }
        }
        // The single-pose detector may settle a frame later than the combined rule.
        // Keep the chosen meme until the trigger is released or a new pose is made.
        const held=override.current;
        if(held){
          if(poses.some(p=>held.targets.includes(p)))held.until=frame.timestampMs+380;
          if(frame.timestampMs<held.until&&(!result.match||held.targets.includes(result.match.cue)))return;
          override.current=null;
        }
      }
      if (result.question) {
        setMatch(null);
        setQuestion(result.question);
      }
      if (result.match) {
        setQuestion(null);
        setMatch(result.match);
        const cue = result.match.cue;
        show(rotate ? mixDeck.current.next(cue) : byId.get(choices[cue]) ?? byId.get(defaultPicks[cue])!, cue);
      }
    },
  });
  const segmentation = usePersonSegmentation(
    virtualBackgroundEnabled && isReady && previewLive && !isReviewingCapture,
    videoRef,
  );
  const gestures = useGestureEngine({
    enabled: gestureEnabled && trackingEnabled && vision.status === 'tracking-ready',
    latest: vision.latest,
    config: gestureConfig,
    onTrigger: (event) => {
      const mapping = gestureMappings.find((item) => item.gesture === event.gesture && item.enabled);
      if (mapping) applyEffect(mapping.effectId);
    },
  });
  const updateGestureMapping = (gesture: GestureId, patch: Partial<GestureMapping>) => {
    setGestureMappings((current) =>
      current.map((item) => (item.gesture === gesture ? { ...item, ...patch } : item)),
    );
  };
  const missingFace = vision.stats.msWithoutFace > 1500;
  const missingHands = vision.stats.msWithoutHand > 1500;
  const visionFailed = vision.status === 'error';
  const visionError =
    visionErrorCopy[
      vision.error === 'unsupported'
        ? 'unsupported'
        : vision.error === 'inference'
          ? 'inference'
          : 'model-load'
    ];

  const resetEffects = () => {
    setSelectedEffectId(null);
    setFrameId(null);
  };
  const captureLock = useRef(false);
  useEffect(
    () => setCaptureError(null),
    [
      selectedEffectId,
      frameId,
      virtualBackgroundEnabled,
      virtualBackgroundStyle,
      captionEnabled,
      current,
      isReady,
    ],
  );
  const sceneFailed = virtualBackgroundEnabled && failedScene === virtualBackgroundStyle;
  const showBackground = virtualBackgroundEnabled && segmentation.status === 'ready';
  const currentTrigger = current && (previewCue && choices[previewCue] === current.id ? previewCue :
    (Object.keys(choices) as Cue[]).find(cue => choices[cue] === current.id));
  const hasOverlay = selectedEffectId || frameId || (captionEnabled && captionSettings.text.trim());

  useEffect(
    () => () => {
      if (captureUrl) URL.revokeObjectURL(captureUrl);
    },
    [captureUrl],
  );

  const handleCapture = async () => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video || !isReady || !previewLive || captureLock.current) return;
    const stream = video.srcObject;
    captureLock.current = true;
    setCapturing(true);
    setCaptureError(null);
    try {
      const overlay = stage.querySelector<HTMLCanvasElement>('.effects__canvas');
      const faceFrame = vision.latest.current;
      if (needsFace && (!faceFrame?.result.faces.length || performance.now() - faceFrame.receivedAt > 450)) {
        throw new Error('Show your face or remove the face effect before taking the photo.');
      }
      if (
        virtualBackgroundEnabled &&
        (sceneFailed ||
          segmentation.status !== 'ready' ||
          !isSegmentationMaskFresh(segmentation.latest.current, performance.now()))
      ) {
        throw new Error('Background unavailable. Wait or remove it before capture.');
      }
      if (hasOverlay && !overlay) throw new Error('Wait for effects to load.');
      const blob = await createStudioCapture({ video, overlay, stage });
      if (!stage.isConnected || !stream || video.srcObject !== stream || document.hidden) return;
      const url = URL.createObjectURL(blob);
      stop();
      setCaptureUrl(url);
      setCaptureBlob(blob);
      setCaptureFilename(createCaptureFilename());
      setIsReviewingCapture(true);
    } catch (error) {
      setCaptureError(
        error instanceof Error
          ? error.message
          : 'Photo capture failed. Your live preview is still available; try again.',
      );
    } finally {
      captureLock.current = false;
      setCapturing(false);
    }
  };

  const handleDownload = async () => {
    if (!captureBlob || !captureFilename) return false;
    try {
      await downloadCapture(captureBlob, captureFilename);
      setCaptureError(null);
      return true;
    } catch (error) {
      setCaptureError(
        error instanceof Error
          ? error.message
          : 'Download failed. Your captured preview is still available; try again.',
      );
      return false;
    }
  };

  const handleRetake = () => {
    setIsReviewingCapture(false);
    setCaptureBlob(null);
    setCaptureUrl(null);
    setCaptureFilename('');
    setCaptureError(null);
    void start();
  };

  return (
    <main id="main" className="wrap workbench" tabIndex={-1}>
      <div className="studio-heading">
        <h1>{isReviewingCapture ? 'Your photo' : 'Live Studio'}</h1>
        <span className={'camera-status' + (isReady ? ' active' : '')} role="status">
          <i />
          {isReady ? 'Camera active' : isRequesting ? 'Connecting' : hasError ? 'Camera error' : 'Camera off'}
        </span>
      </div>
      {!isReviewingCapture && <StudioNavigation activeTab={activeTab} onChange={setActiveTab} />}
      {isReviewingCapture && captureUrl && captureFilename && captureBlob && (
        <CaptureReview
          blob={captureBlob}
          src={captureUrl}
          filename={captureFilename}
          error={captureError}
          onDownload={handleDownload}
          onRetake={handleRetake}
          onEdit={()=>settings.editCapture(captureBlob)}
          onReturn={() => setIsReviewingCapture(false)}
        />
      )}
      <section className="studio" aria-label="Camera studio" hidden={isReviewingCapture}>
        <div className="studio__main">
          <div
            ref={stageRef}
            className={`stage ${showBackground ? 'stage--virtual-background' : ''}`}
            data-scene={virtualBackgroundEnabled ? virtualBackgroundStyle : undefined}
            data-state={state.status}
            role="region"
            aria-label="Live camera preview"
          >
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
            {showBackground && (
              <VirtualBackgroundLayer
                key={virtualBackgroundStyle}
                onPhotoError={photoError}
                videoRef={videoRef}
                latest={segmentation.latest}
                captureMask={segmentation.captureMask}
                background={virtualBackgroundStyle}
              />
            )}
            {trackingEnabled && vision.status === 'tracking-ready' && debugEnabled && (
              <DebugOverlay videoRef={videoRef} latest={vision.latest} />
            )}
            {isReady && previewLive && !isReviewingCapture && hasOverlay && (
              <CanvasEffectsLayer
                frameId={frameId}
                captionEnabled={captionEnabled && !!captionSettings.text.trim()}
                videoRef={videoRef}
                latest={vision.latest}
                effectId={selectedEffectId}
                captionSettings={captionSettings}
              />
            )}

            {current && isReady && previewLive && <ReactionOverlay item={current} motion={settings.motion} />}
            {!isReady && (
              <div className="stage__content" aria-live="polite" aria-atomic="true">
                {isRequesting ? (
                  <>
                    <span className="spinner" />
                    <h2 className="stage__title">Waiting for camera access</h2>
                    <p className="stage__text">
                      Your browser may ask you to allow camera access. You can cancel at any time.
                    </p>
                  </>
                ) : hasError ? (
                  <>
                    <VideoOff size={32} />
                    <h2 className="stage__title">{cameraErrorCopy[state.error].title}</h2>
                    <p className="stage__text">{cameraErrorCopy[state.error].body}</p>
                  </>
                ) : current ? (
                  <>
                    <div className="pose-demo">
                      <Media key={current.id} item={visualFor(current)} motion={settings.motion} eager />
                    </div>
                    <h2 className="stage__title">{current.name}</h2>
                    <p className="stage__text">{currentTrigger ? 'Trigger · ' + cues[currentTrigger] : 'Preview'}</p>
                  </>
                ) : (
                  <>
                    <span className="scan">
                      <ScanFace size={48} strokeWidth={1.6} />
                    </span>
                    <h2 className="stage__title">Start creating</h2>
                    <p className="stage__text">Studio includes your camera in photos. Use Meme Match for meme-only results.</p>
                  </>
                )}
                <div className="stage__actions">
                  {isRequesting ? (
                    <button className="btn btn--secondary" onClick={stop}>
                      Cancel
                    </button>
                  ) : (
                    <>
                      <button className="pill primary" onClick={start}>
                        <Camera size={19} />
                        {hasError ? 'Try again' : 'Start camera'}
                      </button>
                      <a className="pill secondary" href={current?.credit === 'Memisite' && current.poster.endsWith('.webp')
                        ? '#demo/' + current.id : '#demo'}>Try demo</a>
                    </>
                  )}
                </div>
                {!isRequesting && (
                  <div className="protect">
                    <ShieldCheck size={15} /> On-device tracking · No microphone
                  </div>
                )}
              </div>
            )}

            {isReady && !previewLive && (
              <div className="stage__content" role="status" aria-live="polite">
                <span className="spinner" />
                <h2 className="stage__title">Starting live preview</h2>
                <p className="stage__text">The camera is connected. Waiting for video playback.</p>
              </div>
            )}
            {isReady && previewLive && (
              <div className="live-pill">
                <span className="live-pill__dot" />
                {auto && detected ? cues[detected] : 'LIVE'}
              </div>
            )}
            {trackingEnabled && vision.status === 'loading-model' && (
              <div className="effect-status">
                <span className="spinner spinner--small" />
                Loading face and hand tracking…
              </div>
            )}
            {trackingEnabled && visionFailed && (
              <div className="effect-status effect-status--error">
                {visionError.title}{' '}
                <button className="text-link" onClick={vision.retry}>
                  Retry tracking
                </button>
              </div>
            )}
            {trackingEnabled &&
              vision.status === 'tracking-ready' &&
              (needsFace || (auto && vision.stats.hands.length === 0)) &&
              vision.stats.faces === 0 &&
              missingFace && (
                <div className="effect-status">
                  {needsFace
                    ? 'Show your face to apply this effect.'
                    : 'Show your face or a hand in good light.'}
                </div>
              )}
          </div>

          {isReady && virtualBackgroundEnabled && (sceneFailed || segmentation.status !== 'ready') && (
            <p role="status" className="capture-note">
              {sceneFailed
                ? 'Photo unavailable. Choose another scene.'
                : segmentation.status === 'loading'
                  ? 'Preparing background…'
                  : 'Background unavailable. Your room may be visible.'}{' '}
              <button className="text-link" onClick={() => setVirtualBackgroundEnabled(false)}>
                Remove
              </button>
            </p>
          )}
          {(isReady || captureBlob) && (
            <div className="capture-bar">
              {isReady && (
                <>
                  <button
                    className="pill primary"
                    onClick={handleCapture}
                    disabled={!previewLive || capturing}
                  >
                    <Camera size={18} />
                    {capturing ? 'Capturing…' : 'Capture photo'}
                  </button>
                  <button className="pill secondary" onClick={stop}>
                    <CameraOff size={17} />
                    Stop camera
                  </button>
                </>
              )}
              {captureBlob && (
                <button
                  className="pill secondary"
                  onClick={() => {
                    stop();
                    setCaptureError(null);
                    setIsReviewingCapture(true);
                  }}
                >
                  Review last capture
                </button>
              )}
              {captureError && (
                <p className="capture-review__error" role="alert">
                  {captureError}
                </p>
              )}
            </div>
          )}
          {isReady && (
            <p className="capture-note" role="status">
              {current
                ? current.name + (auto ? ' · Auto reactions' : ' · Pinned')
                : 'Select a meme or try a pose.'}{' '}
              {current?.type === 'Sound' && !settings.sound && 'Enable sounds to hear this reaction.'}
            </p>
          )}
          <FeedbackReport counts={counts} stats={vision.stats}
            context={hasError ? state.error : visionFailed ? 'tracking error' : state.status}
            reset={() => setCounts(emptyFeedback)} />
        </div>

        <aside className="studio__panel" ref={panel} aria-label={`${workspaceCopy[activeTab].title} tools`}>
          {activeTab === 'studio' && (
            <ReactionPanel
              settings={settings}
              auto={auto}
              choices={choices}
              current={current}
              rotate={rotate}
              onRotate={setRotate}
              onAuto={setAuto}
              onPick={pick}
              onClear={clear}
              coach={<PoseCoach
                active={auto && trackingEnabled && vision.status === 'tracking-ready'}
                match={match}
                question={question}
                dismiss={() => setQuestion(null)}
                model={model}
                sample={() => detector.current.latest(performance.now())?.values ?? null}
                update={(next, correction, kind) => {
                  if (kind) setCounts(old => ({ ...old, [kind]: old[kind] + 1 }));
                  setModel(next);
                  setMatch(null);
                  setQuestion(null);
                  setDetected(null);
                  detector.current.clearEvidence();
                  if (correction && correction !== 'none') {
                    show(byId.get(choices[correction]) ?? byId.get(defaultPicks[correction])!, correction, 'correction');
                  } else if (correction === 'none' || !next.previous) clear();
                  return writeProfile(next);
                }}
              />}
              onReset={restore}
            />
          )}
          {activeTab === 'memes' && (
            <Picker
              settings={settings}
              current={current}
              onPick={(item, cue) => {
                pick(item, cue);
                setActiveTab('studio');
              }}
            />
          )}
          {activeTab === 'effects' && (
            <EffectsPanel
              selectedEffectId={selectedEffectId}
              onSelect={applyEffect}
              onReset={resetEffects}
              frameId={frameId}
              onFrame={setFrameId}
            />
          )}
          {activeTab === 'effects' && (
            <details className="diagnostics">
              <summary>Favorite effect templates</summary>
              <MemeLibrary
                selectedEffectId={selectedEffectId}
                onApply={applyEffect}
                cameraReady={isReady && previewLive}
              />
            </details>
          )}
          {activeTab === 'backgrounds' && (
            <VirtualBackgroundControls
              enabled={virtualBackgroundEnabled}
              background={virtualBackgroundStyle}
              status={segmentation.status}
              error={segmentation.error}
              onEnabledChange={setVirtualBackgroundEnabled}
              onBackgroundChange={(id) => {
                setFailedScene(null);
                setVirtualBackgroundStyle(id);
              }}
            />
          )}

          {activeTab==='gestures'&&<RulesPanel rules={rules} save={saveRules} tryRule={r=>runRule(r,true)} last={lastRule} temporary={temporary} active={auto&&trackingEnabled}/>}
          {activeTab === 'gestures' && (
            <GestureLab
              enabled={gestureEnabled}
              onEnabledChange={setGestureEnabled}
              mappings={gestureMappings}
              onMappingChange={updateGestureMapping}
              statuses={gestures.statuses}
              trackingLost={gestures.trackingLost}
              trackingReady={trackingEnabled && vision.status === 'tracking-ready'}
              onManualActivate={applyEffect}
              config={gestureConfig}
              onConfigChange={(patch) => setGestureConfig((current) => ({ ...current, ...patch }))}
              onApplyPreset={(preset: GesturePreset) => {
                setGestureConfig(preset.config);
                setGestureMappings(preset.mappings);
                setGestureEnabled(preset.config.enabled);
              }}
            />
          )}
          {activeTab === 'captions' && (
            <CaptionEditor
              settings={captionSettings}
              onChange={(patch) => setCaptionSettings((current) => ({ ...current, ...patch }))}
              onApply={() => setCaptionEnabled((value) => !value)}
              selected={captionEnabled}
            />
          )}
          {activeTab === 'device-check' && (
            <details className="diagnostics">
              <summary>
                <SlidersHorizontal size={16} /> Tracking details
              </summary>
              <section className="debug-panel" aria-labelledby="debug-title">
                <div className="debug-panel__header">
                  <div>
                    <h2 id="debug-title">Landmark debug</h2>
                    <p className="debug-panel__subtext">
                      Face mesh and hand skeleton, drawn over the live preview.
                    </p>
                  </div>
                  <button
                    className={`btn ${debugEnabled ? 'btn--primary' : 'btn--secondary'}`}
                    onClick={() => setDebugEnabled((enabled) => !enabled)}
                    disabled={!isReady || !previewLive}
                    aria-pressed={debugEnabled}
                  >
                    {debugEnabled ? 'Turn debug off' : 'Debug landmarks'}
                  </button>
                </div>
                {!isReady || !previewLive ? (
                  <p className="debug-panel__message">Start the camera to enable landmark tracking.</p>
                ) : !debugEnabled ? (
                  <p className="debug-panel__message">Show face and hand points on the preview.</p>
                ) : vision.status === 'loading-model' ? (
                  <div className="debug-panel__message debug-panel__loading">
                    <span className="spinner spinner--small" />
                    Loading face and hand models…
                  </div>
                ) : visionFailed ? (
                  <div className="debug-panel__message debug-panel__error" role="alert">
                    <strong>{visionError.title}</strong>
                    <p>{visionError.body}</p>
                    <div className="stage__actions">
                      <button className="btn btn--primary" onClick={vision.retry}>
                        Retry tracking
                      </button>
                      <button className="btn btn--secondary" onClick={() => setDebugEnabled(false)}>
                        Continue without tracking
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <ul className="debug-metrics">
                      <li>
                        <strong>{vision.stats.fps.toFixed(1)}</strong>
                        <span>inferences / sec</span>
                      </li>
                      <li>
                        <strong>{vision.stats.inferenceMs.toFixed(1)} ms</strong>
                        <span>inference time</span>
                      </li>
                      <li>
                        <strong>{vision.stats.faces}</strong>
                        <span>faces detected</span>
                      </li>
                      <li>
                        <strong>{vision.stats.hands.length}</strong>
                        <span>hands detected</span>
                      </li>
                    </ul>
                    <div className="debug-panel__message">
                      {vision.stats.faces === 0 && vision.stats.hands.length === 0
                        ? missingFace && missingHands
                          ? 'No face or hands detected. Move into the frame and check that the room is well lit.'
                          : 'Looking for a face or hands…'
                        : 'Tracking is active. Move your head and hands to check that the landmarks follow.'}
                    </div>
                    {vision.stats.hands.length > 0 && (
                      <ul className="confidence-list">
                        {vision.stats.hands.map((hand, index) => (
                          <li key={index}>
                            {hand.handedness} handedness score: {(hand.confidence * 100).toFixed(0)}%
                          </li>
                        ))}
                      </ul>
                    )}
                    {vision.stats.faces > 0 && (
                      <p className="debug-panel__note">
                        FaceLandmarker does not expose a per-face confidence score.
                      </p>
                    )}
                  </>
                )}
              </section>
            </details>
          )}
          {activeTab === 'device-check' && <DeviceCheck />}
          {activeTab === 'creations' && (
            <MyCreations
              snapshot={{
                selectedEffectId,
                captionSettings,
                gestureEnabled,
                gestureConfig,
                gestureMappings,
                virtualBackgroundEnabled,
                virtualBackgroundStyle,
                captionEnabled,
                frameId,
                reactions: { auto, rotate, choices, activeId: current?.id },
              }}
              onLoad={(snapshot: StudioCreationSnapshot) => {
                if (snapshot.selectedEffectId === 'meme-caption') setSelectedEffectId(null);
                else setSelectedEffectId(snapshot.selectedEffectId);
                setCaptionEnabled(snapshot.captionEnabled ?? snapshot.selectedEffectId === 'meme-caption');
                setFrameId(snapshot.frameId ?? null);
                setFailedScene(null);
                setCaptionSettings(snapshot.captionSettings);
                setGestureEnabled(snapshot.gestureEnabled);
                setGestureConfig(snapshot.gestureConfig);
                setGestureMappings(snapshot.gestureMappings);
                setVirtualBackgroundEnabled(snapshot.virtualBackgroundEnabled);
                setVirtualBackgroundStyle(snapshot.virtualBackgroundStyle);
                detector.current = new LiveReactions();
                setMatch(null);
                setQuestion(null);
                const saved = snapshot.reactions;
                setAuto(saved?.auto ?? true);
                setRotate(saved?.rotate ?? false);
                setPreviewCue(undefined);
                setCurrent(saved?.activeId ? byId.get(saved.activeId) : undefined);
                setDetected(null);
                setChoices(saved?.choices ?? initialChoices());
                setActiveTab('studio');
              }}
            />
          )}
        </aside>
      </section>
    </main>
  );
}

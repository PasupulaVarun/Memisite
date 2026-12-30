import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  CircleHelp,
  Fingerprint,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Shuffle,
  Undo2,
  UserRound,
} from 'lucide-react';
import { cameraErrorCopy } from '../cameraMessages';
import {
  currentProfile,
  profiles,
  selectProfile,
  train,
  validLabel,
  type Label,
} from '../poseLearning';
import { cues, cueIds } from '../reactionEngine';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import { visionErrorCopy } from '../visionMessages';
import { Dialog, MotionButton } from './Media';
import { ReactionSample, type Sample } from './reactionSample';
import { filterLabels, filters, makeDeck, type Filter } from './trainingDeck';
import { TrainingCard, TrainingCredit } from './TrainingCard';
import { clearProfile, readProfile, revise, writeProfile, type Profile } from './adaptiveProfile';
import { emptyTrials, scoreTrial } from './testMetrics';
import { TestResults } from './TestResults';
import { localTest } from './localTest';
import './training.css';

const labelName = (label: Label) => (label === 'none' ? 'No reaction' : cues[label]);
const labels: Label[] = [...cueIds, 'none'];

export default function Training({ motion, toggleMotion, startTesting = false }: { motion: boolean; toggleMotion: () => void; startTesting?: boolean }) {
  const [filter, setFilter] = useState<Filter>('All');
  const [deck, setDeck] = useState(() => makeDeck('All'));
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(currentProfile);
  const [model, setModel] = useState(readProfile);
  const { examples } = model;
  const [trials, setTrials] = useState(emptyTrials);
  const [testing, setTesting] = useState(startTesting);
  const { score } = trials;
  const [message, setMessage] = useState('');
  const [volatile, setVolatile] = useState(false);
  const [dialog, setDialog] = useState<'reset' | 'correct' | 'help' | null>(null);
  const [sample, setSample] = useState<Sample | null>(null);
  const [armed, setArmed] = useState(false);
  const [stable, setStable] = useState(false);
  const buffer = useRef(new ReactionSample());
  const after = useRef(0);
  const held = useRef<Label | null>(null);
  const card = deck[index];
  const camera = useCamera();
  const live = camera.state.status === 'camera-ready';
  const waiting = camera.state.status === 'requesting-permission';
  const cameraError = camera.state.status === 'error' ? cameraErrorCopy[camera.state.error] : null;

  function clearSample() {
    buffer.current = new ReactionSample();
    after.current = performance.now() + 400;
    setStable(false);
    setArmed(false);
    setSample(null);
    setDialog(null);
  }

  const vision = useVisionTracking({
    enabled: live && camera.previewLive,
    videoRef: camera.videoRef,
    paused: !!sample || !!dialog || !ready,
    onFrame(frame) {
      if (!ready || sample || dialog || document.hidden || document.querySelector('dialog[open]')) return;
      if (frame.timestampMs < after.current) return;
      const s = buffer.current.push(frame, examples);
      setStable(!!s);
      if (!s) return;
      if (held.current !== s.predicted) held.current = null;
      // During blind checks capture is manual, so the model can't give away its guess.
      if (armed) freeze(s);
      else if (!testing && !held.current && (s.predicted !== 'none' || s.uncertain)) setSample(s);
    },
  });
  const tracking = live && vision.status === 'tracking-ready';
  const trackingError =
    vision.status === 'error'
      ? visionErrorCopy[
          vision.error === 'unsupported'
            ? 'unsupported'
            : vision.error === 'inference'
              ? 'inference'
              : 'model-load'
        ]
      : null;
  useEffect(() => {
    if (!tracking) {
      held.current = null;
      buffer.current = new ReactionSample();
      setStable(false);
      setArmed(false);
      setSample(null);
      setDialog((d) => (d === 'correct' ? null : d));
    }
  }, [tracking]);

  function move(next: number, feedback = '') {
    if (sample) held.current = sample.predicted;
    clearSample();
    setReady(false);
    setIndex(next);
    setAttempt((n) => n + 1);
    setMessage(feedback);
  }
  function switchDeck(f: Filter, shuffle = false) {
    setFilter(f);
    setDeck(makeDeck(f, !shuffle));
    move(0);
  }
  function next(feedback = '') {
    if (index === deck.length - 1) {
      setDeck(makeDeck(filter, false));
      move(0, feedback || 'End of collection. Reshuffled.');
    } else move(index + 1, feedback);
  }
  function resetView() {
    clearSample();
    held.current = null;
    setMessage('');
    setTrials(emptyTrials);
  }
  function changeProfile(id: number) {
    camera.stop();
    selectProfile(id);
    setProfile(currentProfile());
    setModel(readProfile());
    setVolatile(false);
    resetView();
  }
  function write(next: Profile) {
    setModel(next);
    setVolatile(!writeProfile(next));
    setTrials(emptyTrials);
  }
  function freeze(s: Sample) {
    setArmed(false);
    setSample(s);
    if (testing || s.predicted === 'none') setDialog('correct');
  }
  function capture() {
    if (!tracking || !ready) return;
    if (armed) {
      setArmed(false);
      return;
    }
    const s = buffer.current.latest(performance.now());
    if (s) freeze(s);
    else setArmed(true);
  }
  function confirm(label: Label) {
    if (!sample || !tracking || !validLabel(label, sample.values)) return;
    if (testing) {
      setTrials(scoreTrial(trials, sample, label));
      next(
        'You chose ' +
          labelName(label) +
          ' · Personal ' +
          (sample.personalUnknown ? 'Unknown' : labelName(sample.predicted)) +
          ' · Default ' +
          labelName(sample.baseline),
      );
    } else {
      write(revise(model, { ...model, examples: train(examples, { label, values: sample.values }) }));
      next('Learned “' + labelName(label) + '”. Relax, then try another pose.');
      held.current = label;
    }
  }
  function retry() {
    held.current = null;
    setMessage('');
    clearSample();
  }
  const error = cameraError || trackingError;
  const subtitle = trackingError
    ? 'Tracking paused'
    : !live
      ? 'Camera off'
      : !tracking
        ? 'Starting tracker'
        : sample
          ? 'Pose captured'
          : stable
            ? 'Steady pose'
            : 'Tracking';
  return (
    <main id="main" className="wrap train-page" tabIndex={-1}>
      <div className="train-head">
        <div>
          <h1>Train your reactions</h1>
          <p>New here? <a href="#train/setup">Try quick setup</a> or react to a card below.</p>
          <a href="#train/benchmark">Held-out benchmark</a>
        </div>
        <div className="train-tools">
          <label>
            <UserRound size={16} />
            <select
              aria-label="Learning profile"
              value={profile}
              onChange={(e) => changeProfile(Number(e.target.value))}
            >
              {profiles.map((p, i) => (
                <option key={p} value={i}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <button className="icon-button" aria-label="How training works" onClick={() => setDialog('help')}>
            <CircleHelp size={20} />
          </button>
        </div>
      </div>
      <div className="train-grid">
        <section className="train-feed train-surface" aria-label="Reaction cards">
          <div className="train-tabs" aria-label="Media type">
            {filters.map((f, i) => localTest && f === 'Local' ? null : (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => {
                  if (filter !== f) switchDeck(f);
                }}
              >
                {localTest && f === 'All' ? 'All local' : filterLabels[i]}
              </button>
            ))}
          </div>
          <div className="train-stage">
            <TrainingCard
              key={card.id + '-' + attempt}
              card={card}
              motion={motion}
              ready={() => {
                setReady(true);
                after.current = performance.now() + 380;
              }}
              retry={() => move(index)}
              local={() => switchDeck('Local')}
            />
            <span className="train-kind">{card.still ? 'Still' : card.type}</span>
            {card.type !== 'Image' && <MotionButton motion={motion} toggle={toggleMotion} />}
          </div>
          <div className="train-caption">
            <strong>{card.still ? 'Reaction card' : card.title}</strong>
            <small>
              <TrainingCredit card={card} />
            </small>
          </div>
          <div className="train-controls">
            <button
              className="icon-button"
              disabled={index === 0}
              aria-label="Previous card"
              onClick={() => move(index - 1)}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              className="icon-button"
              aria-label="Shuffle cards"
              onClick={() => switchDeck(filter, true)}
            >
              <Shuffle size={17} />
            </button>
            <span aria-live="polite">
              {index + 1} <span>/ {deck.length.toLocaleString('en-US')}</span>
            </span>
            <button className="pill secondary" onClick={() => next()}>
              Skip <ArrowRight size={17} />
            </button>
          </div>
        </section>
        <section className="train-camera train-surface" aria-label="Your reaction">
          <div className="train-row">
            <div className="train-tabs">
              {['Train', 'Test'].map((mode, i) => (
                <button
                  key={mode}
                  aria-pressed={testing === !!i}
                  onClick={() => {
                    if (testing !== !!i) {
                      setTesting(!!i);
                      resetView();
                    }
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>
            <span className={'train-status' + (tracking ? ' active' : '')}>{subtitle}</span>
          </div>
          <div className={'train-preview' + (live ? ' live' : '')}>
            <video
              ref={camera.videoRef}
              muted
              playsInline
              autoPlay
              onPlaying={camera.onPreviewPlaying}
              aria-label="Live camera preview"
            />
            {!live && (
              <div className="train-scan">
                <ScanFace strokeWidth={1.35} />
              </div>
            )}
            {live && (
              <button
                className="icon-button"
                aria-label="Stop camera"
                title="Stop camera"
                onClick={camera.stop}
              >
                <CameraOff size={17} />
              </button>
            )}
            {tracking && (
              <span>
                {!sample && vision.stats.msWithoutFace > 1500 && vision.stats.msWithoutHand > 1500
                  ? 'No pose in view'
                  : 'Live preview'}
              </span>
            )}
          </div>
          <div className="train-work">
            {error ? (
              <>
                <h2>{error.title}</h2>
                <p>{error.body}</p>
                {trackingError && vision.error === 'inference' && (
                  <p>If this continues, check that WebGL is available or try a different browser.</p>
                )}
                <a href="#demo" className="train-link">Try the camera-free demo</a>
                {error.canRetry && (
                  <button className="pill primary" onClick={trackingError ? vision.retry : camera.start}>
                    Try again
                  </button>
                )}
              </>
            ) : !live ? (
              <>
                <h2>{testing ? 'Check your model' : 'Ready to react?'}</h2>
                <p>
                  {testing
                    ? 'Choose your pose before seeing the predictions. Test rounds never change your model.'
                    : 'Hold a smile or hand gesture for a moment. Only the poses you confirm are saved.'}
                </p>
                <button className="pill primary" onClick={waiting ? camera.stop : camera.start}>
                  <Camera size={19} />
                  {waiting ? 'Cancel request' : 'Start camera'}
                </button>
              </>
            ) : !tracking ? (
              <p role="status">Loading face and hand tracking…</p>
            ) : sample ? (
              <>
                <h2>{testing ? 'What did you do?' : sample.personalUnknown ? 'Unsure of pose' : labelName(sample.predicted)}</h2>
                <p>
                  {testing
                    ? 'Choose your actual pose to score this round.'
                    : sample.personalUnknown ? 'Choose your pose or skip this card.'
                    : 'Pose captured. You can relax now.'}
                </p>
                {!testing && sample.predicted !== 'none' && (
                  <button className="pill primary" onClick={() => confirm(sample.predicted)}>
                    <Check size={18} />
                    Confirm &amp; next
                  </button>
                )}
                <div className="train-row">
                  <button className="train-link" onClick={() => setDialog('correct')}>
                    {testing || sample.predicted === 'none' ? 'Choose pose' : 'Correct pose'}
                  </button>
                  <button className="train-link" onClick={retry}>
                    <RotateCcw size={14} /> Retake
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>
                  {!ready
                    ? 'Waiting for media'
                    : armed
                      ? 'Hold still…'
                      : testing
                        ? 'Hold your pose'
                        : stable
                          ? 'Ready to capture'
                          : 'React to the card'}
                </h2>
                <p>
                  {armed
                    ? 'Keep your face or hand in view. Capture will finish when the pose is steady.'
                    : testing
                      ? 'Capture a pose, then label it without seeing either guess.'
                      : 'Hold a pose for automatic capture. For a missed gesture or a neutral face, capture it yourself.'}
                </p>
                <button disabled={!ready} onClick={capture} className="pill primary">
                  <ScanFace size={19} />
                  {armed ? 'Cancel capture' : 'Capture pose'}
                </button>
              </>
            )}
            <small className="train-private">
              <ShieldCheck size={15} />
              Camera stays on this device
            </small>
          </div>
          <div className="train-stats">
            {testing ? (
              <>
                <div className="train-row">
                  <strong>
                    Personal {score.personal}/{score.total}
                  </strong>
                  <span>
                    Default {score.standard}/{score.total}
                  </span>
                </div>
                <small>Correct predictions in this test. No training.</small>
                <TestResults trials={trials} onReset={resetView} />
              </>
            ) : (
              <>
                <div className="train-row">
                  <strong>
                    <Fingerprint size={18} /> {examples.length}{' '}
                    {examples.length === 1 ? 'saved pose' : 'saved poses'}
                  </strong>
                  {model.previous && (
                    <button
                      className="train-link"
                      onClick={() => {
                        write(revise(model, model.previous!));
                        retry();
                        setMessage('Previous profile version restored.');
                      }}
                    >
                      <Undo2 size={15} /> Undo
                    </button>
                  )}
                </div>
                <div className="train-row">
                  <small>
                    {new Set(examples.map((e) => e.label)).size} of {labels.length} labels
                  </small>
                  {(examples.length > 0 || model.previous || model.speed !== 'Balanced' || Object.keys(model.adjustments).length > 0) && (
                    <button className="train-link" onClick={() => setDialog('reset')}>
                      Forget examples
                    </button>
                  )}
                </div>
              </>
            )}
            {volatile && (
              <p role="alert">
                Storage blocked. Changes only last until reload. Older saved examples may return.
              </p>
            )}
            {message && <p role="status">{message}</p>}
          </div>
        </section>
      </div>
      {dialog && (
        <Dialog
          label={
            dialog === 'reset'
              ? 'Forget examples'
              : dialog === 'help'
                ? 'How training works'
                : 'Choose your pose'
          }
          close={() => setDialog(null)}
        >
          <div className="guide teach">
            {dialog === 'help' ? (
              <>
                <h2>How training works</h2>
                <p>
                  Pick your profile. Anyone using this browser can switch profiles, so use separate browser
                  accounts for privacy. Profile 1 keeps your earlier Studio examples.
                </p>
                <p>
                  Start the camera and react to a card. If the guess is wrong, choose Correct pose. To teach a
                  missed movement, hold still and select Capture pose. Choose No reaction to suppress a false
                  trigger. Skip saves nothing.
                </p>
                <p>
                  Try each movement at different angles. The model keeps up to 24 distinct examples per label
                  in this browser. Open Studio with Auto reactions on to use them. Undo swaps the current and previous profile versions, including timing.
                </p>
                <p>
                  Test compares your personal model with the default detector on new poses. Label each pose
                  before either guess is shown. Test scores reset when you switch modes or profiles.
                  Download the breakdown to keep the anonymous counts. Test poses never train the model.
                </p>
                <p>
                  {localTest ? 'This local test includes bundled cards only.' : 'Local only uses media served by Memisite. Other cards can load from Imgflip, Wikimedia or Google. No camera data is sent to those sites.'}
                </p>
              </>
            ) : dialog === 'reset' ? (
              <>
                <h2>Forget examples?</h2>
                <p>
                  This removes corrections, reaction timing and the previous version of {profiles[profile]} in Train and Studio.
                </p>
                <button
                  className="pill primary"
                  onClick={() => {
                    write(clearProfile());
                    retry();
                    setMessage('Profile cleared.');
                  }}
                >
                  Clear learning history
                </button>
              </>
            ) : (
              sample && (
                <>
                  <h2>What did you do?</h2>
                  <p>
                    {testing
                      ? 'Your answer scores this test only.'
                      : 'Choose the pose you held. This teaches Studio and advances to the next card.'}
                  </p>
                  <div className="teach-grid">
                    {labels
                      .filter((l) => validLabel(l, sample.values))
                      .map((l) => (
                        <button key={l} onClick={() => confirm(l)}>
                          {labelName(l)}
                        </button>
                      ))}
                  </div>
                  <button className="train-link" onClick={retry}>
                    Retake pose
                  </button>
                </>
              )
            )}
          </div>
        </Dialog>
      )}
    </main>
  );
}

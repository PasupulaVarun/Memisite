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
  readExamples,
  saveExamples,
  selectProfile,
  train,
  validLabel,
  type Example,
  type Label,
} from '../poseLearning';
import { cues, cueIds } from '../reactionEngine';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import { visionErrorCopy } from '../visionMessages';
import { Dialog, MotionButton } from './Media';
import { check, emptyScore, ReactionSample, type Sample } from './reactionSample';
import { filterLabels, filters, makeDeck, type Filter } from './trainingDeck';
import { TrainingCard, TrainingCredit } from './TrainingCard';
import './training.css';

const labelName = (label: Label) => (label === 'none' ? 'No reaction' : cues[label]);
const labels: Label[] = [...cueIds, 'none'];

export default function Training({ motion, toggleMotion }: { motion: boolean; toggleMotion: () => void }) {
  const [filter, setFilter] = useState<Filter>('All');
  const [deck, setDeck] = useState(() => makeDeck('All'));
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(currentProfile);
  const [examples, setExamples] = useState(readExamples);
  const [undo, setUndo] = useState<Example[] | null>(null);
  const [testing, setTesting] = useState(false);
  const [score, setScore] = useState(emptyScore);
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
      else if (!testing && s.predicted !== 'none' && !held.current) setSample(s);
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
    setScore(emptyScore);
  }
  function changeProfile(id: number) {
    camera.stop();
    selectProfile(id);
    setProfile(currentProfile());
    setExamples(readExamples());
    setUndo(null);
    setVolatile(false);
    resetView();
  }
  function write(rows: Example[]) {
    setExamples(rows);
    setVolatile(!saveExamples(rows));
    setScore(emptyScore);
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
      setScore(check(score, sample, label));
      next(
        'You chose ' +
          labelName(label) +
          ' · Personal ' +
          labelName(sample.predicted) +
          ' · Default ' +
          labelName(sample.baseline),
      );
    } else {
      setUndo(examples);
      write(train(examples, { label, values: sample.values }));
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
          <p>React to each card. Confirm or correct your pose to teach Studio.</p>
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
            {filters.map((f, i) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => {
                  if (filter !== f) switchDeck(f);
                }}
              >
                {filterLabels[i]}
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
                <h2>{testing ? 'What did you do?' : labelName(sample.predicted)}</h2>
                <p>
                  {testing
                    ? 'Choose your actual pose to score this round.'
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
              </>
            ) : (
              <>
                <div className="train-row">
                  <strong>
                    <Fingerprint size={18} /> {examples.length}{' '}
                    {examples.length === 1 ? 'saved pose' : 'saved poses'}
                  </strong>
                  {undo && (
                    <button
                      className="train-link"
                      onClick={() => {
                        write(undo);
                        setUndo(null);
                        retry();
                        setMessage('Last example undone.');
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
                  {!!examples.length && (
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
                  in this browser. Open Studio with Auto reactions on to use them.
                </p>
                <p>
                  Test compares your personal model with the default detector on new poses. Label each pose
                  before either guess is shown. Test scores reset when you switch modes or profiles.
                </p>
                <p>
                  Local only uses media served by Memisite. Other cards can load from Imgflip, Wikimedia or
                  Google. No camera data is sent to those sites.
                </p>
              </>
            ) : dialog === 'reset' ? (
              <>
                <h2>Forget examples?</h2>
                <p>
                  This removes the corrections for {profiles[profile]} in Train and Studio on this browser.
                </p>
                <button
                  className="pill primary"
                  onClick={() => {
                    write([]);
                    setUndo(null);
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

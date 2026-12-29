import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  CircleCheck,
  Meh,
  RotateCcw,
  ShieldCheck,
  Smile,
  ThumbsUp,
} from 'lucide-react';
import { currentProfile, profiles } from '../poseLearning';
import { cameraErrorCopy } from '../cameraMessages';
import { visionErrorCopy } from '../visionMessages';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import { ReactionSample } from './reactionSample';
import { calibrate, setupHint, steps, type Setup } from './calibration';
import { readProfile, writeProfile } from './adaptiveProfile';
import './quickSetup.css';

const instructions = {
  none: {
    title: 'Relax your face',
    label: 'Resting face',
    icon: Meh,
    hint: 'Look into the camera with your hands down. This teaches Studio when to stay quiet.',
  },
  smile: {
    title: 'Show a smile',
    label: 'Smile',
    icon: Smile,
    hint: 'Smile the way you normally would. Keep your hands out of the frame.',
  },
  like: {
    title: 'Give a thumbs up',
    label: 'Thumbs up',
    icon: ThumbsUp,
    hint: 'Hold one thumb up beside your face. Leave a little space around your hand.',
  },
};

export default function QuickSetup() {
  const camera = useCamera();
  const live = camera.state.status === 'camera-ready';
  const waiting = camera.state.status === 'requesting-permission';
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Setup>({});
  const [saved, setSaved] = useState<'local' | 'memory' | null>(null);
  const [hint, setHint] = useState<string | null>('Hold still for a moment.');
  const [problem, setProblem] = useState('');
  const step = steps[index];
  const review = index >= steps.length;
  const count = Object.keys(draft).length;
  const buffer = useRef(new ReactionSample());
  const profile = profiles[currentProfile()];
  const vision = useVisionTracking({
    enabled: live && camera.previewLive && !review,
    videoRef: camera.videoRef,
    onFrame(frame) {
      if (!step || document.hidden) return;
      const sample = buffer.current.push(frame, []);
      setHint(
        sample
          ? setupHint(step, sample.values, draft)
          : frame.faces.length || frame.hands.length
            ? 'Hold still for a moment.'
            : step === 'like'
              ? 'Bring one hand into view.'
              : 'Bring your face into view.',
      );
    },
  });
  const tracking = live && camera.previewLive && vision.status === 'tracking-ready';
  const error =
    camera.state.status === 'error'
      ? cameraErrorCopy[camera.state.error]
      : live && vision.status === 'error'
        ? visionErrorCopy[
            vision.error === 'inference' || vision.error === 'unsupported' ? vision.error : 'model-load'
          ]
        : null;
  const guide = instructions[step];
  const Icon = guide?.icon ?? CircleCheck;
  useEffect(() => {
    if (!tracking) {
      buffer.current = new ReactionSample();
      setHint('Hold still for a moment.');
    }
  }, [tracking]);

  function advance(keep: boolean) {
    const next = { ...draft };
    if (keep) {
      const sample = buffer.current.latest(performance.now());
      if (!tracking || !sample || setupHint(step, sample.values, draft)) {
        setHint('Hold the pose steady and try again.');
        return;
      }
      next[step] = sample.values;
    }
    setDraft(next);
    setHint('Hold still for a moment.');
    buffer.current = new ReactionSample();
    setIndex(index + 1);
    if (index + 1 === steps.length) camera.stop();
  }
  function restart() {
    setIndex(0);
    setDraft({});
    setProblem('');
    buffer.current = new ReactionSample();
    setHint('Hold still for a moment.');
  }
  function save() {
    try {
      const model = calibrate(readProfile(), draft);
      setSaved(writeProfile(model) ? 'local' : 'memory');
      setDraft({});
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Try the setup again.');
    }
  }
  return (
    <main id="main" className="wrap setup-page" tabIndex={-1}>
      <div className="setup-heading">
        <a href="#train">
          <ChevronLeft size={17} /> Training
        </a>
        <span>
          <ShieldCheck size={16} /> {profile} · On this device
        </span>
      </div>
      <h1>Quick setup</h1>
      <div className="setup-grid">
        <section className="setup-camera" aria-label="Setup camera">
          <video
            ref={camera.videoRef}
            autoPlay
            muted
            playsInline
            onPlaying={camera.onPreviewPlaying}
            aria-label="Live camera preview"
            hidden={!live}
          />
          {!live && (
            <div className="setup-placeholder">
              <Icon strokeWidth={1.35} />
              <strong>
                {review
                  ? saved
                    ? 'Setup complete'
                    : 'Ready to review'
                  : waiting
                    ? 'Waiting for permission…'
                    : 'Camera off'}
              </strong>
            </div>
          )}
          {live && (
            <button className="pill secondary" onClick={camera.stop}>
              <CameraOff size={16} /> Stop camera
            </button>
          )}
        </section>
        <section className="setup-panel" aria-label="Calibration steps">
          {!saved && (
            <ol>
              {steps.map((key, n) => {
                const Mark = draft[key] ? Check : instructions[key].icon;
                return (
                  <li
                    key={key}
                    aria-current={n === index ? 'step' : undefined}
                    className={draft[key] ? 'kept' : ''}
                  >
                    <Mark size={19} />
                    {instructions[key].label}
                    {n < index && <span>{draft[key] ? 'Kept' : 'Skipped'}</span>}
                  </li>
                );
              })}
            </ol>
          )}
          <div aria-live="polite" aria-atomic="true">
            <small className="setup-step">
              {saved ? profile : review ? 'Review' : 'Step ' + (index + 1) + ' of 3'}
            </small>
            <h2>
              {saved
                ? 'Try your reactions'
                : review
                  ? count
                    ? 'Keep these poses?'
                    : 'No poses selected'
                  : (error?.title ?? guide.title)}
            </h2>
            <p>
              {saved
                ? saved === 'memory'
                  ? 'Storage is blocked. Changes may disappear on reload.'
                  : 'Your poses are saved in this browser. You can undo the whole setup in Train.'
                : review
                  ? count
                    ? 'Save movement scores for ' +
                      count +
                      (count === 1 ? ' pose' : ' poses') +
                      ' to ' +
                      profile +
                      '. Your photos and video are never saved.'
                    : 'Try again or go straight to Studio. Training is optional.'
                  : (error?.body ?? guide.hint)}
            </p>
            {problem && <p role="alert">{problem}</p>}
          </div>
          {saved ? (
            <div className="setup-actions">
              <a className="pill primary" href="#studio">
                Try in Studio <ArrowRight size={18} />
              </a>
              <a className="pill secondary" href="#train/test">
                Test new poses
              </a>
            </div>
          ) : review ? (
            <div className="setup-actions">
              {count > 0 ? (
                <button className="pill primary" onClick={save}>
                  Save to {profile}
                </button>
              ) : (
                <a className="pill primary" href="#studio">
                  Go to Studio
                </a>
              )}
              <button className="pill secondary" onClick={restart}>
                <RotateCcw size={16} /> Start over
              </button>
              {count > 0 && <a href="#train">Discard and leave</a>}
            </div>
          ) : (
            <>
              {live && !error && (
                <div role="status" className={'setup-signal' + (tracking && !hint ? ' ready' : '')}>
                  {tracking
                    ? (hint ?? 'Steady. You can keep this pose.')
                    : 'Starting face and hand tracking…'}
                </div>
              )}
              <div className="setup-actions">
                {error ? (
                  <>
                    {error.canRetry && (
                      <button className="pill primary" onClick={live ? vision.retry : camera.start}>
                        Try again
                      </button>
                    )}
                    <a className="pill secondary" href="#demo">
                      Try demo
                    </a>
                  </>
                ) : waiting ? (
                  <button className="pill secondary" onClick={camera.stop}>
                    Cancel request
                  </button>
                ) : !live ? (
                  <button className="pill primary" onClick={camera.start}>
                    <Camera size={18} /> Start camera
                  </button>
                ) : (
                  <button
                    className="pill primary"
                    disabled={!tracking || !!hint}
                    onClick={() => advance(true)}
                  >
                    <Check size={18} /> Keep {guide.label.toLowerCase()}
                  </button>
                )}
                {!waiting && <button onClick={() => advance(false)}>Skip this pose</button>}
              </div>
              <small>Only the poses you save at the end will teach Studio.</small>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

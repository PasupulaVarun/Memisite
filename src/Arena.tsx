import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, ChevronRight, Gamepad2, ShieldCheck, Trophy } from 'lucide-react';
import { useCamera } from '../useCamera';
import { useVisionTracking } from '../useVisionTracking';
import { cameraErrorCopy } from '../cameraMessages';
import { cues, ReactionEngine } from '../reactionEngine';
import { readProfile } from './adaptiveProfile';
import { fitThresholds } from './calibration';
import { LiveReactions } from './reactionSample';
import { originals } from './originals';
import { ArenaClock, challenges, questions, shuffle } from './arena';

const modes = {
  quiz: {
    title: 'Guess the Meme',
    sub: 'Match each picture to its title. Play solo or take turns.',
    image: '/media/clay/05.webp',
    label: 'No camera · 5 rounds',
  },
  match: {
    title: 'Match the Pose',
    sub: 'Copy the gesture before time runs out.',
    image: '/media/campus/12.webp',
    label: 'Camera · 5 rounds',
  },
  straight: {
    title: 'Straight Face',
    sub: 'Can you keep a straight face through six memes?',
    image: '/media/animals/01.webp',
    label: 'Camera · 15 seconds',
  },
};
type Mode = keyof typeof modes;
export default function Arena() {
  const [mode, choose] = useState<Mode | null>(null);
  const [session, restart] = useState(0);
  const props = { again: () => restart((s) => s + 1), exit: () => choose(null) };
  return (
    <main id="main" className="wrap work-page arena" tabIndex={-1}>
      <div className="work-title">
        <div>
          <span className="work-overline">
            <Gamepad2 size={19} /> Play for fun
          </span>
          <h1>Reaction Arena</h1>
        </div>
        {mode && (
          <button className="pill secondary" onClick={props.exit}>
            <ArrowLeft size={17} /> All games
          </button>
        )}
      </div>
      {!mode ? (
        <section className="game-list" aria-label="Games">
          {(Object.keys(modes) as Mode[]).map((id) => {
            const m = modes[id];
            return (
              <button key={id} onClick={() => choose(id)}>
                <div>
                  <img src={m.image} alt="" />
                  <span>{m.label}</span>
                </div>
                <section>
                  <h2>
                    {m.title} <ChevronRight />
                  </h2>
                  <p>{m.sub}</p>
                </section>
              </button>
            );
          })}
        </section>
      ) : mode === 'quiz' ? (
        <Quiz key={session} {...props} />
      ) : (
        <CameraGame key={session} kind={mode} {...props} />
      )}
      <p className="work-note">
        <ShieldCheck size={16} /> Game rounds stay on this device. They never train your profile.
      </p>
    </main>
  );
}
type Finish = { again: () => void; exit: () => void };
function Results({ headline, info, again, exit }: Finish & { headline: string; info: string }) {
  return (
    <section className="space-empty">
      <Trophy size={42} color="var(--accent)" />
      <h2>{headline}</h2>
      <p>{info}</p>
      <div className="game-actions">
        <button className="pill primary" onClick={again}>
          Play again
        </button>
        <button className="pill secondary" onClick={exit}>
          Choose another game
        </button>
      </div>
    </section>
  );
}
function Quiz(props: Finish) {
  const [players, setPlayers] = useState(1);
  const [deck, setDeck] = useState<ReturnType<typeof questions>>([]);
  const [scores, score] = useState([0, 0]);
  const [i, round] = useState(0);
  const [guess, answer] = useState('');
  const step = deck[i],
    person = i % players;
  if (!deck.length)
    return (
      <section className="game-board">
        <img src={modes.quiz.image} alt="" />
        <div>
          <h2>Guess the Meme</h2>
          <p>Pick the original title for each image. In two-player mode, pass the device after each turn.</p>
          <div className="game-actions">
            {[1, 2].map((n) => (
              <button
                key={n}
                className={'pill ' + (n === 1 ? 'primary' : 'secondary')}
                onClick={() => {
                  setPlayers(n);
                  setDeck(questions(n));
                }}
              >
                {n === 1 ? 'Play solo' : 'Two players'}
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  if (!step) {
    const [a, b] = scores;
    return (
      <Results
        {...props}
        headline={
          players === 1
            ? a + ' of 5 correct'
            : a === b
              ? 'It’s a draw!'
              : 'Player ' + (a > b ? 1 : 2) + ' wins!'
        }
        info={
          players === 1
            ? 'Five rounds complete.'
            : 'Player 1 scored ' + a + '/5 · Player 2 scored ' + b + '/5'
        }
      />
    );
  }
  return (
    <section className="game-board">
      <img src={step.correct.poster} alt="Mystery meme" />
      <div>
        <span className="work-overline">
          {players === 2 ? 'Player ' + (person + 1) + ' · ' : ''} Round {Math.floor(i / players) + 1} / 5 ·
          Score {scores[person]}
        </span>
        <h2>Which title fits?</h2>
        {step.options.map((m) => (
          <button
            className={
              'game-option ' + (guess ? (m === step.correct ? 'right' : guess === m.id ? 'wrong' : '') : '')
            }
            disabled={!!guess}
            key={m.id}
            onClick={() => {
              if (guess) return;
              answer(m.id);
              if (m === step.correct) score((old) => old.map((n, j) => (j === person ? n + 1 : n)));
            }}
          >
            {m.name}
          </button>
        ))}
        {guess && (
          <>
            <p role="status">
              {guess === step.correct.id ? 'Correct!' : 'The title was “' + step.correct.name + '”.'}
            </p>
            <button
              className="pill primary"
              onClick={() => {
                answer('');
                round(i + 1);
              }}
            >
              {i + 1 === deck.length
                ? 'See results'
                : players === 2
                  ? 'Pass to player ' + (((i + 1) % players) + 1)
                  : 'Next round'}{' '}
              <ArrowRight size={18} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
function CameraGame({ kind, ...props }: Finish & { kind: 'match' | 'straight' }) {
  const straight = kind === 'straight',
    duration = straight ? 15000 : 8000;
  const [model] = useState(readProfile);
  const [poses] = useState(() => shuffle(challenges).slice(0, 5));
  const [cards] = useState(() => shuffle(originals.filter((m) => m.id.startsWith('card-'))).slice(0, 6));
  const [i, round] = useState(0),
    [score, points] = useState(0),
    [elapsed, showTime] = useState(0);
  const [visible, setVisible] = useState(false);
  const [result, finish] = useState<'hit' | 'timeout' | null>(null);
  const [ended, end] = useState(false);
  const camera = useCamera();
  const live = camera.state.status === 'camera-ready',
    pending = camera.state.status === 'requesting-permission';
  const clock = useRef(new ArenaClock(duration)),
    detector = useRef(new LiveReactions()),
    smiles = useRef(new ReactionEngine());
  const target = poses[i];
  const running = live && camera.previewLive && !ended;
  const vision = useVisionTracking({
    videoRef: camera.videoRef,
    enabled: running,
    onFrame(frame) {
      if (document.hidden || result || clock.current.done || !running) return;
      const seen = straight ? !!frame.faces.length : !!(frame.faces.length || frame.hands.length);
      const b = frame.faces[0]?.shapes;
      const mouth =
        b &&
        Math.min(b.mouthSmileLeft, b.mouthSmileRight) > 0.22 &&
        (b.mouthSmileLeft + b.mouthSmileRight) / 2 >= fitThresholds(model.examples).smile;
      const hit = straight
        ? !!smiles.current.update(mouth ? 'smile' : null, frame.timestampMs, 280)
        : detector.current.observe(frame, model).match?.cue === target;
      const answer = clock.current.update(frame.timestampMs, seen, hit);
      showTime(clock.current.elapsed);
      setVisible(seen);
      if (answer) {
        finish(answer);
        if (!straight && answer === 'hit') points((a) => a + 1);
        if (straight || i === poses.length - 1) {
          camera.stop();
          end(true);
        }
      }
    },
  });
  function reset() {
    clock.current = new ArenaClock(duration);
    detector.current = new LiveReactions();
    smiles.current = new ReactionEngine();
    finish(null);
    showTime(0);
    setVisible(false);
  }
  useEffect(() => {
    if (!live && !ended) reset();
  }, [live, ended]);
  if (ended)
    return (
      <Results
        {...props}
        headline={
          straight
            ? result === 'timeout'
              ? 'You held it!'
              : 'Smile detected'
            : score + ' of 5 poses matched'
        }
        info={
          straight
            ? 'Tracked time · ' + (Math.min(elapsed, duration) / 1000).toFixed(1) + 's'
            : (result === 'hit' ? 'Last pose matched. ' : 'Time ran out on the last pose. ') +
              'Camera stopped.'
        }
      />
    );
  const error = camera.state.status === 'error' ? cameraErrorCopy[camera.state.error] : null;
  const ready = vision.status === 'tracking-ready';
  return (
    <section className="game-board">
      <div className={'arena-stage' + (live && straight ? ' with-card' : '')}>
        {!live && <img src={modes[kind].image} alt="" />}
        {live && straight && (
          <img src={cards[Math.min(5, Math.floor(elapsed / 2500))].poster} alt="Reaction challenge" />
        )}
        <video
          ref={camera.videoRef}
          hidden={!live}
          playsInline
          autoPlay
          muted
          onPlaying={camera.onPreviewPlaying}
        />
      </div>
      <div>
        <span className="work-overline">
          {straight ? '15 seconds' : 'Round ' + (i + 1) + ' / 5 · Score ' + score}
        </span>
        <h2>{live && !straight ? cues[target] : modes[kind].title}</h2>
        {!live ? (
          <>
            <p>
              {straight
                ? 'Keep your face in view. A sustained smile ends the round.'
                : 'You have eight seconds per pose. Hold it briefly until the camera recognizes it.'}{' '}
              The clock starts when tracking begins.
            </p>
            {error && (
              <p role="alert">
                {error.title} {error.body}
              </p>
            )}
            <button className="pill primary" disabled={pending} onClick={camera.start}>
              <Camera size={18} />
              {pending ? 'Waiting for permission…' : 'Start camera'}
            </button>
          </>
        ) : (
          <>
            {vision.status === 'error' ? (
              <>
                <p role="alert">Tracking could not start. Retry or play Guess the Meme without a camera.</p>
                <button className="pill secondary" onClick={vision.retry}>
                  Retry tracking
                </button>
              </>
            ) : (
              <>
                <progress max={duration} value={Math.max(0, duration - elapsed)} />
                <b>{Math.max(0, (duration - elapsed) / 1000).toFixed(1)}s left</b>
                <p role="status">
                  {result
                    ? result === 'hit'
                      ? 'Matched!'
                      : 'Time’s up.'
                    : !ready
                      ? 'Loading tracking…'
                      : !visible
                        ? straight
                          ? 'Bring your face into view.'
                          : 'Show a hand or your face.'
                        : straight
                          ? 'Hold your straight face.'
                          : 'Hold the target pose for a moment.'}
                </p>
                {result && (
                  <button
                    className="pill primary"
                    onClick={() => {
                      round(i + 1);
                      reset();
                    }}
                  >
                    Next pose <ArrowRight size={18} />
                  </button>
                )}
              </>
            )}
            <button
              className="pill secondary"
              onClick={() => {
                camera.stop();
                props.exit();
              }}
            >
              Stop camera
            </button>
          </>
        )}
      </div>
    </section>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock3,
  Crown,
  Gamepad2,
  Home,
  Trophy,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { createGameSocket, parseSocketError } from '../socket/socket.js';
import { useServerCountdown } from '../hooks/useServerCountdown.js';
import { ANSWER_STYLES, AnswerShape } from '../components/game/AnswerShape.jsx';
import { QUESTION_TYPE_MAP } from '../components/quiz/questionMeta.jsx';
import { readLastSession } from '../lib/playerSession.js';
import Logo from '../components/ui/Logo.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import { cn } from '../lib/cn.js';

function NoSession() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-brand px-5 text-white">
      <div className="surface-grid pointer-events-none absolute inset-0 opacity-10" aria-hidden="true" />
      <div className="relative w-full max-w-sm text-center">
        <Logo invert to="/" />
        <span className="mx-auto mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-[#FFD84D]">
          <Gamepad2 className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold">No active game</h1>
        <p className="mt-2 text-sm text-white/70">
          This phone is not in a game yet. Enter the PIN from the host screen to join.
        </p>
        <Button variant="yellow" className="mt-6 w-full" as={Link} to="/">
          <Home className="h-4 w-4" /> Enter a game PIN
        </Button>
      </div>
    </div>
  );
}

function FatalScreen({ fatal }) {
  const isKicked = fatal?.code === 'KICKED';
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand px-5 text-center text-white">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-[#FFD84D]">
        {isKicked ? <X className="h-7 w-7" /> : <AlertCircle className="h-7 w-7" />}
      </span>
      <h1 className="mt-4 font-display text-3xl font-extrabold">
        {isKicked ? 'You were removed' : 'Game unavailable'}
      </h1>
      <p className="mt-2 max-w-sm text-sm text-white/70">
        {fatal?.message || 'This game is no longer available on this phone.'}
      </p>
      <Button variant="yellow" className="mt-6" as={Link} to="/">
        <Home className="h-4 w-4" /> Back to the PIN screen
      </Button>
    </div>
  );
}

function ScoreHeader({ snapshot, session, connected }) {
  const me = snapshot?.me;
  return (
    <header className="relative z-20 px-4 pt-4 sm:px-6">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <Logo invert compact to={null} />
        <div className="flex items-center gap-2">
          {!connected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4CC]/15 px-2.5 py-1 text-[10px] font-bold text-[#FFE08A]">
              <WifiOff className="h-3 w-3" /> offline
            </span>
          ) : null}
          <div className="text-right leading-tight">
            <p className="max-w-[10rem] truncate text-xs font-semibold text-white/70">
              {me?.nickname || session.nickname}
              {me?.teamName ? (
                <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wide">
                  {me.teamName}
                </span>
              ) : null}
            </p>
            <p className="font-display text-xl font-extrabold text-white">
              {(me?.score ?? 0).toLocaleString()}
              <span className="ml-1 text-[10px] font-semibold uppercase tracking-wide text-white/45">
                pts
              </span>
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

function LobbyView({ snapshot, session }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
      <div className="relative mb-8 h-24 w-24">
        {ANSWER_STYLES.map((style, index) => (
          <span
            key={style.id}
            className={cn(
              'absolute grid h-11 w-11 animate-float place-items-center rounded-xl text-white shadow-lg',
              style.colorClass,
            )}
            style={{
              left: index % 2 === 0 ? 0 : 'auto',
              right: index % 2 === 1 ? 0 : 'auto',
              top: index < 2 ? 0 : 'auto',
              bottom: index >= 2 ? 0 : 'auto',
              animationDelay: `${index * 0.25}s`,
            }}
          >
            <AnswerShape shape={style.shape} className="h-5 w-5" />
          </span>
        ))}
      </div>

      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD84D]">You're in!</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold">{session.nickname}</h1>
      {snapshot?.me?.teamName ? (
        <span className="mt-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
          Team {snapshot.me.teamName}
        </span>
      ) : null}
      <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">
        Look at the big screen. The host will start the first question soon.
      </p>
      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/70">
        <Users className="h-4 w-4" /> {snapshot?.game?.playerCount ?? 1} in the lobby
      </div>
    </div>
  );
}

function TimerBar({ question, countdown }) {
  const color =
    countdown.remainingSec <= 5
      ? 'bg-answer-red'
      : countdown.remainingSec <= 10
        ? 'bg-answer-yellow'
        : 'bg-answer-green';

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between text-[11px] font-semibold text-white/65">
        <span>
          Question {question.index + 1} of {question.total}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock3 className="h-3.5 w-3.5" /> {countdown.remainingSec}s
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
        <div
          className={cn('h-full rounded-full transition-[width] duration-100 ease-linear', color)}
          style={{ width: `${countdown.progress * 100}%` }}
        />
      </div>
    </div>
  );
}

function AnswerOptionButton({ option, index, selected, disabled, onClick }) {
  const style = ANSWER_STYLES[index % ANSWER_STYLES.length];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-3 text-center text-white transition active:scale-[0.98] disabled:opacity-45',
        style.colorClass,
        selected && 'ring-4 ring-white',
      )}
    >
      <AnswerShape shape={style.shape} className="h-7 w-7" />
      <span className="line-clamp-2 text-sm font-bold leading-tight">{option.text}</span>
      {selected ? (
        <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-white/25">
          <Check className="h-3 w-3" />
        </span>
      ) : null}
    </button>
  );
}

function QuestionView({
  snapshot,
  countdown,
  selected,
  setSelected,
  text,
  setText,
  sliderValue,
  setSliderValue,
  locked,
  ackError,
  expired,
  submitAnswer,
  chooseOption,
}) {
  const question = snapshot.question;
  const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
  const canAnswer =
    !locked && !expired && snapshot.game.phase === 'QUESTION' && countdown.remainingMs > 0;
  const isMulti = question.type === 'MULTI';
  const isSingle = ['MCQ', 'TRUE_FALSE', 'POLL'].includes(question.type);

  if (locked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
        <span className="grid h-20 w-20 place-items-center rounded-3xl bg-answer-green/20 text-[#B9F5A8]">
          <Check className="h-9 w-9" />
        </span>
        <h2 className="mt-4 font-display text-3xl font-extrabold">Answer locked in</h2>
        <p className="mt-2 text-sm text-white/65">Look at the big screen for the reveal.</p>
        {snapshot.myAnswer?.optionIds?.length ? (
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-answer-green" /> Answer recorded
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 pb-6 sm:px-6">
      <TimerBar question={question} countdown={countdown} />

      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/70">
          <meta.icon className="h-3 w-3" /> {meta.label}
        </span>
        {question.type === 'POLL' ? (
          <span className="text-[10px] font-semibold uppercase tracking-wide text-white/50">
            Just for fun
          </span>
        ) : null}
      </div>

      {expired ? (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-answer-red/30 bg-answer-red/10 px-3 py-2 text-sm font-semibold text-[#FFB9C5]">
          <Clock3 className="h-4 w-4" /> Time's up — no answer was recorded.
        </div>
      ) : null}

      {ackError ? (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-answer-red/30 bg-answer-red/10 px-3 py-2 text-sm text-[#FFB9C5]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {ackError}
        </div>
      ) : null}

      {snapshot.game.showQuestionToPlayers ? (
        <div className="mb-3 rounded-2xl bg-white px-4 py-3 text-ink shadow-card">
          <p className="break-words font-display text-lg font-extrabold leading-snug">
            {question.text}
          </p>
          {question.imageUrl ? (
            <img
              src={question.imageUrl}
              alt=""
              className="mt-3 max-h-44 w-full rounded-xl object-cover"
            />
          ) : null}
        </div>
      ) : null}

      {isSingle ? (
        <>
          <p className="mb-2 text-center text-xs font-semibold text-white/55">
            Tap the shape that matches the screen
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {question.options.map((option, index) => (
              <AnswerOptionButton
                key={option.id}
                option={option}
                index={index}
                selected={selected.includes(option.id)}
                disabled={!canAnswer}
                onClick={() => chooseOption(option.id)}
              />
            ))}
          </div>
        </>
      ) : null}

      {isMulti ? (
        <>
          <p className="mb-2 text-center text-xs font-semibold text-white/55">
            Select every correct answer, then lock it in
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {question.options.map((option, index) => {
              const isSelected = selected.includes(option.id);
              return (
                <AnswerOptionButton
                  key={option.id}
                  option={option}
                  index={index}
                  selected={isSelected}
                  disabled={!canAnswer}
                  onClick={() => {
                    if (!canAnswer) return;
                    setSelected((previous) =>
                      previous.includes(option.id)
                        ? previous.filter((id) => id !== option.id)
                        : [...previous, option.id],
                    );
                  }}
                />
              );
            })}
          </div>
          <Button
            size="lg"
            variant="yellow"
            className="mt-4 w-full"
            disabled={!canAnswer || selected.length === 0}
            onClick={() => submitAnswer()}
          >
            Lock answer
          </Button>
        </>
      ) : null}

      {question.type === 'TYPE_ANSWER' ? (
        <div className="flex flex-1 flex-col justify-center">
          <label htmlFor="answer-text" className="mb-2 text-center text-xs font-semibold text-white/55">
            Type your answer
          </label>
          <input
            id="answer-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canAnswer) submitAnswer();
            }}
            maxLength={60}
            autoFocus
            autoComplete="off"
            className="w-full rounded-2xl border-2 border-white/15 bg-white px-4 py-5 text-center font-display text-2xl font-extrabold text-ink outline-none focus:border-[#FFD84D]"
            placeholder="Your answer"
          />
          <Button
            size="lg"
            variant="yellow"
            className="mt-3 w-full"
            disabled={!canAnswer || !text.trim()}
            onClick={() => submitAnswer()}
          >
            Lock answer
          </Button>
        </div>
      ) : null}

      {question.type === 'SLIDER' ? (
        <div className="flex flex-1 flex-col justify-center">
          <div className="rounded-3xl bg-white p-5 text-ink">
            <p className="text-center text-xs font-bold uppercase tracking-wide text-muted">
              Slide to your answer
            </p>
            <p className="mt-2 text-center font-display text-4xl font-extrabold text-brand">
              {sliderValue}
              <span className="ml-1 text-lg font-semibold text-muted">
                {question.slider?.unit || ''}
              </span>
            </p>
            <input
              type="range"
              min={question.slider?.min}
              max={question.slider?.max}
              step={question.slider?.step || 1}
              value={sliderValue}
              onChange={(event) => setSliderValue(Number(event.target.value))}
              disabled={!canAnswer}
              className="mt-4 w-full accent-brand"
              aria-label="Your slider answer"
            />
            <div className="mt-1 flex justify-between text-[11px] font-medium text-muted">
              <span>
                {question.slider?.min}
                {question.slider?.unit ? ` ${question.slider.unit}` : ''}
              </span>
              <span>
                {question.slider?.max}
                {question.slider?.unit ? ` ${question.slider.unit}` : ''}
              </span>
            </div>
          </div>
          <Button
            size="lg"
            variant="yellow"
            className="mt-3 w-full"
            disabled={!canAnswer}
            onClick={() => submitAnswer()}
          >
            Lock answer
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function RevealView({ snapshot, result }) {
  const question = snapshot.question;
  const reveal = snapshot.reveal;
  const mine = result || reveal?.my;
  const isPoll = question?.type === 'POLL';

  const correctText = (() => {
    if (!reveal) return '';
    if (reveal.acceptedAnswers?.length) return reveal.acceptedAnswers.join(' / ');
    if (reveal.correctValue != null) {
      return `${reveal.correctValue}${question?.slider?.unit ? ` ${question.slider.unit}` : ''}`;
    }
    return (reveal.correctIds || [])
      .map((id) => question?.options?.find((option) => option.id === id)?.text)
      .filter(Boolean)
      .join(', ');
  })();

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
      {isPoll ? (
        <>
          <span className="grid h-20 w-20 place-items-center rounded-3xl bg-white/10 text-[#FFD84D]">
            <Check className="h-9 w-9" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold">Thanks for voting</h1>
          <p className="mt-2 text-sm text-white/65">Polls don't award points.</p>
        </>
      ) : mine?.answered === false || !mine ? (
        <>
          <span className="grid h-20 w-20 place-items-center rounded-3xl bg-white/10 text-white/60">
            <Clock3 className="h-9 w-9" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold">No answer</h1>
          <p className="mt-2 text-sm text-white/65">You didn't get an answer in before time.</p>
        </>
      ) : mine.correct ? (
        <>
          <span className="grid h-20 w-20 place-items-center rounded-3xl bg-answer-green/20 text-[#B9F5A8]">
            <Check className="h-9 w-9" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-[#B9F5A8]">Correct!</h1>
          <p className="mt-1 font-display text-4xl font-extrabold">+{mine.points}</p>
          {mine.streakBonus > 0 ? (
            <p className="mt-1 text-xs font-semibold text-[#FFD84D]">
              Includes a {mine.streakBonus} streak bonus
            </p>
          ) : null}
        </>
      ) : (
        <>
          <span className="grid h-20 w-20 place-items-center rounded-3xl bg-answer-red/20 text-[#FFB9C5]">
            <X className="h-9 w-9" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-[#FFB9C5]">Not this time</h1>
          <p className="mt-1 text-sm text-white/65">
            {mine?.points > 0 ? `Partial credit: +${mine.points}` : 'No points this question.'}
          </p>
        </>
      )}

      {!isPoll && correctText ? (
        <div className="mt-6 w-full max-w-sm rounded-2xl border border-white/15 bg-white/5 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">
            Correct answer
          </p>
          <p className="mt-1 font-display text-lg font-bold text-white">{correctText}</p>
        </div>
      ) : null}

      <div className="mt-6 flex items-center gap-5 text-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">Rank</p>
          <p className="font-display text-2xl font-extrabold text-white">
            {mine?.rank ? `#${mine.rank}` : '—'}
          </p>
        </div>
        <div className="h-8 w-px bg-white/15" />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">Score</p>
          <p className="font-display text-2xl font-extrabold text-white">
            {(mine?.totalScore ?? snapshot.me?.score ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="h-8 w-px bg-white/15" />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">Streak</p>
          <p className="font-display text-2xl font-extrabold text-[#FFD84D]">
            {mine?.streak ?? snapshot.me?.streak ?? 0}
          </p>
        </div>
      </div>

      <p className="mt-6 text-xs text-white/45">Look at the big screen for the answer chart.</p>
    </div>
  );
}

function LeaderboardView({ snapshot }) {
  const me = snapshot.me;
  const top = snapshot.leaderboard?.top || [];
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD84D]">Your rank</p>
      <p className="mt-1 font-display text-6xl font-extrabold">{me?.rank ? `#${me.rank}` : '—'}</p>
      <p className="mt-1 text-sm text-white/65">
        {me?.score?.toLocaleString() ?? 0} points
      </p>

      <div className="mt-7 w-full max-w-sm space-y-1.5">
        {top.slice(0, 5).map((player) => (
          <div
            key={player.playerId}
            className={cn(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-left',
              player.playerId === me?.playerId ? 'bg-white/15' : 'bg-white/5',
            )}
          >
            <span className="w-5 text-xs font-bold text-white/50">{player.rank}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">
              {player.nickname}
            </span>
            <span className="text-sm font-bold text-[#FFD84D]">
              {player.score.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-7 inline-flex items-center gap-2 text-xs text-white/50">
        <Clock3 className="h-4 w-4" /> Next question coming up
      </p>
    </div>
  );
}

function PodiumView({ snapshot, final }) {
  const rank = final?.rank ?? snapshot.me?.rank;
  const score = final?.score ?? snapshot.me?.score ?? 0;
  const top = snapshot.podium?.top3 || [];

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
      <Crown className="h-10 w-10 text-[#FFD84D]" />
      <p className="mt-2 text-xs font-bold uppercase tracking-[0.2em] text-[#FFD84D]">
        Final result
      </p>
      <p className="mt-1 font-display text-6xl font-extrabold">{rank ? `#${rank}` : '—'}</p>
      <p className="mt-1 text-sm font-semibold text-white/70">{score.toLocaleString()} points</p>

      {final ? (
        <p className="mt-2 text-xs text-white/50">
          {final.correctCount} correct · {Math.round((final.accuracy || 0) * 100)}% accuracy
        </p>
      ) : null}

      <div className="mt-6 w-full max-w-sm space-y-1.5">
        {top.map((player) => (
          <div
            key={player.playerId}
            className={cn(
              'flex items-center gap-2 rounded-xl px-3 py-2',
              player.playerId === snapshot.me?.playerId ? 'bg-white/15' : 'bg-white/5',
            )}
          >
            <span className="w-5 text-xs font-bold text-white/50">{player.rank}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{player.nickname}</span>
            <span className="text-sm font-bold text-[#FFD84D]">
              {player.score.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      <Button variant="yellow" className="mt-7" as={Link} to="/">
        <Home className="h-4 w-4" /> Back to the PIN screen
      </Button>
    </div>
  );
}

function PlayerGame({ session }) {
  const [snapshot, setSnapshot] = useState(null);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [fatal, setFatal] = useState(null);
  const [result, setResult] = useState(null);
  const [final, setFinal] = useState(null);
  const [selected, setSelected] = useState([]);
  const [text, setText] = useState('');
  const [sliderValue, setSliderValue] = useState(0);
  const [locked, setLocked] = useState(false);
  const [ackError, setAckError] = useState('');
  const [expired, setExpired] = useState(false);
  const rttRef = useRef(0);
  const questionStartedAt = useRef(Date.now());

  const resetForQuestion = useCallback((question) => {
    setSelected([]);
    setText('');
    setSliderValue(Number(question?.slider?.min ?? 0));
    setLocked(false);
    setAckError('');
    setExpired(false);
    setResult(null);
    questionStartedAt.current = Date.now();
  }, []);

  const applySnapshot = useCallback((state) => {
    if (!state) return;
    setSnapshot(state);
    if (state.game?.phase === 'QUESTION' && state.question) {
      setLocked(Boolean(state.me?.answered));
      setSelected(state.myAnswer?.optionIds || []);
      setText(state.myAnswer?.text || '');
      setSliderValue(
        state.myAnswer?.sliderValue ?? Number(state.question.slider?.min ?? 0),
      );
      setExpired(false);
    }
    if (state.reveal?.my) setResult(state.reveal.my);
  }, []);

  useEffect(() => {
    const connection = createGameSocket({
      role: 'player',
      gameId: session.gameId,
      playerToken: session.playerToken,
    });
    setSocket(connection);

    const onConnect = () => {
      setConnected(true);
      connection.emit('player:connect', {}, (response) => {
        if (response?.ok) applySnapshot(response.data);
      });
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (socketError) => {
      setConnected(false);
      const parsed = parseSocketError(socketError);
      if (['KICKED', 'GAME_ENDED', 'PLAYER_NOT_FOUND', 'UNAUTHENTICATED', 'TOKEN_INVALID'].includes(parsed.code)) {
        setFatal(parsed);
        connection.disconnect();
      }
    };

    const onState = (state) => applySnapshot(state);
    const onQuestion = (question) => {
      resetForQuestion(question);
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: { ...previous.game, phase: 'QUESTION', paused: false },
              question,
              reveal: null,
              leaderboard: null,
              myAnswer: null,
              me: { ...previous.me, answered: false },
            }
          : previous,
      );
    };
    const onTime = (timing) =>
      setSnapshot((previous) =>
        previous?.question
          ? {
              ...previous,
              question: {
                ...previous.question,
                releasedAt: timing.releasedAt,
                serverNow: timing.serverNow,
                remainingMs: timing.remainingMs,
              },
            }
          : previous,
      );
    const onResult = (payload) => {
      setResult(payload);
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              me: {
                ...previous.me,
                score: payload.totalScore ?? previous.me.score,
                streak: payload.streak ?? previous.me.streak,
                rank: payload.rank ?? previous.me.rank,
                answered: payload.answered ?? previous.me.answered,
              },
            }
          : previous,
      );
    };
    const onReveal = (reveal) =>
      setSnapshot((previous) =>
        previous
          ? { ...previous, game: { ...previous.game, phase: 'REVEAL' }, reveal }
          : previous,
      );
    const onLeaderboard = (leaderboard) =>
      setSnapshot((previous) =>
        previous
          ? { ...previous, game: { ...previous.game, phase: 'LEADERBOARD' }, leaderboard }
          : previous,
      );
    const onPodium = (podium) =>
      setSnapshot((previous) =>
        previous ? { ...previous, game: { ...previous.game, phase: 'PODIUM' }, podium } : previous,
      );
    const onFinal = (payload) => {
      setFinal(payload);
      setSnapshot((previous) =>
        previous
          ? { ...previous, me: { ...previous.me, score: payload.score, rank: payload.rank } }
          : previous,
      );
    };
    const onPaused = (payload) =>
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: { ...previous.game, paused: true, pauseReason: payload?.reason || 'HOST_PAUSED' },
            }
          : previous,
      );
    const onResumed = () =>
      setSnapshot((previous) =>
        previous
          ? { ...previous, game: { ...previous.game, paused: false, pauseReason: null } }
          : previous,
      );
    const onSettings = (settings) => {
      const showQuestionToPlayers = settings?.showQuestionToPlayers;
      setSnapshot((previous) => {
        if (!previous) return previous;
        const nextGame =
          typeof showQuestionToPlayers === 'boolean'
            ? { ...previous.game, showQuestionToPlayers }
            : previous.game;

        let nextQuestion = previous.question;
        if (showQuestionToPlayers === false && nextQuestion) {
          const { text: _text, imageUrl: _imageUrl, ...hiddenQuestion } = nextQuestion;
          nextQuestion = hiddenQuestion;
        }

        return nextQuestion === previous.question && nextGame === previous.game
          ? previous
          : { ...previous, game: nextGame, question: nextQuestion };
      });
    };
    const onQuestionContent = (content) => {
      setSnapshot((previous) => {
        if (!previous?.question || previous.question.index !== content?.index) return previous;
        const nextQuestion = { ...previous.question };
        if (content.text) nextQuestion.text = content.text;
        else delete nextQuestion.text;
        if (content.imageUrl) nextQuestion.imageUrl = content.imageUrl;
        else delete nextQuestion.imageUrl;
        return { ...previous, question: nextQuestion };
      });
    };
    const onEnded = () =>
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: {
                ...previous.game,
                phase: previous.game.phase === 'PODIUM' ? 'PODIUM' : 'ENDED',
              },
            }
          : previous,
      );
    const onKicked = () =>
      setFatal({ code: 'KICKED', message: 'The host removed you from this game.' });
    const onReplaced = () =>
      setFatal({
        code: 'SESSION_REPLACED',
        message: 'This player is open in another tab or on another device.',
      });

    connection.on('connect', onConnect);
    connection.on('disconnect', onDisconnect);
    connection.on('connect_error', onConnectError);
    connection.on('player:state', onState);
    connection.on('question:show', onQuestion);
    connection.on('question:time', onTime);
    connection.on('answer:result', onResult);
    connection.on('question:reveal', onReveal);
    connection.on('leaderboard', onLeaderboard);
    connection.on('game:podium', onPodium);
    connection.on('player:final', onFinal);
    connection.on('game:paused', onPaused);
    connection.on('game:resumed', onResumed);
    connection.on('game:settings', onSettings);
    connection.on('question:content', onQuestionContent);
    connection.on('game:ended', onEnded);
    connection.on('player:kicked', onKicked);
    connection.on('session:replaced', onReplaced);

    return () => {
      connection.removeAllListeners();
      connection.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [session.gameId, session.playerToken, applySnapshot, resetForQuestion]);

  // Round-trip time for latency compensation.
  useEffect(() => {
    if (!socket) return undefined;
    const ping = () => {
      const t0 = Date.now();
      socket.timeout(2500).emit('ping:app', { t0 }, (error) => {
        if (!error) rttRef.current = Math.min(Math.max(Date.now() - t0, 0), 2000);
      });
    };
    ping();
    const interval = setInterval(ping, 5000);
    return () => clearInterval(interval);
  }, [socket]);

  const question = snapshot?.question;
  const countdown = useServerCountdown({
    releasedAt: question?.releasedAt,
    serverNow: question?.serverNow,
    timeLimitSec: question?.timeLimitSec,
    active: snapshot?.game?.phase === 'QUESTION',
    paused: Boolean(snapshot?.game?.paused),
  });

  useEffect(() => {
    if (
      snapshot?.game?.phase === 'QUESTION' &&
      countdown.started &&
      countdown.remainingMs <= 0
    ) {
      setExpired(true);
    }
  }, [snapshot?.game?.phase, countdown.started, countdown.remainingMs]);

  const submitAnswer = useCallback(
    (overrides = {}) => {
      if (!socket || !question || locked || snapshot?.game?.paused) return;
      if (countdown.remainingMs <= 0) {
        setExpired(true);
        return;
      }

      const optionIds = overrides.optionIds ?? selected;
      const payload = {
        questionIndex: question.index,
        rttMs: Math.round(rttRef.current),
        clientElapsedMs: Math.max(0, Date.now() - questionStartedAt.current),
      };

      if (question.type === 'TYPE_ANSWER') {
        if (!text.trim()) {
          setAckError('Type an answer first.');
          return;
        }
        payload.text = text.trim();
      } else if (question.type === 'SLIDER') {
        payload.sliderValue = Number(sliderValue);
      } else {
        if (!optionIds.length) {
          setAckError('Choose an option first.');
          return;
        }
        payload.optionIds = optionIds;
      }

      setLocked(true);
      setAckError('');
      if (navigator.vibrate) navigator.vibrate(20);

      socket.timeout(6000).emit('answer:submit', payload, (timeoutError, response) => {
        if (timeoutError) {
          setLocked(false);
          setAckError('No response from the server. Check your connection and try again.');
          return;
        }
        if (!response?.accepted) {
          setLocked(false);
          setAckError(response?.message || 'Your answer was not accepted.');
          if (response?.code === 'ANSWER_WINDOW_CLOSED') setExpired(true);
        }
      });
    },
    [socket, question, locked, snapshot?.game?.paused, countdown.remainingMs, selected, text, sliderValue],
  );

  const chooseOption = (optionId) => {
    if (locked) return;
    setSelected([optionId]);
    submitAnswer({ optionIds: [optionId] });
  };

  if (fatal) return <FatalScreen fatal={fatal} />;

  if (!snapshot) {
    return (
      <div className="flex min-h-screen flex-col bg-brand">
        <ScoreHeader snapshot={null} session={session} connected={connected} />
        <div className="flex flex-1 items-center justify-center px-5">
          <div className="w-full max-w-sm space-y-3">
            <Skeleton className="h-24 w-full bg-white/10" />
            <Skeleton className="h-12 w-full bg-white/10" />
          </div>
        </div>
      </div>
    );
  }

  const phase = snapshot.game.phase;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-brand text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '30px 30px',
        }}
        aria-hidden="true"
      />

      <ScoreHeader snapshot={snapshot} session={session} connected={connected} />

      {!connected ? (
        <div className="relative z-10 mx-4 mt-3 rounded-lg bg-[#7A5A00] px-3 py-1.5 text-center text-[11px] font-semibold text-[#FFF4CC]">
          Reconnecting… your score is safe.
        </div>
      ) : null}

      <main className="relative z-10 flex flex-1 flex-col">
        {phase === 'LOBBY' ? <LobbyView snapshot={snapshot} session={session} /> : null}
        {phase === 'QUESTION' && question ? (
          <QuestionView
            snapshot={snapshot}
            countdown={countdown}
            selected={selected}
            setSelected={setSelected}
            text={text}
            setText={setText}
            sliderValue={sliderValue}
            setSliderValue={setSliderValue}
            locked={locked}
            ackError={ackError}
            expired={expired}
            submitAnswer={submitAnswer}
            chooseOption={chooseOption}
          />
        ) : null}
        {phase === 'REVEAL' ? <RevealView snapshot={snapshot} result={result} /> : null}
        {phase === 'LEADERBOARD' ? <LeaderboardView snapshot={snapshot} /> : null}
        {phase === 'PODIUM' ? <PodiumView snapshot={snapshot} final={final} /> : null}
        {phase === 'ENDED' ? (
          <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
            <Trophy className="h-10 w-10 text-[#FFD84D]" />
            <h1 className="mt-3 font-display text-3xl font-extrabold">Game ended</h1>
            <p className="mt-2 text-sm text-white/65">Thanks for playing!</p>
            <Button variant="yellow" className="mt-6" as={Link} to="/">
              <Home className="h-4 w-4" /> Back to the PIN screen
            </Button>
          </div>
        ) : null}
      </main>

      {snapshot.game.paused ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-brand/85 px-5 backdrop-blur">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center text-ink">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
              <Clock3 className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-extrabold">Game paused</h2>
            <p className="mt-2 text-sm text-muted">
              {snapshot.game.pauseReason === 'HOST_DISCONNECTED'
                ? 'Waiting for the host to come back.'
                : 'The host paused the game. The timer is frozen.'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function Play() {
  const session = readLastSession();
  if (!session) return <NoSession />;
  return <PlayerGame session={session} />;
}

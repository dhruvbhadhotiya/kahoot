import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pause,
  Play,
  Radio,
  SkipForward,
  Square,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { gamesApi } from '../../api/games.js';
import { createGameSocket, parseSocketError } from '../../socket/socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useServerCountdown } from '../../hooks/useServerCountdown.js';
import { QUESTION_TYPE_MAP } from '../../components/quiz/questionMeta.jsx';
import { ANSWER_STYLES, AnswerShape } from '../../components/game/AnswerShape.jsx';
import TimerRing from '../../components/game/TimerRing.jsx';
import RevealChart from '../../components/game/RevealChart.jsx';
import Leaderboard from '../../components/game/Leaderboard.jsx';
import Podium from '../../components/game/Podium.jsx';
import Logo from '../../components/ui/Logo.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { cn } from '../../lib/cn.js';
import { playBeep, readSoundPreference, writeSoundPreference } from '../../lib/sound.js';

const emptyCounts = { answered: 0, total: 0, connected: 0 };

function HostLoader() {
  return (
    <div className="min-h-screen bg-brand-deeper p-6">
      <Skeleton className="h-10 w-52 bg-white/10" />
      <div className="mx-auto mt-16 max-w-5xl space-y-4">
        <Skeleton className="h-14 w-2/3 bg-white/10" />
        <Skeleton className="h-72 w-full bg-white/10" />
      </div>
    </div>
  );
}

function PlayerChip({ player, teamColor, teamName, onKick }) {
  return (
    <div className="group flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2">
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: teamColor || '#FFFFFF' }}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{player.nickname}</p>
        {teamName ? (
          <p className="truncate text-[10px] font-medium text-white/45">{teamName}</p>
        ) : null}
      </div>
      <span
        className={cn('h-1.5 w-1.5 rounded-full', player.connected ? 'bg-answer-green' : 'bg-white/30')}
        title={player.connected ? 'Connected' : 'Offline'}
      />
      <button
        type="button"
        onClick={() => onKick(player.playerId)}
        className="grid h-6 w-6 place-items-center rounded-md text-white/40 opacity-0 transition hover:bg-answer-red/20 hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={`Remove ${player.nickname}`}
        title="Remove player"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function LobbyView({ snapshot, pending, onStart, onLock, onKick, onToggleQuestionVisibility }) {
  const { game, players = [] } = snapshot;
  const joinUrl = `${window.location.origin}/join/${game.pin}`;
  const openedOnLocalhost = ['localhost', '127.0.0.1', '::1'].includes(
    window.location.hostname,
  );

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="rounded-3xl bg-white p-6 text-ink shadow-lift sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Join the game</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <p className="font-display text-5xl font-extrabold tracking-[0.18em] text-ink sm:text-6xl">
            {game.pin.slice(0, 3)} {game.pin.slice(3)}
          </p>
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
            {players.length} player{players.length === 1 ? '' : 's'}
          </span>
          {game.teamMode ? (
            <span className="rounded-full bg-[#FFF4CC] px-3 py-1 text-xs font-bold text-[#7A5A00]">
              Team mode
            </span>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="w-fit rounded-2xl border border-line bg-white p-3">
            <QRCodeSVG value={joinUrl} size={150} bgColor="#ffffff" fgColor="#1F1235" level="M" />
          </div>
          <div className="min-w-0 text-sm text-muted">
            <p className="font-semibold text-ink">Scan or open</p>
            <p className="mt-1 break-all text-xs">{joinUrl}</p>
            <p className="mt-3 text-xs leading-relaxed">
              Players answer from their phone. Turn on phone display below to also show the
              question text on every student screen.
            </p>
          </div>
        </div>

        {openedOnLocalhost ? (
          <div className="mt-4 rounded-xl border border-[#D89E00]/30 bg-[#FFF4CC] px-3 py-2.5 text-xs leading-relaxed text-[#6B4E00]">
            <strong>Phones cannot open localhost.</strong> Open the host screen using the Vite
            <em> Network</em> URL (for example <code>http://192.168.x.x:5173</code>) and the QR code
            will point to that Wi-Fi address. The terminal prints it when `npm run dev` starts.
          </div>
        ) : null}

        <div className="mt-7 flex flex-wrap gap-2">
          <Button size="lg" onClick={onStart} disabled={players.length === 0 || pending} loading={pending}>
            <Play className="h-4 w-4" /> Start game
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={onLock}
            disabled={pending}
          >
            {game.locked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {game.locked ? 'Unlock lobby' : 'Lock lobby'}
          </Button>
        </div>
        {game.locked ? (
          <p className="mt-3 text-xs font-semibold text-answer-red">
            Lobby is locked — new players cannot join.
          </p>
        ) : null}

        <button
          type="button"
          role="switch"
          aria-checked={Boolean(game.showQuestionToPlayers)}
          onClick={onToggleQuestionVisibility}
          disabled={Boolean(pending)}
          className="mt-5 flex w-full items-start gap-3 rounded-xl border border-line bg-canvas px-3 py-2.5 text-left transition hover:border-brand/40 disabled:opacity-60"
        >
          <span
            className={cn(
              'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg',
              game.showQuestionToPlayers ? 'bg-brand text-white' : 'bg-white text-muted',
            )}
          >
            {game.showQuestionToPlayers ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">Show question on student phones</span>
              <span
                className={cn(
                  'relative h-5 w-9 shrink-0 rounded-full transition',
                  game.showQuestionToPlayers ? 'bg-brand' : 'bg-line',
                )}
                aria-hidden="true"
              >
                <span
                  className={cn(
                    'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all',
                    game.showQuestionToPlayers ? 'left-[1.125rem]' : 'left-0.5',
                  )}
                />
              </span>
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">
              {game.showQuestionToPlayers
                ? 'On — students see the question text and image on their phones.'
                : 'Off — the question only appears on this screen. You can change this any time.'}
            </span>
          </span>
        </button>

        {players.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Waiting for the first player to join…</p>
        ) : null}
      </div>

      <div className="rounded-3xl border border-white/15 bg-white/5 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">Lobby</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-white/60">
            <Users className="h-3.5 w-3.5" /> {players.length} joined
          </span>
        </div>

        {players.length === 0 ? (
          <div className="mt-6 grid place-items-center rounded-2xl border border-dashed border-white/20 py-16 text-center">
            <Radio className="h-7 w-7 text-white/30" />
            <p className="mt-3 text-sm font-semibold text-white/70">Nicknames will appear here</p>
            <p className="mt-1 text-xs text-white/40">Share the PIN or QR code to get started.</p>
          </div>
        ) : (
          <div className="mt-4 grid max-h-[52vh] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {players.map((player) => {
              const team = game.teams?.find((entry) => entry.id === player.teamId);
              return (
                <PlayerChip
                  key={player.playerId}
                  player={player}
                  teamColor={team?.color}
                  teamName={team?.name}
                  onKick={onKick}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function QuestionStage({ snapshot, countdown, showAnswer }) {
  const { question, reveal, hostQuestion, game } = snapshot;
  if (!question) return null;

  const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
  const isReveal = Boolean(reveal);
  const correctIds = reveal?.correctIds || hostQuestion?.correctIds || [];
  const counts = new Map((reveal?.distribution || []).map((entry) => [entry.key, entry.count]));
  const showCorrect = isReveal || showAnswer;
  const isOptionType = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(question.type);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/80">
            Question {question.index + 1} / {question.total}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/80">
            <meta.icon className="h-3.5 w-3.5" /> {meta.label}
          </span>
          {isReveal ? (
            <span className="rounded-full bg-answer-green/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#B9F5A8]">
              Reveal
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-xs text-white/60">
            <p className="font-bold text-white">
              {snapshot.counts?.answered ?? 0}/{snapshot.counts?.total ?? game.playerCount}
            </p>
            <p>answered</p>
          </div>
          {!isReveal ? (
            <TimerRing progress={countdown.progress} seconds={countdown.remainingSec} size={92} />
          ) : null}
        </div>
      </div>

      <div className="mt-5 rounded-3xl bg-white p-5 text-ink shadow-lift sm:p-7">
        <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
          {question.text}
        </h1>
        {question.imageUrl ? (
          <img
            src={question.imageUrl}
            alt=""
            className="mt-4 max-h-52 w-full rounded-2xl object-cover"
          />
        ) : null}

        {isOptionType ? (
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {question.options.map((option, index) => {
              const style = ANSWER_STYLES[index % ANSWER_STYLES.length];
              const isCorrect = showCorrect && correctIds.includes(option.id);
              return (
                <div
                  key={option.id}
                  className={cn(
                    'relative flex min-h-[84px] items-center gap-3 rounded-xl px-4 py-3 text-white transition',
                    style.colorClass,
                    isReveal && question.type !== 'POLL' && !isCorrect && 'opacity-35',
                    isCorrect && 'ring-4 ring-inset ring-white/80',
                  )}
                >
                  <AnswerShape shape={style.shape} className="h-7 w-7 shrink-0" />
                  <span className="min-w-0 flex-1 font-display text-lg font-bold leading-tight sm:text-xl">
                    {option.text}
                  </span>
                  {isCorrect ? (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/25">
                      <Check className="h-5 w-5" />
                    </span>
                  ) : null}
                  {isReveal ? (
                    <span className="shrink-0 rounded-lg bg-black/20 px-2 py-1 text-sm font-extrabold">
                      {counts.get(option.id) || 0}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-line bg-canvas p-5">
            {question.type === 'SLIDER' ? (
              <p className="text-sm font-semibold text-muted">
                Slider {question.slider?.min}–{question.slider?.max}
                {question.slider?.unit ? ` ${question.slider.unit}` : ''}
                {showCorrect && reveal?.correctValue != null ? (
                  <span className="ml-2 text-answer-green">
                    target {reveal.correctValue} ±{reveal.tolerance}
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted">
                Players type a short answer on their phone.
                {showCorrect && reveal?.acceptedAnswers?.length ? (
                  <span className="ml-2 text-answer-green">
                    Accepted: {reveal.acceptedAnswers.join(' · ')}
                  </span>
                ) : null}
              </p>
            )}
          </div>
        )}

        {isReveal ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
            <span>
              <strong className="text-ink">{reveal.answeredCount}</strong> answered
            </span>
            {reveal.accuracy != null ? (
              <span>
                <strong className="text-ink">{Math.round(reveal.accuracy * 100)}%</strong> correct
              </span>
            ) : (
              <span>Poll — no correct answer</span>
            )}
            <span>
              Avg response <strong className="text-ink">{Math.round(reveal.avgResponseMs)} ms</strong>
            </span>
            {reveal.explanation ? (
              <span className="w-full italic text-muted">{reveal.explanation}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      {isReveal && question ? (
        <div className="mt-5 rounded-3xl bg-white p-4 text-ink shadow-card sm:p-5">
          <RevealChart question={question} reveal={reveal} />
        </div>
      ) : null}
    </div>
  );
}

export default function HostGame() {
  const { pin } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['host-game', pin],
    queryFn: () => gamesApi.hostState(pin),
    retry: 1,
  });

  const [snapshot, setSnapshot] = useState(null);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [pending, setPending] = useState('');
  const [fatal, setFatal] = useState(null);
  const [endOpen, setEndOpen] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [soundOn, setSoundOn] = useState(() => readSoundPreference());

  const initialized = useRef(false);
  const soundRef = useRef(soundOn);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    if (data && !initialized.current) {
      setSnapshot(data);
      initialized.current = true;
    }
  }, [data]);

  useEffect(() => {
    if (!data?.game?.id || !token) return undefined;

    const gameId = data.game.id;
    const connection = createGameSocket({ role: 'host', token, gameId });
    setSocket(connection);

    const onConnect = () => {
      setConnected(true);
      connection.emit('host:sync', {}, (response) => {
        if (response?.ok) setSnapshot(response.data);
      });
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (socketError) => {
      setConnected(false);
      const parsed = parseSocketError(socketError);
      if (['GAME_NOT_ACTIVE', 'GAME_NOT_FOUND', 'UNAUTHENTICATED', 'TOKEN_INVALID'].includes(parsed.code)) {
        setFatal(parsed);
        connection.disconnect();
      }
    };

    const onState = (state) => setSnapshot(state);
    const onLobby = (payload) =>
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              players: payload.players,
              counts: {
                ...(previous.counts || emptyCounts),
                total: payload.count,
              },
              game: {
                ...previous.game,
                playerCount: payload.count,
                locked: payload.locked,
              },
            }
          : previous,
      );
    const onQuestion = (question) => {
      setShowAnswer(false);
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: {
                ...previous.game,
                phase: 'QUESTION',
                status: 'LIVE',
                currentIndex: question.index,
              },
              question,
              hostQuestion: null,
              reveal: null,
              leaderboard: null,
              counts: {
                ...(previous.counts || emptyCounts),
                answered: 0,
                total: previous.counts?.total ?? previous.game.playerCount,
              },
            }
          : previous,
      );
      if (soundRef.current) playBeep({ frequency: 660 });
    };
    const onHostQuestion = (hostQuestion) =>
      setSnapshot((previous) => (previous ? { ...previous, hostQuestion } : previous));
    const onCount = (counts) =>
      setSnapshot((previous) =>
        previous ? { ...previous, counts: { ...previous.counts, ...counts } } : previous,
      );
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
    const onReveal = (reveal) => {
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: { ...previous.game, phase: 'REVEAL' },
              reveal,
            }
          : previous,
      );
      if (soundRef.current) playBeep({ frequency: 880 });
    };
    const onLeaderboard = (leaderboard) =>
      setSnapshot((previous) =>
        previous ? { ...previous, game: { ...previous.game, phase: 'LEADERBOARD' }, leaderboard } : previous,
      );
    const onPodium = (podium) => {
      setSnapshot((previous) =>
        previous ? { ...previous, game: { ...previous.game, phase: 'PODIUM' }, podium } : previous,
      );
      if (soundRef.current) playBeep({ frequency: 990, duration: 0.2 });
    };
    const onPaused = (payload) =>
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: {
                ...previous.game,
                paused: true,
                pauseReason: payload?.reason || 'HOST_PAUSED',
              },
            }
          : previous,
      );
    const onResumed = () =>
      setSnapshot((previous) =>
        previous
          ? { ...previous, game: { ...previous.game, paused: false, pauseReason: null } }
          : previous,
      );
    const onSettings = (settings) =>
      setSnapshot((previous) =>
        previous
          ? {
              ...previous,
              game: {
                ...previous.game,
                ...(typeof settings?.showQuestionToPlayers === 'boolean'
                  ? { showQuestionToPlayers: settings.showQuestionToPlayers }
                  : {}),
              },
            }
          : previous,
      );
    const onEnded = () =>
      setSnapshot((previous) =>
        previous ? { ...previous, game: { ...previous.game, phase: 'ENDED' } } : previous,
      );

    connection.on('connect', onConnect);
    connection.on('disconnect', onDisconnect);
    connection.on('connect_error', onConnectError);
    connection.on('host:state', onState);
    connection.on('lobby:players', onLobby);
    connection.on('question:show', onQuestion);
    connection.on('question:host', onHostQuestion);
    connection.on('answer:count', onCount);
    connection.on('question:time', onTime);
    connection.on('question:reveal', onReveal);
    connection.on('leaderboard', onLeaderboard);
    connection.on('game:podium', onPodium);
    connection.on('game:paused', onPaused);
    connection.on('game:resumed', onResumed);
    connection.on('game:settings', onSettings);
    connection.on('game:ended', onEnded);

    return () => {
      connection.removeAllListeners();
      connection.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [data?.game?.id, token]);

  const question = snapshot?.question;
  const countdown = useServerCountdown({
    releasedAt: question?.releasedAt,
    serverNow: question?.serverNow,
    timeLimitSec: question?.timeLimitSec,
    active: snapshot?.game?.phase === 'QUESTION',
    paused: Boolean(snapshot?.game?.paused),
  });

  const control = useCallback(
    (event, payload = {}, onOk) => {
      if (!socket || pending) return;
      setPending(event);
      socket.timeout(7000).emit(event, payload, (timeoutError, response) => {
        setPending('');
        if (timeoutError) {
          toast.error('The server did not respond. Check the connection.');
          return;
        }
        if (!response?.ok) {
          toast.error(response?.message || 'That action could not be completed.');
          return;
        }
        onOk?.(response);
      });
    },
    [socket, pending],
  );

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    writeSoundPreference(next);
    if (next) playBeep({ frequency: 720 });
  };

  if (isLoading) return <HostLoader />;
  if (isError) {
    return (
      <div className="grid min-h-screen place-items-center bg-brand-deeper px-5">
        <Card className="w-full max-w-md">
          <ErrorState
            title="Could not open this game"
            message={error?.message}
            onRetry={refetch}
          />
          <div className="px-6 pb-6 text-center">
            <Button variant="secondary" onClick={() => navigate('/host/quizzes')}>
              Back to quizzes
            </Button>
          </div>
        </Card>
      </div>
    );
  }
  if (fatal) {
    return (
      <div className="grid min-h-screen place-items-center bg-brand-deeper px-5">
        <Card className="w-full max-w-md p-6 text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">Game unavailable</h1>
          <p className="mt-2 text-sm text-muted">{fatal.message}</p>
          <Button className="mt-5" onClick={() => navigate('/host/quizzes')}>
            Back to quizzes
          </Button>
        </Card>
      </div>
    );
  }
  if (!snapshot) return <HostLoader />;

  const { game, counts = emptyCounts, players = [] } = snapshot;
  const phase = game.phase;
  const gameId = game.id;

  const toggleQuestionVisibility = () =>
    control('host:set-question-visibility', {
      showQuestionToPlayers: !game.showQuestionToPlayers,
    });

  const handleEnd = () => {
    control('host:end', {}, (response) => {
      setEndOpen(false);
      if (response.data?.wasLobby) navigate('/host/quizzes');
      else navigate(`/host/reports/${gameId}`);
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-deeper text-white">
      <header className="border-b border-white/10 bg-brand-deeper/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo invert compact to={null} />
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-bold text-white">{game.quizTitle}</p>
              <p className="text-[11px] uppercase tracking-wide text-white/50">PIN {game.pin}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75">
              <Users className="h-3.5 w-3.5" /> {players.length}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                connected ? 'bg-answer-green/15 text-[#B9F5A8]' : 'bg-[#FFF4CC]/15 text-[#FFE08A]',
              )}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {connected ? 'Live' : 'Reconnecting'}
            </span>
            {['QUESTION', 'REVEAL', 'LEADERBOARD'].includes(phase) ? (
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(game.showQuestionToPlayers)}
                onClick={toggleQuestionVisibility}
                disabled={Boolean(pending)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition disabled:opacity-50',
                  game.showQuestionToPlayers
                    ? 'border-[#FFD84D]/50 bg-[#FFD84D]/15 text-[#FFD84D]'
                    : 'border-white/15 text-white/70 hover:bg-white/10 hover:text-white',
                )}
                title={
                  game.showQuestionToPlayers
                    ? 'Hide question on student phones'
                    : 'Show question on student phones'
                }
              >
                {game.showQuestionToPlayers ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {game.showQuestionToPlayers ? 'Questions on phones' : 'Big screen only'}
                </span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleSound}
              className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
              aria-label={soundOn ? 'Mute game sounds' : 'Enable game sounds'}
              title={soundOn ? 'Mute' : 'Sound on'}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {!connected ? (
        <div className="bg-[#7A5A00] px-4 py-2 text-center text-xs font-semibold text-[#FFF4CC]">
          Reconnecting to the game server…
        </div>
      ) : null}

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10">
        {phase === 'LOBBY' ? (
          <LobbyView
            snapshot={{ ...snapshot, players }}
            pending={Boolean(pending)}
            onStart={() => control('host:start')}
            onLock={() => control('host:lock', { locked: !game.locked })}
            onKick={(playerId) => control('host:kick', { playerId })}
            onToggleQuestionVisibility={toggleQuestionVisibility}
          />
        ) : null}

        {phase === 'QUESTION' || phase === 'REVEAL' ? (
          <QuestionStage snapshot={snapshot} countdown={countdown} showAnswer={showAnswer} />
        ) : null}

        {phase === 'LEADERBOARD' ? (
          <div className="mx-auto w-full max-w-2xl rounded-3xl bg-white p-5 text-ink shadow-lift sm:p-7">
            <Leaderboard
              top={snapshot.leaderboard?.top || []}
              teams={snapshot.leaderboard?.teams || []}
              total={snapshot.leaderboard?.total || players.length}
            />
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button size="lg" onClick={() => control('host:next')} loading={pending === 'host:next'}>
                Next question
              </Button>
              <Button size="lg" variant="secondary" onClick={() => setEndOpen(true)}>
                End game
              </Button>
            </div>
          </div>
        ) : null}

        {phase === 'PODIUM' ? (
          <div className="mx-auto w-full max-w-4xl">
            <Podium podium={snapshot.podium} />
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Button
                variant="yellow"
                size="lg"
                onClick={() => navigate(`/host/reports/${gameId}`)}
              >
                <Trophy className="h-4 w-4" /> View report
              </Button>
              <Button variant="outline-light" size="lg" onClick={() => setEndOpen(true)}>
                End game
              </Button>
            </div>
          </div>
        ) : null}

        {phase === 'ENDED' ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-white/15 bg-white/5 p-8 text-center">
            <Trophy className="mx-auto h-10 w-10 text-[#FFD84D]" />
            <h1 className="mt-3 font-display text-3xl font-extrabold">Game ended</h1>
            <p className="mt-2 text-sm text-white/65">
              The room is closed. The report is built from the questions that were actually played.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button variant="yellow" onClick={() => navigate(`/host/reports/${gameId}`)}>
                View report
              </Button>
              <Button variant="outline-light" onClick={() => navigate('/host/quizzes')}>
                Back to quizzes
              </Button>
            </div>
          </div>
        ) : null}
      </main>

      <footer className="sticky bottom-0 z-20 border-t border-white/10 bg-brand-deeper/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
          <p className="mr-auto hidden text-xs text-white/50 sm:block">
            {counts.answered}/{counts.total} answered · {counts.connected} connected
          </p>

          {phase === 'QUESTION' ? (
            <>
              <Button
                size="sm"
                variant="outline-light"
                onClick={() => setShowAnswer((value) => !value)}
                disabled={!snapshot.hostQuestion}
              >
                {showAnswer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showAnswer ? 'Hide answer' : 'Show answer'}
              </Button>
              <Button
                size="sm"
                variant="outline-light"
                onClick={() => control('host:pause')}
                loading={pending === 'host:pause'}
              >
                <Pause className="h-4 w-4" /> Pause
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => control('host:skip')}
                loading={pending === 'host:skip'}
              >
                <SkipForward className="h-4 w-4" /> Skip
              </Button>
            </>
          ) : null}

          {phase === 'REVEAL' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => control('host:next')}
              loading={pending === 'host:next'}
            >
              {game.currentIndex >= game.totalQuestions - 1 ? (
                <>
                  <Trophy className="h-4 w-4" /> Show podium
                </>
              ) : (
                'Next'
              )}
            </Button>
          ) : null}

          {phase === 'LEADERBOARD' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => control('host:next')}
              loading={pending === 'host:next'}
            >
              Next question
            </Button>
          ) : null}

          {phase !== 'ENDED' ? (
            <Button size="sm" variant="danger" onClick={() => setEndOpen(true)}>
              <Square className="h-3.5 w-3.5" /> End game
            </Button>
          ) : null}
        </div>
      </footer>

      {game.paused ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-brand-deeper/80 px-5 backdrop-blur">
          <Card className="w-full max-w-sm p-6 text-center text-ink">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
              <Pause className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-extrabold">Game paused</h2>
            <p className="mt-2 text-sm text-muted">
              {game.pauseReason === 'HOST_DISCONNECTED'
                ? 'Waiting for the host connection to return.'
                : 'The timer is frozen for everyone.'}
            </p>
            <Button
              className="mt-5 w-full"
              onClick={() => control('host:resume')}
              loading={pending === 'host:resume'}
            >
              <Play className="h-4 w-4" /> Resume game
            </Button>
          </Card>
        </div>
      ) : null}

      <ConfirmDialog
        open={endOpen}
        title="End this game?"
        description="The room will close and the report will be available immediately."
        confirmLabel="End game"
        loading={pending === 'host:end'}
        onClose={() => setEndOpen(false)}
        onConfirm={handleEnd}
      >
        <p className="text-sm leading-relaxed text-muted">
          Players will be disconnected from the live game. Questions already answered stay in the
          report; a game ended in the lobby has no results.
        </p>
      </ConfirmDialog>
    </div>
  );
}

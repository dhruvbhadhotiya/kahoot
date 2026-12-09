import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  AlertCircle,
  Gamepad2,
  Lock,
  Sparkles,
  Users,
} from 'lucide-react';
import { gamesApi } from '../api/games.js';
import {
  getDeviceId,
  readLastSession,
  savePlayerSession,
} from '../lib/playerSession.js';
import Logo from '../components/ui/Logo.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';

const validateNickname = (raw) => {
  const value = raw.trim();
  if (value.length < 2 || value.length > 15) {
    return 'Nickname must be 2–15 characters.';
  }
  if (!/^[A-Za-z0-9 _-]+$/.test(value)) {
    return 'Use letters, numbers, spaces, hyphens or underscores only.';
  }
  return '';
};

export default function Join() {
  const { pin = '' } = useParams();
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['game-info', pin],
    queryFn: () => gamesApi.info(pin),
    retry: 0,
    enabled: /^\d{6}$/.test(pin),
  });

  const [nickname, setNickname] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const lastSession = readLastSession();
  const canRejoin =
    lastSession?.pin === pin &&
    (!data?.gameId || lastSession.gameId === data.gameId);

  const handleJoin = async (event) => {
    event.preventDefault();
    setServerError('');
    setSuggestions([]);

    const issue = validateNickname(nickname);
    if (issue) {
      setFieldError(issue);
      return;
    }
    setFieldError('');
    setSubmitting(true);

    try {
      const joined = await gamesApi.join(pin, {
        nickname: nickname.trim(),
        deviceId: getDeviceId(),
      });
      savePlayerSession({ ...joined, pin, joinedAt: new Date().toISOString() });
      navigate('/play', { replace: true });
    } catch (joinError) {
      if (joinError.code === 'NICKNAME_TAKEN' && joinError.details?.length) {
        setSuggestions(joinError.details.map((detail) => detail.message));
      }
      if (joinError.code === 'GAME_ALREADY_STARTED' && canRejoin) {
        setServerError('This game has started — use “Rejoin” below to continue.');
      } else {
        setServerError(joinError.message);
      }
      setSubmitting(false);
    }
  };

  const rejoin = () => {
    if (lastSession?.pin === pin) navigate('/play', { replace: true });
  };

  const invalidPin = !/^\d{6}$/.test(pin);
  const notFound = isError && ['GAME_NOT_FOUND', 'ROUTE_NOT_FOUND'].includes(error?.code);
  const started = data && data.status !== 'LOBBY';

  return (
    <div className="relative flex min-h-screen flex-col bg-brand text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.1]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full border-[38px] border-white/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rotate-12 rounded-3xl border-[30px] border-white/10"
        aria-hidden="true"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between px-5 py-6">
        <Logo invert to="/" />
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-start justify-center px-5 pb-16 sm:items-center">
        <Card className="w-full max-w-md overflow-hidden p-0 text-ink">
          <div className="border-b border-line bg-canvas px-6 py-5 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Game PIN</p>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {pin.padEnd(6, '—').slice(0, 6).split('').map((digit, index) => (
                <span
                  key={`${digit}-${index}`}
                  className="grid h-12 w-10 place-items-center rounded-lg border border-line bg-white font-display text-2xl font-extrabold text-ink"
                >
                  {digit}
                </span>
              ))}
            </div>
          </div>

          {invalidPin || notFound ? (
            <div className="px-6 py-8 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-answer-red/10 text-answer-red">
                <AlertCircle className="h-6 w-6" />
              </span>
              <h1 className="mt-4 font-display text-2xl font-extrabold">PIN not found</h1>
              <p className="mt-2 text-sm text-muted">
                No live game uses that PIN. Check the host screen and try again.
              </p>
              <Button className="mt-5 w-full" onClick={() => navigate('/')}>
                Enter a different PIN
              </Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-3 px-6 py-8">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : isError ? (
            <div className="px-6 py-8 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-answer-red/10 text-answer-red">
                <AlertCircle className="h-6 w-6" />
              </span>
              <h1 className="mt-4 font-display text-2xl font-extrabold">Could not load the game</h1>
              <p className="mt-2 text-sm text-muted">{error?.message}</p>
              <div className="mt-5 flex flex-col gap-2">
                <Button onClick={refetch}>Try again</Button>
                <Button variant="secondary" onClick={() => navigate('/')}>
                  Back home
                </Button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-7">
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Gamepad2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h1 className="font-display text-2xl font-extrabold leading-tight">
                    {data.quizTitle}
                  </h1>
                  <p className="mt-1 text-sm text-muted">
                    Hosted by {data.hostName} · {data.playerCount} player
                    {data.playerCount === 1 ? '' : 's'} in the lobby
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                      <Users className="h-3 w-3" /> {data.totalQuestions} questions
                    </span>
                    {data.teamMode ? (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                        Team mode
                      </span>
                    ) : null}
                    {data.locked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-answer-red/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-answer-red">
                        <Lock className="h-3 w-3" /> Lobby locked
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {started ? (
                <div className="mt-6 rounded-xl border border-[#D89E00]/30 bg-[#FFF4CC]/50 p-4">
                  <p className="text-sm font-semibold text-[#6B4E00]">This game is already running.</p>
                  <p className="mt-1 text-xs text-[#6B4E00]/80">
                    {canRejoin
                      ? 'You have a session on this phone — rejoin with your score intact.'
                      : 'New players cannot join after the host starts.'}
                  </p>
                  {canRejoin ? (
                    <Button className="mt-3 w-full" onClick={rejoin}>
                      Rejoin as {lastSession.nickname}
                    </Button>
                  ) : null}
                </div>
              ) : data.locked && !canRejoin ? (
                <div className="mt-6 rounded-xl border border-answer-red/20 bg-answer-red/5 p-4 text-sm text-answer-red">
                  The host has locked this lobby. Ask them to unlock it.
                </div>
              ) : (
                <form onSubmit={handleJoin} className="mt-6 space-y-4" noValidate>
                  {serverError ? (
                    <div className="flex items-start gap-2 rounded-xl border border-answer-red/25 bg-answer-red/5 px-3 py-2 text-sm text-answer-red">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{serverError}</span>
                    </div>
                  ) : null}

                  {canRejoin ? (
                    <Button type="button" className="w-full" onClick={rejoin}>
                      Continue as {lastSession.nickname}
                    </Button>
                  ) : null}

                  <div>
                    <label htmlFor="nickname" className="label">
                      Nickname
                    </label>
                    <input
                      id="nickname"
                      value={nickname}
                      onChange={(event) => {
                        setNickname(event.target.value);
                        setFieldError('');
                      }}
                      maxLength={15}
                      autoComplete="nickname"
                      autoFocus
                      placeholder="Aditya"
                      className={`field ${fieldError ? 'border-answer-red' : ''}`}
                    />
                    {fieldError ? (
                      <p className="error-text">{fieldError}</p>
                    ) : (
                      <p className="hint">2–15 characters. It appears on the host screen.</p>
                    )}
                  </div>

                  {suggestions.length ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted">Try:</span>
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            setNickname(suggestion);
                            setSuggestions([]);
                            setServerError('');
                          }}
                          className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <Button type="submit" size="lg" className="w-full" loading={submitting}>
                    <Sparkles className="h-4 w-4" /> Join game
                  </Button>

                  <p className="text-center text-xs text-muted">
                    You're in! Your nickname will appear on the big screen.
                  </p>
                </form>
              )}
            </div>
          )}
        </Card>
      </main>

      <footer className="relative z-10 px-5 pb-6 text-center text-xs text-white/50">
        No account needed. Your score stays on this phone until the game ends.
      </footer>
    </div>
  );
}

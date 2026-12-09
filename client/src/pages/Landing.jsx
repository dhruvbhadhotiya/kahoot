import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Check,
  Radio,
  Sparkles,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext.jsx';
import Logo from '../components/ui/Logo.jsx';
import Button from '../components/ui/Button.jsx';
import { AnswerTile } from '../components/game/AnswerShape.jsx';

function ProjectorMock() {
  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/482913`
      : 'https://quizblitz.demo/join/482913';

  return (
    <div className="relative mx-auto w-full max-w-[520px] px-2 sm:px-0">
      <div className="relative rounded-[2rem] border border-brand/20 bg-brand p-3 shadow-lift sm:p-4">
        <div className="rounded-[1.5rem] bg-white p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand">
              Question 3 of 10
            </span>
            <div
              className="grid h-11 w-11 place-items-center rounded-full"
              style={{ background: 'conic-gradient(#46178F 252deg, #EFE8FB 0)' }}
              aria-hidden="true"
            >
              <div className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-extrabold text-ink">
                14
              </div>
            </div>
          </div>

          <p className="mt-4 font-display text-lg font-bold leading-snug text-ink sm:text-xl">
            Which planet has the most confirmed moons?
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <AnswerTile option="Venus" index={0} />
            <AnswerTile option="Mars" index={1} />
            <AnswerTile option="Jupiter" index={2} />
            <AnswerTile option="Saturn" index={3} />
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" aria-hidden="true" /> 37 of 42 answered
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-answer-green">
              <span className="h-1.5 w-1.5 rounded-full bg-answer-green" /> Live
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-brand-deeper/70 px-4 py-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">Game PIN</p>
            <p className="font-display text-xl font-extrabold tracking-[0.22em] text-white">482 913</p>
          </div>
          <div className="rounded-lg bg-white p-1.5">
            <QRCodeSVG value={joinUrl} size={40} bgColor="#ffffff" fgColor="#1F1235" level="M" />
          </div>
        </div>
      </div>

      <div className="absolute -left-4 top-24 hidden animate-float rounded-xl border border-line bg-white px-3 py-2 shadow-card sm:block">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Score</p>
        <p className="font-display text-base font-extrabold text-answer-green">+895</p>
      </div>
      <div className="absolute -right-3 bottom-28 hidden animate-float rounded-xl border border-line bg-white px-3 py-2 shadow-card [animation-delay:1.5s] sm:block">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Joined</p>
        <p className="font-display text-base font-extrabold text-brand">42 players</p>
      </div>
    </div>
  );
}

const steps = [
  {
    icon: Wand2,
    title: 'Build or generate',
    text: 'Write questions by hand, or turn a topic or PDF into a reviewed AI draft.',
  },
  {
    icon: Radio,
    title: 'Launch the room',
    text: 'Share a PIN and QR code. Players join from any phone — no account needed.',
  },
  {
    icon: Trophy,
    title: 'Crown the winner',
    text: 'Server-timed questions, speed scoring, streaks and a podium at the end.',
  },
];

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const handlePinChange = (event) => {
    setPin(event.target.value.replace(/\D/g, '').slice(0, 6));
    setPinError('');
  };

  const handleJoin = (event) => {
    event.preventDefault();
    if (pin.length !== 6) {
      setPinError('Enter the 6-digit game PIN shown on the host screen.');
      return;
    }
    navigate(`/join/${pin}`);
  };

  const primaryTarget = user ? homeFor(user) : '/register';

  return (
    <div className="min-h-screen bg-canvas">
      <header className="relative z-10 mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />
        <div className="flex items-center gap-1.5 sm:gap-3">
          <a
            href="#how"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:text-ink sm:inline-flex"
          >
            How it works
          </a>
          {user ? null : (
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-ink hover:bg-brand-soft"
            >
              Host login
            </Link>
          )}
          <Button onClick={() => navigate(user ? homeFor(user) : '/register')} size="sm">
            {user ? 'Dashboard' : 'Get started'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="surface-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-14 lg:px-8 lg:pb-24 lg:pt-16">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-white px-3 py-1.5 text-xs font-bold text-brand">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Live quizzes · no downloads
              </span>

              <h1 className="mt-5 font-display text-[2.65rem] font-extrabold leading-[1.03] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                Turn any quiz into a{' '}
                <span className="relative inline-block">
                  <span
                    className="absolute inset-x-0 bottom-1 h-3 -rotate-1 rounded-sm bg-[#FFD84D]/80"
                    aria-hidden="true"
                  />
                  <span className="relative text-brand">game show</span>
                </span>
                .
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
                Built for classrooms and events. Host a quiz on the big screen, let everyone play
                from their phone, and watch the leaderboard change question by question.
              </p>

              <form
                onSubmit={handleJoin}
                className="mt-8 max-w-md rounded-2xl border border-line bg-white p-2 shadow-lift sm:flex sm:items-center sm:gap-2"
              >
                <div className="min-w-0 flex-1 px-3 py-2 sm:py-1">
                  <label
                    htmlFor="game-pin"
                    className="block text-[11px] font-bold uppercase tracking-[0.14em] text-muted"
                  >
                    Game PIN
                  </label>
                  <input
                    id="game-pin"
                    value={pin}
                    onChange={handlePinChange}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="482 913"
                    maxLength={6}
                    aria-invalid={Boolean(pinError)}
                    className="w-full bg-transparent py-0.5 font-display text-2xl font-bold tracking-[0.24em] text-ink outline-none placeholder:text-muted/35"
                  />
                </div>
                <Button type="submit" size="lg" className="w-full sm:w-auto">
                  Join game
                </Button>
              </form>
              {pinError ? (
                <p className="error-text" role="alert">
                  {pinError}
                </p>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-answer-green" aria-hidden="true" /> Up to 300 players
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-answer-green" aria-hidden="true" /> Works on any phone
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-answer-green" aria-hidden="true" /> AI quiz drafts
                </span>
              </div>

              <p className="mt-7 text-sm text-muted">
                Hosting instead?{' '}
                <Link
                  to={user ? homeFor(user) : '/login'}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {user ? 'Open your dashboard' : 'Sign in to your host account'}
                </Link>
              </p>
            </div>

            <ProjectorMock />
          </div>
        </section>

        <section id="how" className="border-y border-line bg-white">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">How it works</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Three steps from idea to podium.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {steps.map((step, index) => (
                <div
                  key={step.title}
                  className="relative rounded-2xl border border-line bg-canvas/70 p-6"
                >
                  <span
                    className="absolute right-5 top-4 font-display text-4xl font-extrabold text-brand/10"
                    aria-hidden="true"
                  >
                    0{index + 1}
                  </span>
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand">
                    <step.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="relative overflow-hidden rounded-3xl bg-brand px-6 py-10 text-white sm:px-10 sm:py-12">
            <div
              className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[30px] border-white/10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rotate-12 rounded-3xl border-[22px] border-white/10"
              aria-hidden="true"
            />
            <div className="relative max-w-xl">
              <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Ready to run the room?
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                Create a host account, build your first quiz, and launch a live game in minutes.
                Everything is server-timed and scored fairly.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button variant="yellow" size="lg" onClick={() => navigate(primaryTarget)}>
                  {user ? 'Open dashboard' : 'Create a host account'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                {user ? null : (
                  <Button variant="outline-light" size="lg" onClick={() => navigate('/login')}>
                    Host login
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted sm:flex-row sm:px-6 lg:px-8">
          <Logo compact />
          <span>QuizBlitz · Live quiz arena · End-Term Full Stack Project</span>
        </div>
      </footer>
    </div>
  );
}

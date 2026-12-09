import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Gamepad2, TriangleAlert } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

export default function Join() {
  const { pin = '' } = useParams();
  const isValid = /^\d{6}$/.test(pin);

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

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 pb-16">
        <Card className="w-full max-w-md overflow-hidden p-0 text-ink">
          <div className="border-b border-line bg-canvas px-6 py-5 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Game PIN</p>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {(isValid ? pin : '------').split('').map((digit, index) => (
                <span
                  key={`${digit}-${index}`}
                  className="grid h-12 w-10 place-items-center rounded-lg border border-line bg-white font-display text-2xl font-extrabold text-ink"
                >
                  {digit}
                </span>
              ))}
            </div>
          </div>

          <div className="px-6 py-8 text-center">
            {isValid ? (
              <>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Gamepad2 className="h-6 w-6" aria-hidden="true" />
                </span>
                <h1 className="mt-4 font-display text-2xl font-extrabold">You're in the right place</h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Nickname entry and the player controller unlock with the live game build. The host
                  will share this PIN when the lobby opens.
                </p>
              </>
            ) : (
              <>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-answer-red/10 text-answer-red">
                  <TriangleAlert className="h-6 w-6" aria-hidden="true" />
                </span>
                <h1 className="mt-4 font-display text-2xl font-extrabold">That PIN looks wrong</h1>
                <p className="mt-2 text-sm text-muted">
                  A game PIN is exactly six digits. Check the host screen and try again.
                </p>
              </>
            )}

            <div className="mt-6 flex flex-col gap-2">
              <Button as={Link} to="/" className="w-full">
                Enter a different PIN
              </Button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}

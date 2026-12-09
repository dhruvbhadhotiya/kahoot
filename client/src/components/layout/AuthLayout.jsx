import Logo from '../ui/Logo.jsx';
import { AnswerShape } from '../game/AnswerShape.jsx';

const decor = [
  { shape: 'triangle', className: 'left-8 top-28 h-12 w-12 rotate-12' },
  { shape: 'diamond', className: 'right-10 top-20 h-10 w-10 -rotate-12' },
  { shape: 'circle', className: 'right-20 bottom-24 h-14 w-14' },
  { shape: 'square', className: 'left-16 bottom-16 h-10 w-10 rotate-6' },
];

export default function AuthLayout({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand px-10 py-10 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[36px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-3xl border-[28px] border-white/10" />

        {decor.map((item) => (
          <span
            key={item.shape}
            className={`pointer-events-none absolute grid place-items-center rounded-2xl bg-white/10 text-white/30 ${item.className}`}
          >
            <AnswerShape shape={item.shape} className="h-6 w-6" />
          </span>
        ))}

        <div className="relative">
          <Logo invert to="/" />
        </div>

        <div className="relative mt-auto max-w-md pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD84D]">{eyebrow}</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.08] tracking-tight">
            {title}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/75">{subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-2">
            {['Server-timed questions', 'Speed scoring', 'AI quiz drafts'].map((item) => (
              <span
                key={item}
                className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/85"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/55">QuizBlitz · End-Term Full Stack Project</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <Logo to="/" />
          </div>
          {children}
          {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}

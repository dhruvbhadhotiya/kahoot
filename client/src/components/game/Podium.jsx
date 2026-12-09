import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const PODIUM_STYLES = {
  1: { height: 'h-48 sm:h-56', color: 'bg-[#FFD84D] text-[#5C4300]', delay: 0.9 },
  2: { height: 'h-36 sm:h-44', color: 'bg-[#E7E4EC] text-[#4B4658]', delay: 0.5 },
  3: { height: 'h-28 sm:h-36', color: 'bg-[#F3C08A] text-[#6B3D13]', delay: 0.1 },
};

export default function Podium({ podium }) {
  useEffect(() => {
    if (!podium?.top3?.length) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const colors = ['#FFD84D', '#E21B3C', '#1368CE', '#26890C', '#FFFFFF'];
    confetti({ particleCount: 110, spread: 75, origin: { y: 0.65 }, colors });
    const timer = setTimeout(() => {
      confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors });
    }, 900);
    return () => clearTimeout(timer);
  }, [podium]);

  if (!podium?.top3?.length) {
    return <p className="text-center text-white/70">No players finished this game.</p>;
  }

  const byRank = new Map(podium.top3.map((player) => [player.rank, player]));
  const order = [2, 1, 3];

  return (
    <div className="w-full">
      <div className="mb-6 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#FFD84D]">Final results</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          Podium
        </h1>
      </div>

      <div className="mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4">
        {order.map((rank) => {
          const player = byRank.get(rank);
          const style = PODIUM_STYLES[rank];
          if (!player) return <div key={rank} />;

          return (
            <motion.div
              key={player.playerId}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: style.delay, type: 'spring', stiffness: 260, damping: 26 }}
              className="flex flex-col items-center"
            >
              {rank === 1 ? (
                <Crown className="mb-1 h-7 w-7 text-[#FFD84D]" aria-hidden="true" />
              ) : (
                <span className="mb-1 h-7" />
              )}
              <div
                className={cn(
                  'flex w-full flex-col items-center justify-center rounded-t-2xl px-2 py-3 text-center',
                  style.height,
                  style.color,
                )}
              >
                <span className="font-display text-2xl font-extrabold sm:text-3xl">{rank}</span>
                <p className="mt-1 line-clamp-2 text-xs font-bold sm:text-sm">{player.nickname}</p>
                <p className="mt-1 font-display text-lg font-extrabold sm:text-xl">
                  {player.score.toLocaleString()}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {podium.teams?.length ? (
        <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-white/15 bg-white/10 p-3">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.16em] text-white/60">
            Winning team
          </p>
          <div className="mt-1 flex items-center justify-center gap-2 text-white">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: podium.teams[0].color }}
              aria-hidden="true"
            />
            <span className="font-display text-xl font-extrabold">{podium.teams[0].name}</span>
            <span className="text-sm font-semibold text-white/70">
              {podium.teams[0].score.toLocaleString()} avg
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

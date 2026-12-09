import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Minus, Trophy } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const medal = ['bg-[#FFD84D] text-[#6B4E00]', 'bg-[#E7E4EC] text-[#4B4658]', 'bg-[#F3C08A] text-[#6B3D13]'];

export default function Leaderboard({ top = [], teams = [], total = 0, compact = false }) {
  return (
    <div className="w-full">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Leaderboard</p>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Top {Math.min(top.length, 5)} of {total}
          </h2>
        </div>
        <Trophy className="h-8 w-8 text-[#D89E00]" aria-hidden="true" />
      </div>

      {top.length === 0 ? (
        <p className="rounded-xl bg-canvas px-4 py-6 text-center text-sm text-muted">
          No scores yet.
        </p>
      ) : (
        <motion.ul layout className="space-y-2">
          {top.map((player) => (
            <motion.li
              layout
              key={player.playerId}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className={cn(
                'flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5',
                compact && 'px-2.5 py-2',
              )}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-lg font-display text-sm font-extrabold',
                  medal[player.rank - 1] || 'bg-brand-soft text-brand',
                )}
              >
                {player.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{player.nickname}</p>
                {player.delta !== 0 ? (
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 text-[11px] font-semibold',
                      player.delta > 0 ? 'text-answer-green' : 'text-answer-red',
                    )}
                  >
                    {player.delta > 0 ? (
                      <ArrowUp className="h-3 w-3" />
                    ) : (
                      <ArrowDown className="h-3 w-3" />
                    )}
                    {Math.abs(player.delta)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-muted">
                    <Minus className="h-3 w-3" /> no change
                  </span>
                )}
              </div>
              <span className="font-display text-lg font-extrabold text-brand">
                {player.score.toLocaleString()}
              </span>
            </motion.li>
          ))}
        </motion.ul>
      )}

      {teams?.length ? (
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted">
            Team average
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {teams.map((team) => (
              <div
                key={team.teamId}
                className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2"
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: team.color }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                  {team.name}
                </span>
                <span className="text-sm font-bold text-brand">{team.score.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Radio, Users } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { cn } from '../../lib/cn.js';

export default function HostOptionsModal({ open, quizTitle, loading, onClose, onHost }) {
  const [teamMode, setTeamMode] = useState(false);

  useEffect(() => {
    if (open) setTeamMode(false);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="Host live"
      description={quizTitle ? `Launch “${quizTitle}” and open the lobby.` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={() => onHost({ teamMode })} loading={loading}>
            <Radio className="h-4 w-4" /> Launch game
          </Button>
        </>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          {
            value: false,
            title: 'Solo',
            text: 'Every player competes for themselves.',
            icon: Radio,
          },
          {
            value: true,
            title: 'Team mode',
            text: 'Auto-balanced teams; score is the team average.',
            icon: Users,
          },
        ].map((option) => (
          <button
            key={option.title}
            type="button"
            onClick={() => setTeamMode(option.value)}
            className={cn(
              'rounded-2xl border-2 p-4 text-left transition',
              teamMode === option.value
                ? 'border-brand bg-brand-soft/60'
                : 'border-line bg-white hover:border-brand/30',
            )}
          >
            <option.icon
              className={cn(
                'h-5 w-5',
                teamMode === option.value ? 'text-brand' : 'text-muted',
              )}
            />
            <p className="mt-2 font-display text-base font-extrabold text-ink">{option.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{option.text}</p>
          </button>
        ))}
      </div>

      <p className="mt-4 rounded-xl bg-canvas px-3 py-2 text-[11px] leading-relaxed text-muted">
        Team mode assigns players round-robin to Red, Blue, Yellow and Green as they join. The team
        leaderboard uses the average of its members' individual scores.
      </p>
    </Modal>
  );
}

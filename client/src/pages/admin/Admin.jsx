import { Activity, ShieldCheck, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

const cards = [
  { label: 'Live games', value: '—', icon: Activity },
  { label: 'Players online', value: '—', icon: Users },
  { label: 'Moderation', value: '—', icon: ShieldCheck },
];

export default function Admin() {
  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Admin"
        description="Live games, online players, user accounts and public-quiz moderation."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label} className="flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand">
              <card.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted">{card.label}</p>
              <p className="font-display text-2xl font-extrabold text-ink">{card.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <EmptyState
          icon={ShieldCheck}
          title="The control room is being wired up"
          description="Metrics, user management and moderation tools arrive with the admin milestone. The route and role guard are already in place."
        />
      </Card>
    </>
  );
}

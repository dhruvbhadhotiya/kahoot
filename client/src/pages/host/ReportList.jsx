import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Search, Trophy } from 'lucide-react';
import { gamesApi } from '../../api/games.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import Button from '../../components/ui/Button.jsx';

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';

export default function ReportList() {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 350);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['report-games', debounced],
    queryFn: () => gamesApi.list({ status: 'ENDED', search: debounced, limit: 50 }),
  });

  const games = data?.items ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Host"
        title="Reports"
        description="Per-question accuracy, hardest questions, per-player results and CSV export for every finished game."
      />

      <div className="relative mb-5 w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="field pl-10"
          placeholder="Search finished games…"
          aria-label="Search finished games"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <ErrorState
            title="Could not load reports"
            message={error?.message}
            onRetry={refetch}
          />
        </Card>
      ) : games.length === 0 ? (
        <Card>
          <EmptyState
            icon={BarChart3}
            title={debounced ? 'No games match that search' : 'No finished games yet'}
            description={
              debounced
                ? 'Try a different quiz title.'
                : 'Host a game and reach the podium — its report will appear here.'
            }
            action={
              <Button as={Link} to="/host/quizzes">
                Go to my quizzes
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {games.map((game) => (
            <Card
              key={game.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                  <Trophy className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-extrabold text-ink">
                    {game.quizTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    PIN {game.pin} · {game.finalPlayerCount ?? 0} players · {formatDate(game.endedAt)}
                    {game.aborted ? ' · interrupted' : ''}
                    {game.teamMode ? ' · team mode' : ''}
                  </p>
                </div>
              </div>
              <Button as={Link} to={`/host/reports/${game.id}`} variant="secondary" size="sm">
                Open report <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

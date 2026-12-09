import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Ban,
  CheckCircle2,
  Globe2,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/admin.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { cn } from '../../lib/cn.js';

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : '—';

function MetricCard({ icon: Icon, label, value, accent }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid h-10 w-10 place-items-center rounded-xl',
            accent || 'bg-brand-soft text-brand',
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
          <p className="font-display text-2xl font-extrabold text-ink">{value ?? '—'}</p>
        </div>
      </div>
    </Card>
  );
}

export default function Admin() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [userSearch, setUserSearch] = useState('');
  const [quizSearch, setQuizSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const debouncedUsers = useDebouncedValue(userSearch, 350);
  const debouncedQuizzes = useDebouncedValue(quizSearch, 350);

  const metricsQuery = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: adminApi.metrics,
    refetchInterval: 10_000,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', debouncedUsers],
    queryFn: () => adminApi.users({ search: debouncedUsers, limit: 50 }),
  });

  const quizzesQuery = useQuery({
    queryKey: ['admin', 'quizzes', debouncedQuizzes],
    queryFn: () =>
      adminApi.quizzes({ search: debouncedQuizzes, visibility: 'PUBLIC', limit: 50 }),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, payload }) => adminApi.updateUser(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('User updated.');
    },
    onError: (error) => toast.error(error.message),
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, visibility }) => adminApi.moderateQuiz(id, visibility),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Quiz updated.');
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => adminApi.deleteQuiz(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Quiz deleted.');
      setDeleteTarget(null);
    },
    onError: (error) => toast.error(error.message),
  });

  const metrics = metricsQuery.data;
  const users = usersQuery.data?.items ?? [];
  const quizzes = quizzesQuery.data?.items ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Admin"
        description="Live games, online players, user accounts and public-quiz moderation. Metrics refresh every 10 seconds."
      />

      {metricsQuery.isError ? (
        <Card>
          <ErrorState
            title="Could not load platform metrics"
            message={metricsQuery.error?.message}
            onRetry={metricsQuery.refetch}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard icon={Activity} label="Live games" value={metrics?.liveGames} />
          <MetricCard
            icon={Wifi}
            label="Players online"
            value={metrics?.playersOnline}
            accent="bg-answer-green/10 text-answer-green"
          />
          <MetricCard icon={Users} label="Users" value={metrics?.totalUsers} />
          <MetricCard
            icon={Globe2}
            label="Public quizzes"
            value={metrics?.publicQuizzes}
          />
          <MetricCard
            icon={ShieldCheck}
            label="Games · 24h"
            value={metrics?.gamesLast24h}
          />
        </div>
      )}

      <Card className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Live games</h2>
          <span className="text-[11px] font-medium text-muted">
            {metrics?.liveGames ?? 0} running
          </span>
        </div>
        {metricsQuery.isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : metrics?.games?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-canvas/70 text-[10px] font-bold uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">PIN</th>
                  <th className="px-3 py-2.5">Quiz</th>
                  <th className="px-3 py-2.5">Host</th>
                  <th className="px-3 py-2.5">Phase</th>
                  <th className="px-3 py-2.5 text-right">Players</th>
                  <th className="px-4 py-2.5 text-right">Connected</th>
                </tr>
              </thead>
              <tbody>
                {metrics.games.map((game) => (
                  <tr key={game.gameId} className="border-t border-line/70">
                    <td className="px-4 py-2.5 font-mono text-xs font-bold text-brand">
                      {game.pin}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-ink">{game.quizTitle}</td>
                    <td className="px-3 py-2.5 text-muted">{game.hostName}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                        {game.phase}
                      </span>
                      {game.paused ? (
                        <span className="ml-1 rounded-full bg-[#FFF4CC] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#7A5A00]">
                          paused
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted">{game.playerCount}</td>
                    <td className="px-4 py-2.5 text-right text-muted">{game.connected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Activity}
            title="No live games"
            description="Launch a game from a host account and it will show up here."
            className="py-10"
          />
        )}
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-ink">Users</h2>
              <span className="text-[11px] font-medium text-muted">
                {usersQuery.data?.total ?? 0} total
              </span>
            </div>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                className="field py-2 pl-9 text-sm"
                placeholder="Search name or email…"
              />
            </div>
          </div>

          {usersQuery.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : usersQuery.isError ? (
            <ErrorState
              title="Could not load users"
              message={usersQuery.error?.message}
              onRetry={usersQuery.refetch}
            />
          ) : users.length === 0 ? (
            <EmptyState icon={Users} title="No users match" />
          ) : (
            <div className="divide-y divide-line/70">
              {users.map((user) => {
                const isSelf = user.id === currentUser?.id;
                return (
                  <div
                    key={user.id}
                    className="flex flex-wrap items-center gap-2 px-4 py-2.5 sm:px-5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                      {user.name
                        .split(' ')
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase())
                        .join('')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {user.name}
                        {isSelf ? (
                          <span className="ml-1 text-[10px] font-bold uppercase text-brand">
                            you
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-[11px] text-muted">{user.email}</p>
                    </div>

                    <select
                      value={user.role}
                      onChange={(event) =>
                        updateUserMutation.mutate({
                          id: user.id,
                          payload: { role: event.target.value },
                        })
                      }
                      disabled={updateUserMutation.isPending}
                      className="rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-ink"
                      aria-label={`Role for ${user.name}`}
                    >
                      <option value="HOST">HOST</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>

                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                        user.isActive
                          ? 'bg-answer-green/10 text-answer-green'
                          : 'bg-answer-red/10 text-answer-red',
                      )}
                    >
                      {user.isActive ? 'active' : 'disabled'}
                    </span>

                    <Button
                      size="sm"
                      variant={user.isActive ? 'ghost' : 'secondary'}
                      className={user.isActive ? 'text-answer-red hover:bg-answer-red/10' : ''}
                      disabled={isSelf || updateUserMutation.isPending}
                      onClick={() =>
                        updateUserMutation.mutate({
                          id: user.id,
                          payload: { isActive: !user.isActive },
                        })
                      }
                    >
                      {user.isActive ? (
                        <>
                          <Ban className="h-3.5 w-3.5" /> Disable
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Enable
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-line px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-ink">Public moderation</h2>
              <span className="text-[11px] font-medium text-muted">
                {quizzesQuery.data?.total ?? 0} public
              </span>
            </div>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={quizSearch}
                onChange={(event) => setQuizSearch(event.target.value)}
                className="field py-2 pl-9 text-sm"
                placeholder="Search public quizzes…"
              />
            </div>
          </div>

          {quizzesQuery.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : quizzesQuery.isError ? (
            <ErrorState
              title="Could not load quizzes"
              message={quizzesQuery.error?.message}
              onRetry={quizzesQuery.refetch}
            />
          ) : quizzes.length === 0 ? (
            <EmptyState icon={Globe2} title="No public quizzes" />
          ) : (
            <div className="divide-y divide-line/70">
              {quizzes.map((quiz) => (
                <div key={quiz.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{quiz.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {quiz.ownerId?.name || 'Host'} · {quiz.questions?.length ?? 0} questions ·{' '}
                        {formatDate(quiz.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="px-2 text-[11px]"
                        onClick={() =>
                          moderateMutation.mutate({ id: quiz.id, visibility: 'PRIVATE' })
                        }
                        disabled={moderateMutation.isPending}
                      >
                        Unpublish
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="px-2 text-answer-red hover:bg-answer-red/10"
                        onClick={() => setDeleteTarget(quiz)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete “${deleteTarget?.title ?? ''}”?`}
        confirmLabel="Delete quiz"
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
      />
    </>
  );
}

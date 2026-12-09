import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BarChart3,
  Clock3,
  Download,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { reportsApi } from '../../api/reports.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import { cn } from '../../lib/cn.js';

const percent = (value) => (value === null || value === undefined ? '—' : `${Math.round(value * 100)}%`);
const dateTime = (value) => (value ? new Date(value).toLocaleString() : '—');

function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  return `${Math.floor(safe / 60)}m ${String(safe % 60).padStart(2, '0')}s`;
}

function AccuracyChart({ questions }) {
  const data = questions.map((question, index) => ({
    name: `Q${index + 1}`,
    accuracy: question.accuracy === null ? 0 : Math.round(question.accuracy * 100),
    poll: question.accuracy === null,
    text: question.text,
    type: question.type,
  }));

  return (
    <div className="h-64 w-full sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 24, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4DDF2" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B6480' }} tickLine={false} />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: '#6B6480' }}
            tickFormatter={(value) => `${value}%`}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value, _name, item) => [
              item?.payload?.poll ? 'Poll (no score)' : `${value}%`,
              'Correct',
            ]}
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.text || _label}
            contentStyle={{ borderRadius: 12, borderColor: '#E4DDF2', fontSize: 12 }}
          />
          <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
            <LabelList dataKey="accuracy" position="top" fontSize={11} fill="#1F1235" />
            {data.map((entry, index) => (
              <Cell key={index} fill={entry.poll ? '#CFC6E3' : '#46178F'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Report() {
  const { gameId } = useParams();
  const [downloading, setDownloading] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['report', gameId],
    queryFn: () => reportsApi.get(gameId),
  });

  const download = async () => {
    if (!data) return;
    setDownloading(true);
    try {
      await reportsApi.downloadCsv(gameId, data.game.pin);
      toast.success('CSV downloaded.');
    } catch (downloadError) {
      toast.error(downloadError.message);
    } finally {
      setDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <div className="grid gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <>
        <Link
          to="/host/reports"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> All reports
        </Link>
        <Card>
          <ErrorState
            title="Could not load this report"
            message={error?.message}
            onRetry={refetch}
          />
        </Card>
      </>
    );
  }

  const { game, summary, questions, hardest, players, teams } = data;
  const hardestByIndex = new Set(hardest.map((entry) => entry.index));

  return (
    <>
      <Link
        to="/host/reports"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> All reports
      </Link>

      <PageHeader
        eyebrow={`Game PIN ${game.pin} · ${dateTime(game.endedAt)}`}
        title={game.quizTitle}
        description={`Hosted by ${game.hostName} · ${formatDuration(game.durationSec)}${
          game.aborted ? ' · interrupted by a server restart' : ''
        }`}
        action={
          <Button onClick={download} loading={downloading}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Players', value: summary.players, icon: Users },
          { label: 'Questions', value: summary.questions, icon: BarChart3 },
          { label: 'Average score', value: summary.avgScore.toLocaleString(), icon: Trophy },
          { label: 'Average accuracy', value: percent(summary.avgAccuracy), icon: Target },
        ].map((card) => (
          <Card key={card.label} className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
                <card.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {card.label}
                </p>
                <p className="font-display text-2xl font-extrabold text-ink">{card.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs text-muted">
        <Clock3 className="h-4 w-4" />
        Completion {percent(summary.completionRate)} · {formatDuration(game.durationSec)} played
        {game.teamMode ? ' · team mode' : ''}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-ink">Accuracy per question</h2>
            <span className="text-[11px] font-medium text-muted">
              {questions.filter((question) => question.accuracy !== null).length} scored
            </span>
          </div>
          <AccuracyChart questions={questions} />
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Hardest questions</h2>
          {hardest.length === 0 ? (
            <p className="mt-3 rounded-xl bg-canvas px-3 py-4 text-sm text-muted">
              No scored answers were submitted.
            </p>
          ) : (
            <ol className="mt-3 space-y-2">
              {hardest.map((question, index) => (
                <li
                  key={question.index}
                  className="rounded-xl border border-line bg-canvas/60 p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-md bg-answer-red/10 text-[11px] font-bold text-answer-red">
                      {index + 1}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-muted">
                      Q{question.index + 1} · {percent(question.accuracy)} correct
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-ink">
                    {question.text}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {question.answeredCount} answer{question.answeredCount === 1 ? '' : 's'}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {teams.length ? (
        <Card className="mt-5 p-4 sm:p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Team averages</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {teams.map((team) => (
              <div
                key={team.teamId}
                className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2"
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
        </Card>
      ) : null}

      <Card className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Player results</h2>
          <span className="text-[11px] font-medium text-muted">{players.length} players</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-canvas/70 text-[10px] font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5">Rank</th>
                <th className="px-3 py-2.5">Player</th>
                <th className="px-3 py-2.5">Team</th>
                <th className="px-3 py-2.5 text-right">Score</th>
                <th className="px-3 py-2.5 text-right">Correct</th>
                <th className="px-3 py-2.5 text-right">Accuracy</th>
                <th className="px-3 py-2.5 text-right">Avg response</th>
                <th className="px-4 py-2.5 text-right">Best streak</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr
                  key={player.playerId}
                  className={cn(
                    'border-t border-line/70',
                    player.kicked && 'text-muted line-through',
                  )}
                >
                  <td className="px-4 py-2.5 font-display font-extrabold text-brand">
                    {player.rank}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-ink">{player.nickname}</td>
                  <td className="px-3 py-2.5 text-xs text-muted">{player.team || '—'}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-ink">
                    {player.score.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right text-muted">
                    {player.correctCount}/{player.answeredCount}
                  </td>
                  <td className="px-3 py-2.5 text-right text-muted">
                    {Math.round(player.accuracy * 100)}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-muted">
                    {player.avgResponseMs} ms
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted">{player.bestStreak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="mt-4 text-[11px] text-muted">
        Questions flagged in “Hardest questions”: {hardestByIndex.size || 0}. Reports always read
        the quiz snapshot that was actually played.
      </p>
    </>
  );
}

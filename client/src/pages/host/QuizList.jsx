import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  Copy,
  Globe2,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  Radio,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { gamesApi } from '../../api/games.js';
import { quizzesApi } from '../../api/quizzes.js';
import { defaultQuestion, toQuizPayload } from '../../lib/quizDraft.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Modal from '../../components/ui/Modal.jsx';
import HostOptionsModal from '../../components/game/HostOptionsModal.jsx';
import Input from '../../components/ui/Input.jsx';

const PAGE_SIZE = 12;

const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

function QuizSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="space-y-2 p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}

function NewQuizModal({ open, onClose }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [visibility, setVisibility] = useState('PRIVATE');
  const [titleError, setTitleError] = useState('');
  const [serverError, setServerError] = useState('');

  const createMutation = useMutation({
    mutationFn: (payload) => quizzesApi.create(payload),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Quiz created — start editing.');
      onClose();
      navigate(`/host/quizzes/${response.quiz.id}/edit`);
    },
    onError: (error) => setServerError(error.message),
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    setServerError('');
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setTitleError('Give your quiz a title of at least 3 characters.');
      return;
    }
    setTitleError('');
    createMutation.mutate(
      toQuizPayload({
        title: cleanTitle,
        description: '',
        subject,
        visibility,
        coverUrl: '',
        questions: [defaultQuestion('MCQ')],
      }),
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New quiz"
      description="We'll start you with one editable question."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={createMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-quiz-form"
            loading={createMutation.isPending}
          >
            Create quiz
          </Button>
        </>
      }
    >
      <form id="new-quiz-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError ? (
          <p className="rounded-xl border border-answer-red/25 bg-answer-red/5 px-3 py-2 text-sm text-answer-red">
            {serverError}
          </p>
        ) : null}
        <Input
          name="title"
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Operating Systems — Deadlocks"
          maxLength={120}
          required
          error={titleError}
          autoFocus
        />
        <Input
          name="subject"
          label="Subject (optional)"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="Computer Science"
          maxLength={50}
        />
        <div>
          <span className="label">Visibility</span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'PRIVATE', label: 'Private', icon: Lock },
              { value: 'PUBLIC', label: 'Public', icon: Globe2 },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setVisibility(option.value)}
                className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${
                  visibility === option.value
                    ? 'border-brand bg-brand-soft/60'
                    : 'border-line bg-white hover:border-brand/30'
                }`}
              >
                <option.icon className="h-4 w-4 text-brand" />
                <p className="mt-1 text-sm font-bold text-ink">{option.label}</p>
                <p className="text-[11px] text-muted">
                  {option.value === 'PUBLIC' ? 'Appears in the library' : 'Only you can see it'}
                </p>
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function QuizList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [hostTarget, setHostTarget] = useState(null);
  const debouncedSearch = useDebouncedValue(search, 350);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['quizzes', { page, search: debouncedSearch }],
    queryFn: () =>
      quizzesApi.list({ page, limit: PAGE_SIZE, search: debouncedSearch }),
    placeholderData: keepPreviousData,
  });

  const duplicateMutation = useMutation({
    mutationFn: (id) => quizzesApi.duplicate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Quiz duplicated.');
    },
    onError: (mutationError) => toast.error(mutationError.message),
  });

  const hostMutation = useMutation({
    mutationFn: ({ quizId, teamMode }) => gamesApi.create({ quizId, teamMode }),
    onSuccess: (game) => {
      toast.success(`Game ${game.pin} is live.`);
      setHostTarget(null);
      queryClient.invalidateQueries({ queryKey: ['games'] });
      navigate(`/host/game/${game.pin}`);
    },
    onError: (mutationError) => toast.error(mutationError.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => quizzesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Quiz deleted.');
      setDeleteTarget(null);
    },
    onError: (mutationError) => toast.error(mutationError.message),
  });

  const quizzes = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const handleSearch = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Host"
        title="My quizzes"
        description="Build once and host as often as you like. Every game keeps its own snapshot, so edits never rewrite history."
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New quiz
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={handleSearch}
            className="field pl-10"
            placeholder="Search your quizzes…"
            aria-label="Search your quizzes"
          />
        </div>
        <p className="text-xs font-medium text-muted">
          {isFetching && !isLoading ? 'Refreshing…' : `${total} quiz${total === 1 ? '' : 'zes'}`}
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <QuizSkeleton key={index} />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <ErrorState
            title="Could not load your quizzes"
            message={error?.message}
            onRetry={refetch}
          />
        </Card>
      ) : quizzes.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListChecks}
            title={debouncedSearch ? 'No quizzes match that search' : 'No quizzes yet'}
            description={
              debouncedSearch
                ? 'Try a different title or subject, or clear the search.'
                : 'Create your first quiz, add questions manually, and host it live.'
            }
            action={
              debouncedSearch ? (
                <Button variant="secondary" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" /> Create a quiz
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quizzes.map((quiz) => {
            const duplicatePending =
              duplicateMutation.isPending && duplicateMutation.variables === quiz.id;
            const hosting =
              hostMutation.isPending && hostMutation.variables?.quizId === quiz.id;
            const isPublic = quiz.visibility === 'PUBLIC';
            return (
              <article key={quiz.id} className="card group overflow-hidden">
                <Link to={`/host/quizzes/${quiz.id}/edit`} className="block">
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-brand">
                    {quiz.coverUrl ? (
                      <img
                        src={quiz.coverUrl}
                        alt=""
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="relative flex h-full items-center justify-center">
                        <span className="absolute -left-6 -top-8 h-24 w-24 rounded-full border-[16px] border-white/10" />
                        <span className="absolute -bottom-8 -right-6 h-24 w-24 rotate-12 rounded-3xl border-[16px] border-white/10" />
                        <span className="font-display text-4xl font-extrabold text-white/90">
                          {String(quiz.title || 'Q').slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <span
                      className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        isPublic ? 'bg-white text-answer-green' : 'bg-white/90 text-ink'
                      }`}
                    >
                      {isPublic ? <Globe2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {isPublic ? 'Public' : 'Private'}
                    </span>
                  </div>

                  <div className="p-4 pb-3">
                    <h3 className="line-clamp-2 font-display text-base font-extrabold leading-snug text-ink">
                      {quiz.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-muted">
                      {quiz.subject || 'No subject'} · {quiz.questions?.length ?? 0} questions
                    </p>
                    <p className="mt-2.5 text-[11px] text-muted">
                      Played {quiz.timesPlayed || 0} times · Updated {formatDate(quiz.updatedAt)}
                    </p>
                  </div>
                </Link>

                <div className="flex items-center gap-1 border-t border-line px-3 py-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2.5"
                    onClick={() => navigate(`/host/quizzes/${quiz.id}/edit`)}
                  >
                    Edit
                  </Button>
                  <div className="ml-auto flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setHostTarget(quiz)}
                      disabled={hosting}
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-brand-soft hover:text-brand disabled:opacity-50"
                      title="Host live"
                      aria-label={`Host ${quiz.title} live`}
                    >
                      {hosting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Radio className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateMutation.mutate(quiz.id)}
                      disabled={duplicatePending}
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-brand-soft hover:text-brand disabled:opacity-50"
                      title="Duplicate"
                      aria-label={`Duplicate ${quiz.title}`}
                    >
                      {duplicatePending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(quiz)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-answer-red/10 hover:text-answer-red"
                      title="Delete"
                      aria-label={`Delete ${quiz.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-xs text-muted">
            Page {data.page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <NewQuizModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <HostOptionsModal
        open={Boolean(hostTarget)}
        quizTitle={hostTarget?.title}
        loading={hostMutation.isPending}
        onClose={() => setHostTarget(null)}
        onHost={({ teamMode }) =>
          hostMutation.mutate({ quizId: hostTarget.id, teamMode })
        }
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete “${deleteTarget?.title ?? ''}”?`}
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
      />
    </>
  );
}

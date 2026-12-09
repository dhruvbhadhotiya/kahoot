import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  Check,
  Copy,
  Eye,
  Globe2,
  Library as LibraryIcon,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { libraryApi, quizzesApi } from '../../api/quizzes.js';
import { useLibrarySubjects } from '../../hooks/useLibrarySubjects.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { QUESTION_TYPE_MAP } from '../../components/quiz/questionMeta.jsx';
import { cn } from '../../lib/cn.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';
import Modal from '../../components/ui/Modal.jsx';

const PAGE_SIZE = 12;

function LibraryCard({ quiz, onPreview, onCopy, copying }) {
  return (
    <article className="card group overflow-hidden">
      <button type="button" onClick={onPreview} className="block w-full text-left">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-brand-dark">
          {quiz.coverUrl ? (
            <img
              src={quiz.coverUrl}
              alt=""
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="relative flex h-full items-center justify-center">
              <span className="absolute -left-6 -top-8 h-24 w-24 rounded-full border-[16px] border-white/10" />
              <span className="absolute -bottom-8 -right-6 h-24 w-24 rotate-12 rounded-3xl border-[14px] border-white/10" />
              <span className="font-display text-4xl font-extrabold text-white/90">
                {String(quiz.title || 'Q').slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-answer-green">
            <Globe2 className="h-3 w-3" /> Public
          </span>
        </div>
        <div className="p-4 pb-3">
          <h3 className="line-clamp-2 font-display text-base font-extrabold leading-snug text-ink">
            {quiz.title}
          </h3>
          <p className="mt-1 text-xs font-medium text-muted">
            {quiz.subject || 'No subject'} · {quiz.questions?.length ?? 0} questions
          </p>
          <p className="mt-2 text-[11px] text-muted">By {quiz.ownerId?.name || 'Another host'}</p>
        </div>
      </button>

      <div className="flex items-center gap-2 border-t border-line px-3 py-2">
        <Button size="sm" variant="ghost" onClick={onPreview} className="px-2.5">
          <Eye className="h-4 w-4" /> Preview
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="ml-auto"
          onClick={onCopy}
          loading={copying}
        >
          <Copy className="h-3.5 w-3.5" /> Copy
        </Button>
      </div>
    </article>
  );
}

function PreviewBody({ quiz }) {
  if (!quiz) return null;

  return (
    <div className="space-y-3">
      {quiz.description ? (
        <p className="rounded-xl bg-canvas px-3 py-2 text-sm leading-relaxed text-muted">
          {quiz.description}
        </p>
      ) : null}

      {quiz.questions?.map((question, index) => {
        const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
        const isOptionType = ['MCQ', 'MULTI', 'TRUE_FALSE', 'POLL'].includes(question.type);
        return (
          <div key={question.id || index} className="rounded-xl border border-line p-3">
            <div className="flex items-center gap-1.5">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-soft text-[11px] font-bold text-brand">
                {index + 1}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                <meta.icon className="h-3 w-3" /> {meta.short}
              </span>
              <span className="ml-auto text-[10px] font-semibold text-muted">
                {question.timeLimitSec}s · {question.pointsMultiplier === 0 ? 'No points' : `${question.pointsMultiplier}×`}
              </span>
            </div>

            <p className="mt-2 text-sm font-semibold leading-snug text-ink">{question.text}</p>

            {question.imageUrl ? (
              <img
                src={question.imageUrl}
                alt=""
                className="mt-2 h-28 w-full rounded-lg object-cover"
              />
            ) : null}

            {isOptionType ? (
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {question.options.map((option) => (
                  <li
                    key={option.id}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs',
                      option.isCorrect
                        ? 'bg-answer-green/10 font-semibold text-answer-green'
                        : 'bg-canvas text-muted',
                    )}
                  >
                    {option.isCorrect ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{option.text}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {question.type === 'TYPE_ANSWER' ? (
              <p className="mt-2 text-xs text-muted">
                Accepted: {question.acceptedAnswers.join(' · ')}
              </p>
            ) : null}

            {question.type === 'SLIDER' && question.slider ? (
              <p className="mt-2 text-xs text-muted">
                Range {question.slider.min}–{question.slider.max}
                {question.slider.unit ? ` ${question.slider.unit}` : ''} · target{' '}
                {question.slider.correctValue} (±{question.slider.tolerance})
              </p>
            ) : null}

            {question.explanation ? (
              <p className="mt-2 border-t border-line pt-2 text-[11px] italic text-muted">
                {question.explanation}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default function Library() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState(null);
  const debouncedSearch = useDebouncedValue(search, 350);

  const { data: subjects } = useLibrarySubjects();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['library', { page, search: debouncedSearch, subject }],
    queryFn: () =>
      libraryApi.list({ page, limit: PAGE_SIZE, search: debouncedSearch, subject }),
    placeholderData: keepPreviousData,
  });

  const copyMutation = useMutation({
    mutationFn: (id) => quizzesApi.duplicate(id),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast.success('Copied to your library.');
      setPreview(null);
      navigate(`/host/quizzes/${response.quiz.id}/edit`);
    },
    onError: (copyError) => toast.error(copyError.message),
  });

  const quizzes = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  const handleSearch = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleCopy = (quiz) => {
    copyMutation.mutate(quiz.id);
  };

  return (
    <>
      <PageHeader
        eyebrow="Discover"
        title="Public library"
        description="Search quizzes shared by other hosts, preview the questions and copy one into your own library."
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={handleSearch}
            className="field pl-10"
            placeholder="Search public quizzes…"
            aria-label="Search public quizzes"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSubject('');
              setPage(1);
            }}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
              subject === ''
                ? 'border-brand bg-brand text-white'
                : 'border-line bg-white text-muted hover:border-brand/40 hover:text-ink',
            )}
          >
            All subjects
          </button>
          {(subjects || []).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setSubject(item);
                setPage(1);
              }}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                subject === item
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-white text-muted hover:border-brand/40 hover:text-ink',
              )}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card overflow-hidden">
              <Skeleton className="aspect-[16/9] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <Card>
          <ErrorState
            title="Could not load the library"
            message={error?.message}
            onRetry={refetch}
          />
        </Card>
      ) : quizzes.length === 0 ? (
        <Card>
          <EmptyState
            icon={LibraryIcon}
            title="Nothing on the shelves yet"
            description={
              debouncedSearch || subject
                ? 'Try a different search or subject.'
                : 'Public quizzes from other hosts will appear here.'
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quizzes.map((quiz) => (
            <LibraryCard
              key={quiz.id}
              quiz={quiz}
              onPreview={() => setPreview(quiz)}
              onCopy={() => handleCopy(quiz)}
              copying={copyMutation.isPending && copyMutation.variables === quiz.id}
            />
          ))}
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

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title || 'Quiz preview'}
        description={
          preview
            ? `${preview.subject || 'No subject'} · by ${preview.ownerId?.name || 'a host'} · ${preview.questions?.length ?? 0} questions`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Close
            </Button>
            <Button
              onClick={() => preview && handleCopy(preview)}
              loading={copyMutation.isPending}
            >
              <Copy className="h-4 w-4" /> Copy to my library
            </Button>
          </>
        }
      >
        <PreviewBody quiz={preview} />
      </Modal>
    </>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ListChecks, Loader2, Radio, Save, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { gamesApi } from '../../api/games.js';
import { quizzesApi } from '../../api/quizzes.js';
import {
  changeQuestionType,
  defaultQuestion,
  duplicateQuestion,
  ensureQuestionShape,
  toQuizPayload,
  withDraftKeys,
} from '../../lib/quizDraft.js';
import { validateQuizDraft } from '../../lib/quizValidation.js';
import { cn } from '../../lib/cn.js';
import QuestionList from '../../components/quiz/QuestionList.jsx';
import QuestionEditor from '../../components/quiz/QuestionEditor.jsx';
import QuizSettingsPanel from '../../components/quiz/QuizSettingsPanel.jsx';
import AiGenerateModal from '../../components/ai/AiGenerateModal.jsx';
import AiReviewModal from '../../components/ai/AiReviewModal.jsx';
import HostOptionsModal from '../../components/game/HostOptionsModal.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import Skeleton from '../../components/ui/Skeleton.jsx';

const STATUS_STYLES = {
  idle: 'bg-brand-soft text-brand',
  editing: 'bg-[#FFF4CC] text-[#7A5A00]',
  saving: 'bg-brand-soft text-brand',
  saved: 'bg-answer-green/10 text-answer-green',
  invalid: 'bg-answer-red/10 text-answer-red',
  error: 'bg-answer-red/10 text-answer-red',
};

function BuilderSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-10 w-2/3 max-w-md" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <Skeleton className="h-80" />
        <Skeleton className="h-[520px]" />
        <Skeleton className="h-96 lg:col-span-2 xl:col-span-1" />
      </div>
    </div>
  );
}

export default function QuizBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['quiz', id],
    queryFn: () => quizzesApi.get(id).then((response) => response.quiz),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState({ state: 'idle', message: 'Up to date' });
  const [activeKey, setActiveKey] = useState(null);
  const [hosting, setHosting] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiReview, setAiReview] = useState(null);
  const [hostOpen, setHostOpen] = useState(false);

  const initialized = useRef(false);
  const editVersion = useRef(0);
  const latestDraft = useRef({ draft: null, dirty: false });

  useEffect(() => {
    latestDraft.current = { draft, dirty };
  }, [draft, dirty]);

  // Best-effort save when leaving through a client-side route change. The
  // beforeunload handler covers full page reloads; this covers React Router.
  useEffect(
    () => () => {
      const { draft: latest, dirty: latestDirty } = latestDraft.current;
      if (!latest || !latestDirty) return;
      if (!validateQuizDraft(latest).valid) return;
      quizzesApi.update(latest.id, toQuizPayload(latest)).catch(() => {});
    },
    [],
  );

  // Reset when navigating between quizzes.
  useEffect(() => {
    initialized.current = false;
    setDraft(null);
    setActiveKey(null);
    setDirty(false);
    setStatus({ state: 'idle', message: 'Up to date' });
  }, [id]);

  useEffect(() => {
    if (!data || initialized.current) return;
    const next = withDraftKeys(data);
    setDraft(next);
    setActiveKey(next.questions[0]?._key ?? null);
    initialized.current = true;
  }, [data]);

  const validation = useMemo(() => validateQuizDraft(draft), [draft]);
  const errors = validation.errors;

  const mutate = useCallback((updater) => {
    editVersion.current += 1;
    setDraft((previous) =>
      typeof updater === 'function' ? updater(previous) : updater,
    );
    setDirty(true);
    setStatus({ state: 'editing', message: 'Unsaved changes' });
  }, []);

  const persist = useCallback(
    async ({ silent = false } = {}) => {
      if (!draft) return false;

      const check = validateQuizDraft(draft);
      if (!check.valid) {
        setStatus({ state: 'invalid', message: 'Fix highlighted fields' });
        if (!silent) toast.error('Fix the highlighted fields before saving.');
        return false;
      }

      const snapshotVersion = editVersion.current;
      setStatus({ state: 'saving', message: 'Saving…' });

      try {
        const response = await quizzesApi.update(draft.id, toQuizPayload(draft));
        queryClient.setQueryData(['quiz', draft.id], response.quiz);
        queryClient.invalidateQueries({ queryKey: ['quizzes'] });

        if (editVersion.current === snapshotVersion) {
          setDirty(false);
          setStatus({ state: 'saved', message: 'Saved' });
        } else {
          setStatus({ state: 'editing', message: 'Unsaved changes' });
        }

        if (!silent) toast.success('Quiz saved.');
        return true;
      } catch (saveError) {
        setStatus({ state: 'error', message: saveError.message });
        if (!silent) toast.error(saveError.message);
        return false;
      }
    },
    [draft, queryClient],
  );

  // Debounced autosave, only once the draft is valid.
  useEffect(() => {
    if (!draft || !dirty) return undefined;

    if (!validation.valid) {
      setStatus({ state: 'invalid', message: 'Fix highlighted fields' });
      return undefined;
    }

    const timer = setTimeout(() => persist({ silent: true }), 1200);
    return () => clearTimeout(timer);
  }, [draft, dirty, validation.valid, persist]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const handler = (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleAdd = () => {
    const question = defaultQuestion('MCQ');
    mutate((previous) => ({ ...previous, questions: [...previous.questions, question] }));
    setActiveKey(question._key);
  };

  const handleDuplicate = (key) => {
    if (!draft) return;
    const index = draft.questions.findIndex((question) => question._key === key);
    if (index < 0) return;
    const copy = duplicateQuestion(draft.questions[index]);
    mutate((previous) => {
      const questions = [...previous.questions];
      questions.splice(index + 1, 0, copy);
      return { ...previous, questions };
    });
    setActiveKey(copy._key);
  };

  const handleDelete = (key) => {
    if (!draft) return;
    if (draft.questions.length <= 1) {
      toast.error('A quiz needs at least one question.');
      return;
    }
    const index = draft.questions.findIndex((question) => question._key === key);
    const fallback = draft.questions[index - 1] || draft.questions[index + 1];
    mutate((previous) => ({
      ...previous,
      questions: previous.questions.filter((question) => question._key !== key),
    }));
    if (activeKey === key) setActiveKey(fallback?._key ?? null);
  };

  const updateQuestion = (patch) => {
    mutate((previous) => ({
      ...previous,
      questions: previous.questions.map((question) =>
        question._key === activeKey ? { ...question, ...patch } : question,
      ),
    }));
  };

  const replaceQuestion = (type) => {
    mutate((previous) => ({
      ...previous,
      questions: previous.questions.map((question) =>
        question._key === activeKey ? changeQuestionType(question, type) : question,
      ),
    }));
  };

  const updateSettings = (patch) => {
    mutate((previous) => ({ ...previous, ...patch }));
  };

  const handleAiGenerated = (data) => {
    setAiOpen(false);
    setAiReview(data);
  };

  const acceptAiDrafts = (drafts) => {
    const questions = drafts.map((draft) => ensureQuestionShape(draft));
    mutate((previous) => ({
      ...previous,
      questions: [...previous.questions, ...questions],
    }));
    setActiveKey(questions[0]?._key ?? activeKey);
    setAiReview(null);
    toast.success(
      `${questions.length} AI question${questions.length === 1 ? '' : 's'} added — review and edit them.`,
    );
  };

  const launchGame = async ({ teamMode }) => {
    if (!draft || hosting) return;
    if (!validation.valid) {
      toast.error('Fix the highlighted fields before hosting.');
      return;
    }
    if (dirty) {
      const saved = await persist();
      if (!saved) return;
    }
    setHosting(true);
    try {
      const game = await gamesApi.create({ quizId: draft.id, teamMode });
      setHostOpen(false);
      toast.success(`Game ${game.pin} is live.`);
      navigate(`/host/game/${game.pin}`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setHosting(false);
    }
  };

  if (isLoading || (!draft && !isError)) return <BuilderSkeleton />;

  if (isError || !draft) {
    return (
      <div>
        <Link
          to="/host/quizzes"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> All quizzes
        </Link>
        <Card>
          <ErrorState
            title="Could not load this quiz"
            message={error?.message || 'The quiz may have been deleted.'}
            onRetry={refetch}
          />
        </Card>
      </div>
    );
  }

  const activeIndex = draft.questions.findIndex((question) => question._key === activeKey);
  const activeQuestion = activeIndex >= 0 ? draft.questions[activeIndex] : null;
  const activeError = activeIndex >= 0 ? errors.questions?.[activeIndex] : undefined;

  return (
    <div>
      <Link
        to="/host/quizzes"
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> All quizzes
      </Link>

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <label htmlFor="quiz-title" className="sr-only">
            Quiz title
          </label>
          <input
            id="quiz-title"
            value={draft.title}
            onChange={(event) => updateSettings({ title: event.target.value })}
            maxLength={120}
            className={cn(
              'w-full border-0 bg-transparent p-0 font-display text-2xl font-extrabold tracking-tight text-ink focus:outline-none focus:ring-0 sm:text-3xl',
              errors.title && 'text-answer-red',
            )}
            placeholder="Quiz title"
          />
          {errors.title ? <p className="error-text">{errors.title}</p> : null}
          <p className="mt-1 text-xs text-muted">
            {draft.questions.length} questions · {draft.visibility === 'PUBLIC' ? 'Public' : 'Private'} · Autosaves
            after you stop typing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold',
              STATUS_STYLES[status.state] || STATUS_STYLES.idle,
            )}
            aria-live="polite"
          >
            {status.state === 'saving' ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            {status.message}
          </span>
          <Button variant="secondary" onClick={() => setAiOpen(true)}>
            <Sparkles className="h-4 w-4" /> AI generate
          </Button>
          <Button
            variant="secondary"
            onClick={() => persist()}
            disabled={status.state === 'saving'}
            loading={status.state === 'saving'}
          >
            <Save className="h-4 w-4" /> Save
          </Button>
          <Button
            onClick={() => {
              if (!validation.valid) {
                toast.error('Fix the highlighted fields before hosting.');
                return;
              }
              setHostOpen(true);
            }}
            loading={hosting}
            disabled={status.state === 'saving'}
          >
            <Radio className="h-4 w-4" /> Host live
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <QuestionList
          questions={draft.questions}
          activeKey={activeKey}
          errors={errors}
          onSelect={setActiveKey}
          onAdd={handleAdd}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          onReorder={(questions) =>
            mutate((previous) => ({ ...previous, questions }))
          }
        />

        <div className="min-w-0">
          {activeQuestion ? (
            <QuestionEditor
              question={activeQuestion}
              index={activeIndex}
              error={activeError}
              onChange={updateQuestion}
              onReplace={replaceQuestion}
            />
          ) : (
            <Card>
              <EmptyState
                icon={ListChecks}
                title="Select a question"
                description="Pick a question from the list, or add a new one to start editing."
                action={<Button onClick={handleAdd}>Add a question</Button>}
              />
            </Card>
          )}
        </div>

        <div className="lg:col-span-2 xl:col-span-1">
          <QuizSettingsPanel draft={draft} errors={errors} onChange={updateSettings} />
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] text-muted">
        Need to leave? Your last valid state is saved automatically. Invalid questions are never
        written to the server.
      </p>

      <AiGenerateModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onGenerated={handleAiGenerated}
      />
      <AiReviewModal
        open={Boolean(aiReview)}
        data={aiReview}
        onClose={() => setAiReview(null)}
        onAccept={acceptAiDrafts}
      />
      <HostOptionsModal
        open={hostOpen}
        quizTitle={draft.title}
        loading={hosting}
        onClose={() => setHostOpen(false)}
        onHost={launchGame}
      />
    </div>
  );
}

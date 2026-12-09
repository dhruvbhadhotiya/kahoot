import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, GripVertical, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { QUESTION_TYPE_MAP } from './questionMeta.jsx';
import Button from '../ui/Button.jsx';

function SortableRow({
  question,
  index,
  active,
  hasError,
  canDelete,
  onSelect,
  onDuplicate,
  onDelete,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question._key,
  });

  const meta = QUESTION_TYPE_MAP[question.type] || QUESTION_TYPE_MAP.MCQ;
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-start gap-1 rounded-xl border p-1.5 transition',
        active ? 'border-brand bg-brand-soft/70' : 'border-line bg-white hover:border-brand/30',
        isDragging && 'relative z-10 opacity-90 shadow-card',
      )}
    >
      <button
        type="button"
        className="mt-1 cursor-grab touch-none rounded-md p-1 text-muted/60 hover:bg-white hover:text-ink active:cursor-grabbing"
        aria-label={`Reorder question ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => onSelect(question._key)}
        className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left"
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
          {index + 1} · {meta.short}
        </span>
        <p className="truncate text-sm font-semibold text-ink">
          {question.text || 'Untitled question'}
        </p>
        {hasError ? (
          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-answer-red">
            <TriangleAlert className="h-3 w-3" /> Needs attention
          </span>
        ) : null}
      </button>

      <div className="flex flex-col gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        <button
          type="button"
          onClick={() => onDuplicate(question._key)}
          className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-brand-soft hover:text-brand"
          aria-label={`Duplicate question ${index + 1}`}
          title="Duplicate"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(question._key)}
          disabled={!canDelete}
          className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-answer-red/10 hover:text-answer-red disabled:pointer-events-none disabled:opacity-30"
          aria-label={`Delete question ${index + 1}`}
          title={canDelete ? 'Delete' : 'A quiz needs at least one question'}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function QuestionList({
  questions,
  activeKey,
  errors = {},
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
  onReorder,
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIndex = questions.findIndex((question) => question._key === active.id);
    const newIndex = questions.findIndex((question) => question._key === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(questions, oldIndex, newIndex));
  };

  return (
    <section className="card min-w-0 p-3" aria-label="Questions">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="font-display text-sm font-extrabold text-ink">
          Questions <span className="font-sans text-xs font-semibold text-muted">({questions.length})</span>
        </h2>
        <Button size="sm" variant="secondary" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" /> Add
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={questions.map((question) => question._key)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-1.5">
            {questions.map((question, index) => (
              <SortableRow
                key={question._key}
                question={question}
                index={index}
                active={question._key === activeKey}
                hasError={Boolean(errors.questions?.[index])}
                canDelete={questions.length > 1}
                onSelect={onSelect}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {errors.questionsGeneral ? (
        <p className="error-text px-1">{errors.questionsGeneral}</p>
      ) : null}

      <p className="mt-3 px-1 text-[11px] leading-relaxed text-muted">
        Drag the handle to reorder. Order is saved with the quiz.
      </p>
    </section>
  );
}

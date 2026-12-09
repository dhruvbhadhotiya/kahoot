import {
  BarChart3,
  CheckSquare,
  ListChecks,
  PenLine,
  SlidersHorizontal,
  ToggleLeft,
} from 'lucide-react';

export const QUESTION_TYPES = [
  {
    value: 'MCQ',
    label: 'Multiple choice',
    short: 'MCQ',
    icon: CheckSquare,
    hint: 'One correct option',
  },
  {
    value: 'MULTI',
    label: 'Multi-select',
    short: 'Multi',
    icon: ListChecks,
    hint: 'Several correct options',
  },
  {
    value: 'TRUE_FALSE',
    label: 'True / False',
    short: 'T/F',
    icon: ToggleLeft,
    hint: 'Two fixed options',
  },
  {
    value: 'TYPE_ANSWER',
    label: 'Type answer',
    short: 'Type',
    icon: PenLine,
    hint: 'Short text, accepted variants',
  },
  {
    value: 'POLL',
    label: 'Poll',
    short: 'Poll',
    icon: BarChart3,
    hint: 'No points, no correct answer',
  },
  {
    value: 'SLIDER',
    label: 'Slider',
    short: 'Slider',
    icon: SlidersHorizontal,
    hint: 'Numeric answer with tolerance',
  },
];

export const QUESTION_TYPE_MAP = Object.fromEntries(
  QUESTION_TYPES.map((type) => [type.value, type]),
);

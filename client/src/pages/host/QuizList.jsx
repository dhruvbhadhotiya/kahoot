import { useNavigate } from 'react-router-dom';
import { ListChecks, Plus } from 'lucide-react';
import { toast } from 'sonner';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

export default function QuizList() {
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        eyebrow="Host"
        title="My quizzes"
        description="Build once, host as many times as you like. Every game stores its own snapshot, so editing a quiz never rewrites history."
        action={
          <Button onClick={() => toast.info('The quiz builder arrives in the next milestone.')}>
            <Plus className="h-4 w-4" /> New quiz
          </Button>
        }
      />
      <Card>
        <EmptyState
          icon={ListChecks}
          title="No quizzes yet"
          description="The quiz builder, drag-to-reorder questions and AI drafts land in the next build step."
          action={
            <Button variant="secondary" onClick={() => navigate('/library')}>
              Browse the public library
            </Button>
          }
        />
      </Card>
    </>
  );
}

import { BarChart3 } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

export default function ReportList() {
  return (
    <>
      <PageHeader
        eyebrow="Host"
        title="Reports"
        description="Per-question accuracy, hardest questions, per-player results and CSV export for every game you host."
      />
      <Card>
        <EmptyState
          icon={BarChart3}
          title="No reports yet"
          description="Finish your first live game and its report will appear here, built from the exact questions that were played."
        />
      </Card>
    </>
  );
}

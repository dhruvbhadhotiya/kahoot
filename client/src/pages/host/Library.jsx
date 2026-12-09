import { Library as LibraryIcon } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';

export default function Library() {
  return (
    <>
      <PageHeader
        eyebrow="Discover"
        title="Public library"
        description="Search quizzes shared by other hosts, preview them and copy one into your own library."
      />
      <Card>
        <EmptyState
          icon={LibraryIcon}
          title="The shelves are empty"
          description="Public quizzes, search and one-click copy arrive with the quiz domain."
        />
      </Card>
    </>
  );
}

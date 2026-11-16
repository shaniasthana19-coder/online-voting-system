import { useSession } from '../../lib/session';
import { PageHeader } from '../../components/ui-bits';
import { ElectionList, useElections } from '../../components/ElectionList';

export default function Elections() {
  const { data } = useSession();
  const { items, error } = useElections();
  return (
    <div>
      <PageHeader title="Elections" subtitle="Browse elections, view candidates, vote and see results." />
      <ElectionList items={items} error={error} canVote={data?.profile?.approvalStatus === 'Approved'} />
    </div>
  );
}

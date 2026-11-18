import { useSession } from '../../lib/session';
import { PageHeader } from '../../components/ui-bits';
import { ElectionList, useElections } from '../../components/ElectionList';

export default function Elections() {
  const { data } = useSession();
  const { items, error, reload } = useElections();
  return (
    <div>
      <PageHeader title="Elections" subtitle="Browse elections, view candidates, vote and see results." />
      <ElectionList items={items} error={error} reload={reload} canVote={data?.profile?.approvalStatus === 'Approved'} />
    </div>
  );
}

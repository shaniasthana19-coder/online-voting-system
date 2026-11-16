import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Trophy } from 'lucide-react';
import { getResults, GetResultsOutputType } from 'zitejs/api';
import { errMsg } from '../lib/session';
import { Avatar, Empty, ErrorBox, Loading, PageHeader } from '../components/ui-bits';
import StatusBadge from '../components/StatusBadge';

export default function Results({ admin }: { admin?: boolean }) {
  const { id = '' } = useParams();
  const [data, setData] = useState<GetResultsOutputType | null>(null);
  const [error, setError] = useState('');

  // Poll every 7s while the election is active; stop when it isn't or the page unmounts.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const load = async () => {
      try {
        const r = await getResults({ id });
        if (stopped) return;
        setData(r); setError('');
        if (r.election.status === 'Active') timer = setTimeout(load, 7000);
      } catch (e) { if (!stopped) setError(errMsg(e)); }
    };
    load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id]);

  if (error && !data) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const { election, results, totalVotes, isTie, winnerIds } = data;
  const final = election.status === 'Declared';
  const back = admin ? `/admin/elections/${id}` : `/voter/elections/${id}`;

  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to election</Link>
      <PageHeader title={election.title} subtitle={final ? 'Final results' : election.status === 'Active' ? 'Provisional live results · updates every 7 seconds' : election.status === 'Closed' ? 'Voting closed · awaiting final declaration' : 'Election has not started'}
        action={<StatusBadge status={election.status} />} />
      <div className="mb-6 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full bg-secondary px-3 py-1 font-semibold text-secondary-foreground">Total votes: {totalVotes}</span>
        {final && winnerIds.length > 0 && !isTie && <span className="rounded-full bg-[hsl(var(--success)/0.12)] px-3 py-1 font-semibold text-[hsl(var(--success))]">Winner: {results.find((r) => r.id === winnerIds[0])?.name}</span>}
        {isTie && <span className="rounded-full bg-[hsl(var(--warning)/0.14)] px-3 py-1 font-semibold text-[hsl(var(--warning))]">{final ? 'Final result is a tie' : 'Currently tied for first'}</span>}
      </div>
      {!results.length ? <Empty title="No candidates in this election" /> : (
        <div className="space-y-3">
          {totalVotes === 0 && <p className="text-sm text-muted-foreground">No votes have been cast yet.</p>}
          {results.map((r) => (
            <div key={r.id} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
              <Avatar url={r.photoUrl} name={r.name} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-semibold">{r.name}{winnerIds.includes(r.id) && <Trophy className="h-4 w-4 text-[hsl(var(--warning))]" aria-label="Winner" />}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">{r.votes} vote{r.votes === 1 ? '' : 's'} · {r.percent}%</p>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={r.percent} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${r.percent}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

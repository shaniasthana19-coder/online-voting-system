import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { listElections, ListElectionsOutputType } from '../lib/api';
import { errMsg } from '../lib/session';
import StatusBadge from './StatusBadge';
import { Countdown, PhaseLine } from './ElectionTimeline';
import { Empty, ErrorBox, Loading } from './ui-bits';

type E = ListElectionsOutputType['elections'][0];

export function useElections() {
  const [items, setItems] = useState<E[] | null>(null);
  const [error, setError] = useState('');
  const load = () => listElections({}).then((r) => setItems(r.elections)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);
  return { items, error, reload: load };
}

export function ElectionList({ items, error, canVote, reload }: { items: E[] | null; error: string; canVote: boolean; reload?: () => void }) {
  if (error) return <ErrorBox message={error} />;
  if (!items) return <Loading />;
  if (!items.length) return <Empty title="No elections yet">Check back once an admin opens an election.</Empty>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((e) => (
        <article key={e.id} className="flex flex-col rounded-2xl border bg-card p-5 shadow-[var(--shadow-sm)]">
          <div className="flex items-start justify-between gap-3">
            <div><PhaseLine e={e} /><h3 className="text-lg font-semibold">{e.title}</h3></div>
            <StatusBadge status={e.status} />
          </div>
          {e.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{e.description}</p>}
          <p className="mt-3 text-sm text-muted-foreground">{e.candidateCount} candidates</p>
          <div className="mt-2"><Countdown e={e} compact onDone={reload} /></div>
          {e.hasVoted && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-[hsl(var(--success))]"><CheckCircle2 className="h-4 w-4" /> You have voted</p>}
          <div className="mt-4 flex flex-wrap gap-2 pt-1">
            <Button asChild variant="outline" size="sm"><Link to={`/voter/elections/${e.id}`}>View candidates</Link></Button>
            {e.status === 'Active' && !e.hasVoted && canVote && <Button asChild size="sm"><Link to={`/voter/elections/${e.id}`}>Vote now</Link></Button>}
            <Button asChild variant="ghost" size="sm"><Link to={`/voter/elections/${e.id}/results`}>Results</Link></Button>
          </div>
        </article>
      ))}
    </div>
  );
}

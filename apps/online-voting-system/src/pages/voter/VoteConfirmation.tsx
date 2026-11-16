import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';

export default function VoteConfirmation() {
  const { id } = useParams();
  const state = useLocation().state as { candidateName?: string; electionTitle?: string } | null;
  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-8 text-center shadow-[var(--shadow-md)]">
      <CheckCircle2 className="mx-auto h-14 w-14 text-[hsl(var(--success))]" />
      <h1 className="mt-4 text-2xl font-bold">Vote submitted</h1>
      <p className="mt-2 text-muted-foreground">
        {state?.candidateName
          ? <>Your vote for <b className="text-foreground">{state.candidateName}</b> in “{state.electionTitle}” was recorded.</>
          : 'Your vote was recorded.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild><Link to={`/voter/elections/${id}/results`}>View live results</Link></Button>
        <Button asChild variant="outline"><Link to="/voter">Back to dashboard</Link></Button>
      </div>
    </div>
  );
}

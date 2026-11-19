import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { castVote, getElection, GetElectionOutputType } from '../../lib/api';
import { errMsg, useSession } from '../../lib/session';
import { Avatar, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui-bits';
import StatusBadge from '../../components/StatusBadge';
import { Countdown, Timeline } from '../../components/ElectionTimeline';

export default function ElectionDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { data: session } = useSession();
  const [data, setData] = useState<GetElectionOutputType | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => getElection({ id }).then(setData).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error && !data) return <ErrorBox message={error} />;
  if (!data) return <Loading />;

  const approved = session?.profile?.approvalStatus === 'Approved';
  const canVote = approved && data.election.status === 'Active' && !data.hasVoted;
  const chosen = data.candidates.find((c) => c.id === selected);

  const submit = async () => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const r = await castVote({ electionId: id, candidateId: selected });
      nav(`/voter/elections/${id}/confirmation`, { state: r });
    } catch (e) { setError(errMsg(e)); setReview(false); } finally { setBusy(false); }
  };

  return (
    <div>
      <Link to="/voter/elections" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All elections</Link>
      <PageHeader title={data.election.title} subtitle={data.election.description}
        action={<div className="flex items-center gap-2"><StatusBadge status={data.election.status} /><Button asChild variant="outline" size="sm"><Link to="results">Results</Link></Button></div>} />
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      <div className="mb-6 grid gap-4 md:grid-cols-2"><Timeline e={data.election} /><Countdown e={data.election} onDone={load} /></div>
      <Notice data={data} approved={approved} status={session?.profile?.approvalStatus ?? ''} />
      {!data.candidates.length ? <Empty title="No candidates yet" /> : (
        <div role={canVote ? 'radiogroup' : undefined} aria-label="Candidates" className="grid gap-4 md:grid-cols-2">
          {data.candidates.map((c) => (
            <button key={c.id} type="button" disabled={!canVote} role={canVote ? 'radio' : undefined} aria-checked={selected === c.id}
              onClick={() => setSelected(c.id)}
              className={cn('flex gap-4 rounded-2xl border bg-card p-5 text-left transition', canVote && 'hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                selected === c.id && 'border-primary ring-2 ring-primary/30', data.votedForId === c.id && 'border-[hsl(var(--success))] ring-2 ring-[hsl(var(--success)/0.25)]', !canVote && 'cursor-default')}>
              <Avatar url={c.photoUrl} name={c.name} size={64} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold">
                  {data.votedForId === c.id && <CheckCircle2 aria-label="Your vote" className="h-5 w-5 shrink-0 text-[hsl(var(--success))]" />}
                  {c.name}
                  {data.votedForId === c.id && <span className="text-xs font-medium text-[hsl(var(--success))]">Your vote</span>}
                </p>
                <p className="text-xs text-muted-foreground">{c.studentId}</p>
                <p className="mt-2 text-sm text-muted-foreground">{c.manifesto || 'No manifesto provided.'}</p>
              </div>
            </button>
          ))}
        </div>
      )}
      {canVote && (
        <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-4 rounded-2xl border bg-card p-4 shadow-[var(--shadow-md)]">
          <p className="text-sm">{chosen ? <>Selected: <b>{chosen.name}</b></> : 'Select one candidate.'}</p>
          <Button disabled={!selected} onClick={() => setReview(true)}>Review vote</Button>
        </div>
      )}
      <AlertDialog open={review} onOpenChange={(o) => !busy && setReview(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm your vote</AlertDialogTitle>
            <AlertDialogDescription>You are voting for <b>{chosen?.name}</b> in “{data.election.title}”. Votes cannot be changed or deleted after submitting.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Go back</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); submit(); }}>{busy ? 'Submitting…' : 'Submit vote'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Notice({ data, approved, status }: { data: GetElectionOutputType; approved: boolean; status: string }) {
  let msg = '';
  if (data.hasVoted) msg = `You have already voted${data.votedFor ? ` for ${data.votedFor}` : ''}.`;
  else if (!approved) msg = `Your voter status is ${status}. Only approved voters can vote.`;
  else if (data.election.status !== 'Active') msg = 'Voting is not open for this election.';
  if (!msg) return null;
  return <p className="mb-6 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">{data.hasVoted && <CheckCircle2 className="h-4 w-4" />}{msg}</p>;
}

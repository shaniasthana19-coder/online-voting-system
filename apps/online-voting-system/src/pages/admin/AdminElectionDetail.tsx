import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, BarChart3, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import {
  declareElection, deleteCandidate, deleteElection, getElection, GetElectionOutputType, setElectionStatus,
} from '../../lib/api';
import { errMsg } from '../../lib/session';
import { Avatar, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui-bits';
import StatusBadge from '../../components/StatusBadge';
import ElectionDialog from './ElectionDialog';
import { Countdown, Timeline } from '../../components/ElectionTimeline';
import CandidateDialog from './CandidateDialog';

type C = GetElectionOutputType['candidates'][0];
type Confirm = { title: string; body: string; run: () => Promise<unknown>; done: string };

export default function AdminElectionDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState<GetElectionOutputType | null>(null);
  const [error, setError] = useState('');
  const [editElection, setEditElection] = useState(false);
  const [cand, setCand] = useState<C | null | undefined>(undefined);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { getElection({ id }).then(setData).catch((e) => setError(errMsg(e))); }, [id]);
  useEffect(load, [load]);
  if (error && !data) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const { election, candidates } = data;
  const draft = election.status === 'Draft';

  const runConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await confirm.run(); toast.success(confirm.done); load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); setConfirm(null); }
  };

  return (
    <div>
      <Link to="/admin/elections" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All elections</Link>
      <PageHeader title={election.title} subtitle={election.description || 'No description'} action={<StatusBadge status={election.status} className="text-sm" />} />
      <div className="mb-8 flex flex-wrap gap-2">
        {election.status !== 'Declared' && <Button variant="outline" onClick={() => setEditElection(true)}><Pencil className="h-4 w-4" /> Edit details</Button>}
        {draft && <Button onClick={() => setConfirm({ title: 'Start this election?', body: 'Voting opens immediately. Candidates can no longer be changed.', done: 'Election started', run: () => setElectionStatus({ id, action: 'start' }) })}>Start election</Button>}
        {election.status === 'Active' && <Button onClick={() => setConfirm({ title: 'Stop voting?', body: 'No more votes will be accepted. This cannot be reopened.', done: 'Voting closed', run: () => setElectionStatus({ id, action: 'stop' }) })}>Stop election</Button>}
        {election.status === 'Closed' && <Button onClick={() => setConfirm({ title: 'Declare final results?', body: 'Results become final and the election can no longer be changed.', done: 'Results declared', run: () => declareElection({ id }) })}>Declare final results</Button>}
        <Button asChild variant="outline"><Link to="results"><BarChart3 className="h-4 w-4" /> View vote counts</Link></Button>
        {draft && <Button variant="ghost" className="text-destructive" onClick={() => setConfirm({ title: 'Delete this election?', body: 'The election and its candidates will be removed.', done: 'Election deleted', run: async () => { await deleteElection({ id }); nav('/admin/elections'); } })}><Trash2 className="h-4 w-4" /> Delete</Button>}
      </div>

      <div className="mb-8 grid gap-4 md:grid-cols-2"><Timeline e={election} /><Countdown e={election} onDone={load} /></div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Candidates ({candidates.length})</h2>
        {draft && <Button size="sm" onClick={() => setCand(null)}><Plus className="h-4 w-4" /> Add candidate</Button>}
      </div>
      {!draft && <p className="mb-4 text-sm text-muted-foreground">Candidates are locked because the election has started.</p>}
      {!candidates.length ? <Empty title="No candidates yet">Add at least 2 candidates before starting.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">
          {candidates.map((c) => (
            <div key={c.id} className="flex gap-4 rounded-2xl border bg-card p-5">
              <Avatar url={c.photoUrl} name={c.name} size={64} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.studentId}</p>
                <p className="mt-2 text-sm text-muted-foreground">{c.manifesto || 'No manifesto.'}</p>
              </div>
              {draft && (
                <div className="flex flex-col gap-1">
                  <Button size="icon" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => setCand(c)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Delete ${c.name}`} onClick={() => setConfirm({ title: `Remove ${c.name}?`, body: 'This candidate will be deleted.', done: 'Candidate removed', run: () => deleteCandidate({ id: c.id }) })}><Trash2 className="h-4 w-4" /></Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ElectionDialog open={editElection} election={election} onClose={() => setEditElection(false)} onSaved={load} />
      <CandidateDialog open={cand !== undefined} candidate={cand ?? null} electionId={id} onClose={() => setCand(undefined)} onSaved={load} />
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && !busy && setConfirm(null)}>
        <AlertDialogContent className="admin-theme">
          <AlertDialogHeader><AlertDialogTitle>{confirm?.title}</AlertDialogTitle><AlertDialogDescription>{confirm?.body}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); runConfirm(); }}>{busy ? 'Working…' : 'Confirm'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

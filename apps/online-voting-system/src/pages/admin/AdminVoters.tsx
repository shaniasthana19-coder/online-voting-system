import { useCallback, useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { toast } from 'sonner';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { deleteVoter, listVoters, ListVotersOutputType, setVoterApproval } from '../../lib/api';
import { errMsg } from '../../lib/session';
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/ui-bits';
import StatusBadge from '../../components/StatusBadge';
import VoterDialog from './VoterDialog';

type V = ListVotersOutputType['voters'][0];
type Status = 'All' | 'Pending' | 'Approved' | 'Rejected';

export default function AdminVoters() {
  const [search, setSearch] = useState('');
  const [q] = useDebounce(search, 350);
  const [status, setStatus] = useState<Status>('All');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListVotersOutputType | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<V | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<V | null>(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    setError('');
    listVoters({ search: q, status, page, pageSize: 10, sort }).then(setData).catch((e) => setError(errMsg(e)));
  }, [q, status, page, sort]);
  useEffect(load, [load]);
  useEffect(() => setPage(1), [q, status, sort]);

  const approve = async (v: V, s: 'Approved' | 'Rejected') => {
    setBusyId(v.id);
    try { await setVoterApproval({ id: v.id, status: s }); toast.success(`${v.fullName} ${s.toLowerCase()}`); load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusyId(''); }
  };
  const remove = async () => {
    if (!toDelete) return;
    try { await deleteVoter({ id: toDelete.id }); toast.success('Voter deleted'); load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setToDelete(null); }
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div>
      <PageHeader title="Manage voters" subtitle="Approve registrations and keep voter records up to date." action={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> Create voter</Button>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search voters" placeholder="Search name, roll number or email…" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-sm" />
        <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>{['All', 'Pending', 'Approved', 'Rejected'].map((s) => <SelectItem key={s} value={s}>{s === 'All' ? 'All statuses' : s}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="sm:w-44" aria-label="Sort"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="newest">Newest first</SelectItem><SelectItem value="name">Name A–Z</SelectItem><SelectItem value="studentId">Roll number</SelectItem></SelectContent>
        </Select>
      </div>
      {error ? <ErrorBox message={error} /> : !data ? <Loading /> : !data.voters.length ? <Empty title="No voters found">Try a different search or filter.</Empty> : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Roll number</TableHead><TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.voters.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">{v.fullName}{!v.linked && <span className="ml-2 text-xs text-muted-foreground">(not signed in yet)</span>}</TableCell>
                  <TableCell>{v.studentId}</TableCell>
                  <TableCell className="text-muted-foreground">{v.email}</TableCell>
                  <TableCell><StatusBadge status={v.approvalStatus} /></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {v.approvalStatus !== 'Approved' && <Button size="sm" variant="outline" disabled={busyId === v.id} onClick={() => approve(v, 'Approved')}><Check className="h-4 w-4" /> Approve</Button>}
                      {v.approvalStatus !== 'Rejected' && <Button size="sm" variant="ghost" disabled={busyId === v.id} onClick={() => approve(v, 'Rejected')}><X className="h-4 w-4" /> Reject</Button>}
                      <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEditing(v)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Delete" disabled={v.hasVoted} title={v.hasVoted ? 'Voter has recorded votes' : undefined} onClick={() => setToDelete(v)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && data.total > 0 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{data.total} voter{data.total === 1 ? '' : 's'} · Page {data.page} of {pages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
      <VoterDialog open={editing !== undefined} voter={editing ?? null} onClose={() => setEditing(undefined)} onSaved={load} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="admin-theme">
          <AlertDialogHeader><AlertDialogTitle>Delete {toDelete?.fullName}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the voter record. Voters with recorded votes cannot be deleted.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={remove}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

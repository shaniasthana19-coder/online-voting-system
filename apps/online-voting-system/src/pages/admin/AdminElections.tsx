import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { listElections, ListElectionsOutputType } from '../../lib/api';
import { errMsg } from '../../lib/session';
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/ui-bits';
import StatusBadge from '../../components/StatusBadge';
import ElectionDialog from './ElectionDialog';

export default function AdminElections() {
  const nav = useNavigate();
  const [items, setItems] = useState<ListElectionsOutputType['elections'] | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => { listElections({}).then((r) => setItems(r.elections)).catch((e) => setError(errMsg(e))); }, []);

  return (
    <div>
      <PageHeader title="Manage elections" subtitle="Draft → Active → Closed → Declared" action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New election</Button>} />
      {error ? <ErrorBox message={error} /> : !items ? <Loading /> : !items.length ? <Empty title="No elections yet">Create one to get started.</Empty> : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Candidates</TableHead><TableHead className="text-right">Votes</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.title}</TableCell>
                  <TableCell><StatusBadge status={e.status} /></TableCell>
                  <TableCell className="text-right">{e.candidateCount}</TableCell>
                  <TableCell className="text-right">{e.voteCount}</TableCell>
                  <TableCell className="text-right"><Button asChild size="sm" variant="outline"><Link to={`/admin/elections/${e.id}`}>Manage</Link></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ElectionDialog open={creating} election={null} onClose={() => setCreating(false)} onSaved={(id) => nav(`/admin/elections/${id}`)} />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminDashboard, AdminDashboardOutputType } from '../../lib/api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { errMsg } from '../../lib/session';
import { Empty, ErrorBox, PageHeader } from '../../components/ui-bits';
import { Skeleton } from '@project/components/ui/skeleton';
import StatusBadge from '../../components/StatusBadge';

export default function AdminDashboard() {
  const [d, setD] = useState<AdminDashboardOutputType | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { adminDashboard({}).then(setD).catch((e) => setError(errMsg(e))); }, []);
  if (error) return <ErrorBox message={error} />;

  const stats: [string, number | undefined, string?][] = [
    ['Total voters', d?.totalVoters], ['Pending approvals', d?.pendingVoters, '/admin/voters'], ['Approved voters', d?.approvedVoters],
    ['Total elections', d?.totalElections], ['Active elections', d?.activeElections], ['Total candidates', d?.totalCandidates], ['Total votes', d?.totalVotes],
  ];
  return (
    <div>
      <PageHeader title="Admin dashboard" subtitle="Overview of voters, elections and votes." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([label, value, to]) => {
          const inner = (
            <div className="h-full rounded-2xl border bg-card p-5 shadow-[var(--shadow-sm)]">
              <p className="text-sm text-muted-foreground">{label}</p>
              {value === undefined ? <Skeleton className="mt-2 h-8 w-16" /> : <p className="mt-1 text-3xl font-bold text-primary">{value}</p>}
            </div>
          );
          return to ? <Link key={label} to={to}>{inner}</Link> : <div key={label}>{inner}</div>;
        })}
      </div>
      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent elections</h2>
      {d && !d.recent.length ? <Empty title="No elections yet"><Link className="text-primary underline" to="/admin/elections">Create your first election</Link></Empty> : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Candidates</TableHead><TableHead className="text-right">Votes</TableHead></TableRow></TableHeader>
            <TableBody>
              {(d?.recent ?? []).map((e) => (
                <TableRow key={e.id}>
                  <TableCell><Link className="font-medium hover:text-primary" to={`/admin/elections/${e.id}`}>{e.title}</Link></TableCell>
                  <TableCell><StatusBadge status={e.status} /></TableCell>
                  <TableCell className="text-right">{e.candidateCount}</TableCell>
                  <TableCell className="text-right">{e.voteCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

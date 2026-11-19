import { Clock, ShieldCheck, XCircle } from 'lucide-react';
import { useSession } from '../../lib/session';
import { PageHeader } from '../../components/ui-bits';
import { ElectionList, useElections } from '../../components/ElectionList';
import StatusBadge from '../../components/StatusBadge';

const info: Record<string, { icon: typeof Clock; text: string }> = {
  Pending: { icon: Clock, text: 'Your registration is waiting for admin approval. You can browse elections but cannot vote yet.' },
  Approved: { icon: ShieldCheck, text: 'You are approved and can vote once in each active election.' },
  Rejected: { icon: XCircle, text: 'Your registration was rejected. Contact your class admin if you think this is a mistake.' },
};

export default function VoterDashboard() {
  const { data } = useSession();
  const p = data!.profile!;
  const { items, error, reload } = useElections();
  const s = info[p.approvalStatus] ?? info.Pending;
  return (
    <div>
      <PageHeader title={`Hi, ${p.fullName.split(' ')[0]}`} subtitle={`Roll number ${p.studentId} · ${p.email}`} />
      <div className="mb-8 flex items-start gap-4 rounded-2xl border bg-card p-5">
        <s.icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div>
          <div className="flex items-center gap-2"><span className="font-semibold">Approval status</span><StatusBadge status={p.approvalStatus} /></div>
          <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
        </div>
      </div>
      <h2 className="mb-4 text-lg font-semibold">Elections</h2>
      <ElectionList items={items} error={error} reload={reload} canVote={p.approvalStatus === 'Approved'} />
    </div>
  );
}

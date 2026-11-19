import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Check } from 'lucide-react';
import { cn } from '@project/components/lib/utils';

type Sched = { status: string; startsAt: string | null; endsAt: string | null };

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function phaseOf(e: Sched) {
  if (e.status === 'Draft') return e.startsAt ? 'Upcoming' : 'Not scheduled';
  if (e.status === 'Active') return 'Voting open';
  if (e.status === 'Closed') return 'Counting votes';
  return 'Results declared';
}

/** What the countdown is counting to, if anything. */
export function countdownTarget(e: Sched) {
  if (e.status === 'Draft' && e.startsAt) return { label: 'Voting starts in', at: e.startsAt };
  if (e.status === 'Active' && e.endsAt) return { label: 'Voting ends in', at: e.endsAt };
  return null;
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    { v: Math.floor(s / 86400), u: 'd' }, { v: Math.floor((s % 86400) / 3600), u: 'h' },
    { v: Math.floor((s % 3600) / 60), u: 'm' }, { v: s % 60, u: 's' },
  ];
}

/** Live countdown; calls onDone once when it reaches zero so the page can refresh its status. */
export function Countdown({ e, onDone, compact }: { e: Sched; onDone?: () => void; compact?: boolean }) {
  const now = useNow();
  const target = countdownTarget(e);
  const left = target ? new Date(target.at).getTime() - now : 0;
  const done = !!target && left <= 0;
  useEffect(() => { if (done) onDone?.(); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!target) return null;
  if (done) return <p className="text-sm text-muted-foreground">Updating status…</p>;
  const p = parts(left);
  if (compact) return <p className="text-sm"><span className="text-muted-foreground">{target.label} </span><b className="font-mono">{p.filter((x, i) => x.v || i > 1).map((x) => `${x.v}${x.u}`).join(' ')}</b></p>;
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-sm font-medium text-muted-foreground">{target.label}</p>
      <div className="mt-2 flex gap-3">
        {p.map((x) => (
          <div key={x.u} className="min-w-14 rounded-xl bg-secondary px-3 py-2 text-center">
            <div className="font-mono text-2xl font-bold tabular-nums">{String(x.v).padStart(2, '0')}</div>
            <div className="text-xs text-muted-foreground">{{ d: 'days', h: 'hours', m: 'mins', s: 'secs' }[x.u]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const fmt = (d: string | null) => { const x = d ? new Date(d) : null; return x && !isNaN(x.getTime()) ? format(x, 'd MMM yyyy, h:mm a') : null; };

export function Timeline({ e }: { e: Sched & { startedAt: string | null; closedAt: string | null; declaredAt: string | null } }) {
  const order = ['Draft', 'Active', 'Closed', 'Declared'];
  const idx = order.indexOf(e.status);
  const steps = [
    { title: 'Scheduled', when: e.startsAt ? `Starts ${fmt(e.startsAt)}` : 'No start time set' },
    { title: 'Voting open', when: fmt(e.startedAt) ?? (e.endsAt ? `Ends ${fmt(e.endsAt)}` : null) },
    { title: 'Voting closed', when: fmt(e.closedAt) ?? (e.endsAt ? `Planned ${fmt(e.endsAt)}` : null) },
    { title: 'Results declared', when: fmt(e.declaredAt) },
  ];
  return (
    <ol className="rounded-2xl border bg-card p-5">
      {steps.map((s, i) => {
        const done = i < idx || (i === idx && i === 3);
        const current = i === idx && i !== 3;
        return (
          <li key={s.title} className="relative flex gap-3 pb-5 last:pb-0">
            {i < 3 && <span className={cn('absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-0.5', i < idx ? 'bg-primary' : 'bg-border')} />}
            <span className={cn('z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs',
              done ? 'border-primary bg-primary text-primary-foreground' : current ? 'border-primary bg-card' : 'border-border bg-card')}>
              {done ? <Check className="h-3.5 w-3.5" /> : current ? <span className="h-2 w-2 animate-pulse rounded-full bg-primary" /> : null}
            </span>
            <div>
              <p className={cn('text-sm font-semibold', !done && !current && 'text-muted-foreground')}>{s.title}{current && <span className="ml-2 text-xs font-medium text-primary">Current phase</span>}</p>
              {s.when && <p className="text-xs text-muted-foreground">{s.when}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function PhaseLine({ e }: { e: Sched }) {
  return <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{phaseOf(e)}</p>;
}

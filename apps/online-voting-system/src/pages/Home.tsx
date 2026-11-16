import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loginWithRedirect } from 'zitejs/auth';
import { CheckCircle2, ShieldCheck, Vote } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { publicSummary, PublicSummaryOutputType } from 'zitejs/api';
import { useSession } from '../lib/session';

export default function Home() {
  const { signedIn, data } = useSession();
  const [summary, setSummary] = useState<PublicSummaryOutputType | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { publicSummary({}).then(setSummary).catch(() => setError(true)); }, []);

  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-gradient-to-br from-primary to-primary/80 px-6 py-14 text-primary-foreground sm:px-12">
        <p className="text-sm font-semibold uppercase tracking-wider opacity-80">Class Representative Election</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">Online Voting System</h1>
        <p className="mt-4 max-w-xl text-base opacity-90 sm:text-lg">
          Register with your student ID, get approved by an admin, and cast one vote for your class representative.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {signedIn && data ? (
            <Button asChild size="lg" variant="secondary"><Link to={data.isAdmin ? '/admin' : data.profile ? '/voter' : '/register'}>Go to my dashboard</Link></Button>
          ) : (
            <>
              <Button size="lg" variant="secondary" onClick={() => loginWithRedirect({ redirectUrl: '/register' })}>Register</Button>
              <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" onClick={() => loginWithRedirect({ redirectUrl: '/app' })}>Login</Button>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="status" className="grid gap-4 sm:grid-cols-3">
        <h2 id="status" className="sr-only">Election status</h2>
        {[
          { label: 'Active elections', value: summary?.active },
          { label: 'Voting closed', value: summary?.closed },
          { label: 'Results declared', value: summary?.declared },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-6 shadow-[var(--shadow-sm)]">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-3xl font-bold">{error ? '—' : s.value ?? '…'}</p>
          </div>
        ))}
      </section>
      {summary && summary.activeTitles.length > 0 && (
        <p className="text-sm text-muted-foreground">Voting now: <span className="font-medium text-foreground">{summary.activeTitles.join(', ')}</span></p>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Vote, t: '1. Register', d: 'Sign in with your email, then add your full name and student ID.' },
          { icon: ShieldCheck, t: '2. Get approved', d: 'An admin checks your details. Only approved voters can vote.' },
          { icon: CheckCircle2, t: '3. Vote once', d: 'Pick one candidate per election. Votes can’t be changed after submitting.' },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="rounded-2xl border bg-card p-6">
            <Icon className="h-6 w-6 text-primary" />
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

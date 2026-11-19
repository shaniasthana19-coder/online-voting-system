import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { login } from 'zitejs/api';
import { errMsg, useSession } from '../lib/session';

export function LoginForm({ role }: { role: 'Voter' | 'Admin' }) {
  const accent = role === 'Admin';
  const { signIn } = useSession();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const id = role.toLowerCase();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true); setError('');
    try {
      const r = await login({ email, password, role });
      await signIn(r.token);
      nav('/app');
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <section className={`flex flex-col items-center px-6 py-14 sm:px-10 md:py-20 ${accent ? 'admin-theme' : ''}`}>
      <h1 className="text-center text-3xl font-bold tracking-tight">{role} <em className="font-extrabold">Login</em></h1>
      <form onSubmit={submit} noValidate className="mt-8 w-full max-w-sm space-y-5">
        <div className="space-y-2">
          <Label htmlFor={`${id}-email`} className="font-semibold">{role} Email</Label>
          <Input id={`${id}-email`} type="email" autoComplete="email" className="h-11" placeholder={role === 'Admin' ? 'admin@college.edu' : 'you@college.edu'} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-password`} className="font-semibold">Password</Label>
          <Input id={`${id}-password`} type="password" autoComplete="current-password" className="h-11" placeholder={`Enter ${role.toLowerCase()} password`} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="w-full bg-foreground text-background hover:bg-foreground/90" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</Button>
      </form>
      <div className="mt-8 max-w-sm text-center text-sm text-muted-foreground">
        {role === 'Voter'
          ? <><p>Don't have an account?</p><Link to="/register" className="font-semibold text-primary hover:underline">Register as a voter</Link></>
          : <p>Role verified on sign in · Admin accounts are provisioned via setup script</p>}
        <p className="mt-4"><Link to="/" className="hover:underline">← Back to home</Link></p>
      </div>
    </section>
  );
}

function Choice({ tag, title, text, to, footer }: { tag?: string; title: string; text: string; to: string; footer: React.ReactNode }) {
  return (
    <section className="flex flex-col items-center px-6 py-16 text-center sm:px-10 md:py-24">
      <div className="flex h-8 items-end">{tag && <span className="rounded-full bg-foreground px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-widest text-background">{tag}</span>}</div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">For <em className="font-extrabold">{title}</em></h1>
      <p className="mt-4 max-w-md text-muted-foreground">{text}</p>
      <Button asChild size="lg" className="mt-14 min-w-28 bg-foreground text-background hover:bg-foreground/90"><Link to={to}>Login</Link></Button>
      <div className="mt-14 text-sm">{footer}</div>
    </section>
  );
}

export default function Login() {
  const { loading, signedIn } = useSession();
  if (!loading && signedIn) return <Navigate to="/app" replace />;
  return (
    <div className="relative -my-8 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-32 left-1/4 h-72 w-[40rem] rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid md:grid-cols-2 md:divide-x divide-y md:divide-y-0">
        <Choice tag="Admin" title="Admins" to="/login/admin"
          text="Approve voters, run elections, manage candidates and declare the final results."
          footer={<><p>Need admin access?</p><span className="font-semibold text-primary">Contact your election coordinator</span></>} />
        <Choice title="Voters" to="/login/voter"
          text="Register with your roll number, get approved, and cast one vote for your class representative."
          footer={<><p>Don't have an account?</p><Link to="/register" className="font-semibold text-primary hover:underline">Sign up.</Link></>} />
      </div>
    </div>
  );
}

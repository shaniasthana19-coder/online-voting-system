import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { registerVoter } from 'zitejs/api';

import { errMsg, useSession } from '../lib/session';
import { ErrorBox, Loading } from '../components/ui-bits';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(100),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(72),
  confirm: z.string(),
  studentId: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, 'Roll no must be 3–20 letters, numbers or dashes.'),
  department: z.string().trim().min(2, 'Enter your department.').max(60),
  section: z.string().trim().regex(/^[A-Za-z0-9]{1,5}$/, 'Section must be 1–5 letters or numbers.'),
  semester: z.string().regex(/^[1-8]$/, 'Select your semester.'),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match.' });

export default function Register() {
  const { data, loading, signIn } = useSession();
  const nav = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '', studentId: '', department: '', section: '', semester: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (data?.isAdmin) return <Navigate to="/admin" replace />;
  if (data?.profile) return <Navigate to="/voter" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({}); setServerError(''); setBusy(true);
    try {
      const { confirm: _c, ...body } = r.data;
      const res = await registerVoter(body);
      await signIn(res.token);
      nav('/voter');
    } catch (err) { setServerError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border bg-card p-6 shadow-[var(--shadow-md)] sm:p-8">
      <h1 className="text-2xl font-bold">Voter registration</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your account will be <b>pending</b> until an admin approves it. Already registered? <Link to="/" className="font-semibold text-primary hover:underline">Log in</Link></p>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {serverError && <ErrorBox message={serverError} />}
        <Field id="fullName" label="Full name" error={errors.fullName}>
          <Input id="fullName" value={form.fullName} aria-invalid={!!errors.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        </Field>
        <Field id="email" label="Email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@college.edu" value={form.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="password" label="Password" error={errors.password}>
            <Input id="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} aria-invalid={!!errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field id="confirm" label="Confirm password" error={errors.confirm}>
            <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} aria-invalid={!!errors.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </Field>
        </div>
        <Field id="studentId" label="Roll no" error={errors.studentId}>
          <Input id="studentId" placeholder="e.g. CS2024-017" value={form.studentId} aria-invalid={!!errors.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} />
        </Field>
        <Field id="department" label="Department" error={errors.department}>
          <Input id="department" placeholder="e.g. Computer Science" value={form.department} aria-invalid={!!errors.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="section" label="Section" error={errors.section}>
            <Input id="section" placeholder="e.g. A" value={form.section} aria-invalid={!!errors.section} onChange={(e) => setForm({ ...form, section: e.target.value })} />
          </Field>
          <Field id="semester" label="Semester" error={errors.semester}>
            <Select value={form.semester} onValueChange={(v) => setForm({ ...form, semester: v })}>
              <SelectTrigger id="semester" aria-invalid={!!errors.semester}><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((s) => <SelectItem key={s} value={s}>Semester {s}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Registering…' : 'Register as voter'}</Button>
      </form>
    </div>
  );
}

export function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

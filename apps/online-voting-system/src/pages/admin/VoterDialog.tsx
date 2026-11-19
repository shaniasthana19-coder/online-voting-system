import { FormEvent, useEffect, useState } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { saveVoter, ListVotersOutputType } from '../../lib/api';
import { errMsg } from '../../lib/session';
import { Field } from '../Register';
import { ErrorBox } from '../../components/ui-bits';

type V = ListVotersOutputType['voters'][0];
const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter a full name.').max(100),
  email: z.string().trim().email('Enter a valid email.'),
  studentId: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, '3–20 letters, numbers or dashes.'),
});

export default function VoterDialog({ voter, open, onClose, onSaved }: { voter: V | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ fullName: '', email: '', studentId: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ fullName: voter?.fullName ?? '', email: voter?.email ?? '', studentId: voter?.studentId ?? '' }); setErrors({}); setServerError(''); }
  }, [open, voter]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse(form);
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setBusy(true); setErrors({}); setServerError('');
    try {
      await saveVoter({ id: voter?.id, ...r.data });
      toast.success(voter ? 'Voter updated' : 'Voter created');
      onSaved(); onClose();
    } catch (err) { setServerError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-theme">
        <DialogHeader><DialogTitle>{voter ? 'Edit voter' : 'Create voter'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          {serverError && <ErrorBox message={serverError} />}
          <Field id="v-name" label="Full name" error={errors.fullName}><Input id="v-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field id="v-email" label="Email" error={errors.email}>
            <Input id="v-email" type="email" disabled={!!voter?.linked} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          {voter?.linked && <p className="-mt-2 text-xs text-muted-foreground">Email is fixed once the voter has signed in.</p>}
          <Field id="v-sid" label="Roll number" error={errors.studentId}><Input id="v-sid" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} /></Field>
          {!voter && <p className="text-xs text-muted-foreground">Admin-created voters are approved. They sign in with this email and complete registration to link their account.</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

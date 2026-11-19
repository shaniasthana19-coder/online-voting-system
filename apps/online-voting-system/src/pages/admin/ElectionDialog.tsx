import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { saveElection } from '../../lib/api';
import { DateTimePicker } from '@project/components/ui/date-picker';
import { errMsg } from '../../lib/session';
import { Field } from '../Register';
import { ErrorBox } from '../../components/ui-bits';

const toDate = (v?: string | null) => { const d = v ? new Date(v) : undefined; return d && !isNaN(d.getTime()) ? d : undefined; };

type E = { id: string; title: string; description: string; status: string; startsAt: string | null; endsAt: string | null };

export default function ElectionDialog({ election, open, onClose, onSaved }: { election: E | null; open: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState<Date | undefined>();
  const [endsAt, setEndsAt] = useState<Date | undefined>();
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setTitle(election?.title ?? ''); setDescription(election?.description ?? ''); setStartsAt(toDate(election?.startsAt)); setEndsAt(toDate(election?.endsAt)); setError(''); setFieldError(''); } }, [open, election]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) { setFieldError('Title must be at least 3 characters.'); return; }
    if (startsAt && endsAt && endsAt <= startsAt) { setFieldError('Voting must end after it starts.'); return; }
    setBusy(true); setError(''); setFieldError('');
    try {
      const r = await saveElection({ id: election?.id, title, description, startsAt: startsAt?.toISOString() ?? null, endsAt: endsAt?.toISOString() ?? null });
      toast.success(election ? 'Election updated' : 'Election created');
      onSaved(r.id); onClose();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-theme">
        <DialogHeader><DialogTitle>{election ? 'Edit election' : 'New election'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field id="e-title" label="Title" error={fieldError}><Input id="e-title" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="CSE Year 2 – Class Representative" /></Field>
          <Field id="e-desc" label="Description"><Textarea id="e-desc" maxLength={1000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="e-start" label="Voting starts (optional)"><DateTimePicker value={startsAt} onChange={(d) => setStartsAt(d && !isNaN(d.getTime()) ? d : undefined)} disabled={!!election && election.status !== 'Draft'} /></Field>
            <Field id="e-end" label="Voting ends (optional)"><DateTimePicker value={endsAt} onChange={(d) => setEndsAt(d && !isNaN(d.getTime()) ? d : undefined)} /></Field>
          </div>
          <p className="text-xs text-muted-foreground">Voting opens and closes automatically at these times. You can still start or stop it by hand.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

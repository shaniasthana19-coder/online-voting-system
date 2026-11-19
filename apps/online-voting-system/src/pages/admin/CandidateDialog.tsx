import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { saveCandidate, GetElectionOutputType } from '../../lib/api';
import { errMsg } from '../../lib/session';
import { Field } from '../Register';
import { Avatar, ErrorBox } from '../../components/ui-bits';

type C = GetElectionOutputType['candidates'][0];

export default function CandidateDialog({ electionId, candidate, open, onClose, onSaved }: { electionId: string; candidate: C | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { upload, isUploading } = useUpload();
  const [form, setForm] = useState({ name: '', studentId: '', manifesto: '', photoUrl: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ name: candidate?.name ?? '', studentId: candidate?.studentId ?? '', manifesto: candidate?.manifesto ?? '', photoUrl: candidate?.photoUrl ?? '' }); setErrors({}); setError(''); }
  }, [open, candidate]);

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setErrors((e) => ({ ...e, photo: 'Only JPEG or PNG images are allowed.' })); return; }
    if (file.size > 2 * 1024 * 1024) { setErrors((e) => ({ ...e, photo: 'Image must be 2 MB or smaller.' })); return; }
    try {
      const { url } = await upload(file);
      setForm((f) => ({ ...f, photoUrl: url })); setErrors((e) => ({ ...e, photo: '' }));
    } catch (err) { setErrors((e) => ({ ...e, photo: errMsg(err) })); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'Enter the candidate’s name.';
    if (!/^[A-Za-z0-9-]{3,20}$/.test(form.studentId.trim())) errs.studentId = '3–20 letters, numbers or dashes.';
    if (form.manifesto.length > 500) errs.manifesto = 'Keep it under 500 characters.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError('');
    try {
      await saveCandidate({ id: candidate?.id, electionId, ...form });
      toast.success(candidate ? 'Candidate updated' : 'Candidate added');
      onSaved(); onClose();
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-theme">
        <DialogHeader><DialogTitle>{candidate ? 'Edit candidate' : 'Add candidate'}</DialogTitle></DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          {error && <ErrorBox message={error} />}
          <div className="flex items-center gap-4">
            <Avatar url={form.photoUrl} name={form.name || '?'} size={64} />
            <Field id="c-photo" label="Photo (JPEG/PNG, max 2 MB)" error={errors.photo}>
              <Input id="c-photo" type="file" accept="image/jpeg,image/png" disabled={isUploading} onChange={(e) => onFile(e.target.files?.[0])} />
            </Field>
          </div>
          <Field id="c-name" label="Name" error={errors.name}><Input id="c-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field id="c-sid" label="Roll number" error={errors.studentId}><Input id="c-sid" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} /></Field>
          <Field id="c-man" label="Short manifesto" error={errors.manifesto}><Textarea id="c-man" rows={4} maxLength={500} value={form.manifesto} onChange={(e) => setForm({ ...form, manifesto: e.target.value })} /></Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || isUploading}>{isUploading ? 'Uploading…' : busy ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

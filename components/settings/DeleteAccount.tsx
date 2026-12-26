'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trash2, ArrowRightLeft } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import css from '@/app/(suite)/settings/settings.module.css';
import { getDeletionPlan, transferProject, deleteMyAccount, type DeletionPlan, type SharedProject } from '@/lib/account/deletion';

function Handover({ project, onDone }: { project: SharedProject; onDone: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [to, setTo] = useState(project.crew[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const person = project.crew.find((c) => c.id === to);

  const handOver = async () => {
    if (!person) return;
    const yes = await confirm({
      title: `Hand over ${project.title}?`,
      message: `${person.username} becomes its owner, with everything in it. You stay on its crew as a lead.`,
      confirmLabel: 'Hand over',
    });
    if (!yes) return;
    setBusy(true);
    try {
      await transferProject(project.id, person.id);
      toast(`${project.title} is now ${person.username}'s`, 'success');
      onDone();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={css.handover}>
      <Link href={`/projects/${project.id}`}>{project.title}</Link>
      <Select aria-label={`New owner of ${project.title}`} value={to} size="sm" className={css.pick} onChange={(e) => setTo(e.target.value)}>
        {project.crew.map((c) => <option key={c.id} value={c.id}>{c.username} · {c.role}</option>)}
      </Select>
      <Button type="button" variant="quiet" size="sm" leftIcon={<ArrowRightLeft size={14} aria-hidden />} onClick={handOver} isLoading={busy} disabled={!person}>Hand over</Button>
    </li>
  );
}

/** Settings › Delete account: hand shared projects over, then delete for good. */
export default function DeleteAccount({ userId }: { userId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [plan, setPlan] = useState<DeletionPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setPlan(await getDeletionPlan()); } catch (e) { toast((e as Error).message, 'error'); } finally { setLoading(false); }
  };

  const remove = async () => {
    if (!plan) return;
    const yes = await confirm({
      title: 'Delete your account?',
      message: plan.solo.length
        ? `Your account and ${plan.solo.length === 1 ? 'your project' : `your ${plan.solo.length} projects`} (${plan.solo.map((p) => p.title).join(', ')}) are deleted for good. This can't be undone.`
        : 'Your account is deleted for good. This can\'t be undone.',
      confirmLabel: 'Delete for good',
      danger: true,
    });
    if (!yes) return;
    setDeleting(true);
    try {
      await deleteMyAccount(userId, typed);
      toast('Your account has been deleted', 'success');
      router.replace('/');
    } catch (e) {
      toast((e as Error).message, 'error');
      setDeleting(false);
      load();
    }
  };

  if (!plan) {
    return (
      <div className={css.apart}>
        <div>
          <div className={css.rowLabel}>Delete account</div>
          <p className={css.hint}>Remove your account and the projects only you work on. Projects other people work on are handed over first.</p>
        </div>
        <Button type="button" variant="danger" size="md" leftIcon={<Trash2 size={16} aria-hidden />} onClick={load} isLoading={loading}>Delete account…</Button>
      </div>
    );
  }

  const blocked = plan.shared.length > 0;
  const matches = typed.trim() === plan.username;

  return (
    <div className={`${css.stack} ${css.pad}`}>
      {blocked && (
        <div>
          <div className={css.rowLabel}>First, hand these over</div>
          <p className={css.hint}>Other people work on {plan.shared.length === 1 ? 'this project' : 'these projects'}, so {plan.shared.length === 1 ? 'it doesn\'t' : 'they don\'t'} go with your account. Give each to someone on its crew, or open it and delete it yourself.</p>
          <ul className={css.handovers}>
            {plan.shared.map((p) => <Handover key={p.id} project={p} onDone={load} />)}
          </ul>
        </div>
      )}

      <div>
        <div className={css.rowLabel}>What happens</div>
        <p className={css.hint}>
          {plan.solo.length
            ? <>Deleted with your account: <strong>{plan.solo.map((p) => p.title).join(', ')}</strong>, with every script, file and note in {plan.solo.length === 1 ? 'it' : 'them'}. </>
            : <>You have no projects of your own to delete. </>}
          Your profile, portfolio, job posts, applications and direct messages go too. What you wrote in other people&rsquo;s projects (script edits, shots, notes, channel messages, timesheets) stays there, shown as &ldquo;Deleted account&rdquo;.
        </p>
      </div>

      <label className={css.stack}>
        <span className={css.hint}>Type your username <strong>{plan.username}</strong> to confirm</span>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} disabled={blocked || deleting} autoComplete="off" spellCheck={false} />
      </label>

      <div className={css.wrap}>
        <Button type="button" variant="danger" size="md" leftIcon={<Trash2 size={16} aria-hidden />} onClick={remove} isLoading={deleting} disabled={blocked || !matches}>Delete my account</Button>
        <Button type="button" variant="quiet" size="md" onClick={() => { setPlan(null); setTyped(''); }} disabled={deleting}>Cancel</Button>
      </div>
    </div>
  );
}

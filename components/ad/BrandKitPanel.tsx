'use client';

import React, { useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { useCanShape } from '@/lib/brief';
import { addAdReference, addBrandRule, approveAdReference, deleteAdReference, deleteBrandRule, listAdReferences, listBrandRules } from '@/lib/ad/api';
import { useToast } from '@/components/ui/Toast';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { undoableDelete } from '@/lib/os/undo-rows';
import { useStudio } from '@/components/studio/StudioContext';
import s from '@/components/studio/studio.module.css';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const RULE_KINDS = [
  ['must_include', 'Must include'],
  ['never_say', 'Never say'],
  ['tone_note', 'Tone note'],
  ['legal_line', 'Legal line'],
] as const;

export function BrandKitPanel() {
  const { project, isOwner } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const canShape = useCanShape(project.id, isOwner);
  const canManage = isOwner;
  const references = useLoad(`ad-references:${project.id}`, () => listAdReferences(project.id));
  const rules = useLoad(canShape ? `ad-rules:${project.id}` : null, () => listBrandRules(project.id));
  const [referenceKind, setReferenceKind] = useState<'brief' | 'brand_guidelines'>('brief');
  const [referenceTitle, setReferenceTitle] = useState('');
  const [referenceContent, setReferenceContent] = useState('');
  const [ruleKind, setRuleKind] = useState<(typeof RULE_KINDS)[number][0]>('must_include');
  const [ruleSeverity, setRuleSeverity] = useState<'blocker' | 'warning' | 'note'>('blocker');
  const [ruleText, setRuleText] = useState('');
  const [busy, setBusy] = useState(false);

  const addReference = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const error = await addAdReference({ project_id: project.id, kind: referenceKind, title: referenceTitle, content: referenceContent });
    setBusy(false);
    if (error) { toast(`Could not save the reference: ${error}`, 'error'); return; }
    setReferenceTitle('');
    setReferenceContent('');
    references.reload();
    toast('Reference saved as a draft.', 'success');
  };
  const approve = async (id: string) => {
    setBusy(true);
    const error = await approveAdReference(id);
    setBusy(false);
    if (error) { toast(`Could not approve the reference: ${error}`, 'error'); return; }
    references.reload();
    toast('Reference approved for the campaign.', 'success');
  };
  const removeReference = async (id: string) => {
    const ok = await confirm({ title: 'Remove this draft reference?', message: 'It will no longer be available to campaign deliverables. Ctrl/⌘ Z brings it back.', confirmLabel: 'Remove' });
    if (!ok) return;
    try {
      // The reference and the pieces linked to it come back together.
      await undoableDelete({ label: 'Removed a draft reference', sources: [
        { table: 'ad_references', column: 'id', value: id },
        { table: 'links', column: 'to_entity', value: id, orderBy: 'from_entity' },
      ], remove: async () => { const error = await deleteAdReference(id); if (error) throw new Error(error); }, after: () => references.reload(), redoAfter: () => references.reload() });
    } catch (e) { toast(`Could not remove the reference: ${e instanceof Error ? e.message : 'try again'}`, 'error'); return; }
    references.reload(); toast('Draft reference removed.', 'success');
  };
  const addRule = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const error = await addBrandRule({ project_id: project.id, kind: ruleKind, text: ruleText, severity: ruleSeverity });
    setBusy(false);
    if (error) { toast(`Could not save the brand rule: ${error}`, 'error'); return; }
    setRuleText('');
    rules.reload();
    toast('Brand rule added.', 'success');
  };
  const removeRule = async (id: string) => {
    const ok = await confirm({ title: 'Remove this brand rule?', message: 'The copy checker will stop applying it to every piece. Ctrl/⌘ Z brings it back.', confirmLabel: 'Remove' });
    if (!ok) return;
    try {
      await undoableDelete({ label: 'Removed a brand rule', sources: [{ table: 'brand_rules', column: 'id', value: id }], remove: async () => { const error = await deleteBrandRule(id); if (error) throw new Error(error); }, after: () => rules.reload(), redoAfter: () => rules.reload() });
    } catch (e) { toast(`Could not remove the brand rule: ${e instanceof Error ? e.message : 'try again'}`, 'error'); return; }
    rules.reload(); toast('Brand rule removed.', 'success');
  };

  if (!canShape) return null;

  return (
    <section className={s.panel} aria-labelledby="ad-brand-kit-title">
      <div className={s.panelTitle} id="ad-brand-kit-title">Brief and brand rules</div>
      <p className={s.hint}>Add the client brief and brand guidance as drafts, then approve them. Approved references can be attached to each piece; include/avoid rules are checked as copy is written.</p>

      {canManage && (
        <form onSubmit={(event) => void addReference(event)} className={s.stack} style={{ gap: 8, marginTop: 12 }}>
          <strong className={s.hint}>Add a reference</strong>
          <div className={s.linkBox}>
            <label className={s.srOnly} htmlFor="ad-reference-kind">Reference type</label>
            <Select id="ad-reference-kind" size="sm" value={referenceKind} onChange={(event) => setReferenceKind(event.target.value as typeof referenceKind)}>
              <option value="brief">Client brief</option>
              <option value="brand_guidelines">Brand guidelines</option>
            </Select>
            <label className={s.srOnly} htmlFor="ad-reference-title">Reference title</label>
            <Input id="ad-reference-title" size="sm" placeholder="Reference title" maxLength={160} value={referenceTitle} onChange={(event) => setReferenceTitle(event.target.value)} />
          </div>
          <label className={s.srOnly} htmlFor="ad-reference-content">Reference content</label>
          <textarea id="ad-reference-content" className={s.input} placeholder="Write the approved brief or brand guidance…" maxLength={20000} rows={4} value={referenceContent} onChange={(event) => setReferenceContent(event.target.value)} />
          <Button type="submit" variant="quiet" size="sm" disabled={busy || !referenceTitle.trim() || !referenceContent.trim()}>Save draft reference</Button>
        </form>
      )}

      {references.data && references.data.length > 0 && (
        <div className={s.stack} style={{ gap: 8, marginTop: 12 }}>
          {references.data.map((reference) => (
            <div key={reference.id} className={s.publishRow} style={{ alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className={s.cardTitle}>{reference.title} · {reference.kind === 'brief' ? 'Brief' : 'Brand guidelines'}</div>
                <div className={s.hint}>{reference.status === 'approved' ? 'Approved reference' : 'Draft reference'}</div>
                <p className={s.hint} style={{ whiteSpace: 'pre-wrap' }}>{reference.content}</p>
              </div>
              {canManage && reference.status === 'draft' && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button type="button" variant="primary" size="sm" disabled={busy} onClick={() => void approve(reference.id)}>Approve</Button>
                  <Button type="button" variant="quiet" size="sm" onClick={() => void removeReference(reference.id)}>Remove</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ height: 1, background: 'var(--fill-strong)', margin: '16px 0' }} />
      <strong className={s.hint}>Rules checked on each piece</strong>
      {canManage && (
        <form onSubmit={(event) => void addRule(event)} className={s.stack} style={{ gap: 8, marginTop: 8 }}>
          <div className={s.linkBox}>
            <label className={s.srOnly} htmlFor="ad-rule-kind">Rule type</label>
            <Select id="ad-rule-kind" size="sm" value={ruleKind} onChange={(event) => setRuleKind(event.target.value as typeof ruleKind)}>
              {RULE_KINDS.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
            </Select>
            <SteppedDisc compact label="Severity" value={ruleSeverity}
              options={[{ value: 'note', label: 'Note' }, { value: 'warning', label: 'Warning' }, { value: 'blocker', label: 'Must fix' }] as const}
              onChange={(sv) => setRuleSeverity(sv)} />
          </div>
          <label className={s.srOnly} htmlFor="ad-rule-text">Brand rule</label>
          <Input id="ad-rule-text" size="sm" placeholder="Required phrase, restricted phrase or tone note" maxLength={500} value={ruleText} onChange={(event) => setRuleText(event.target.value)} />
          <Button type="submit" variant="quiet" size="sm" disabled={busy || !ruleText.trim()}>Add rule</Button>
        </form>
      )}

      {rules.data && rules.data.length > 0 && (
        <div className={s.stack} style={{ gap: 6, marginTop: 12 }}>
          {rules.data.map((rule) => (
            <div key={rule.id} className={s.publishRow}>
              <div style={{ minWidth: 0 }}>
                <div className={s.cardTitle}>{rule.text}</div>
                <div className={s.hint}>{rule.kind.replace(/_/g, ' ')} · {rule.severity}</div>
              </div>
              {canManage && <Button type="button" variant="quiet" size="sm" onClick={() => void removeRule(rule.id)}>Remove</Button>}
            </div>
          ))}
        </div>
      )}
      {!canManage && <p className={s.hint} style={{ marginTop: 12 }}>Only the project owner can change references and rules.</p>}
    </section>
  );
}

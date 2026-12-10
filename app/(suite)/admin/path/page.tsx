'use client';

// /admin/path — the Path's rules (public.path_rules): what proves each milestone, what each Guide step says, and how the
// brain words each need. They ship with the app (lib/os/rules); an admin changes one here and every project reads the
// change on its next page load, no deploy. A saved row holds only what differs from the shipped rule; putting the shipped
// rule back deletes the row. A rule can be switched off. What a rule can read (the project's facts) is fixed in code.

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ProtectedPage } from '@/lib/os';
import { useLoad } from '@/lib/hooks/useLoad';
import { loadRuleEdits, type RuleEdit } from '@/lib/supabase/admin-path';
import { MILESTONE_RULES } from '@/lib/os/rules/milestones';
import { NEED_RULES } from '@/lib/os/rules/needs';
import { STEPS } from '@/lib/guides/steps';
import { PHASES } from '@/lib/os/phases';
import { TOOLKITS } from '@/lib/roles/toolkit';
import { loadCapabilityCatalog } from '@/lib/roles/capabilities';
import { PathRuleRow } from '@/components/admin/PathRuleRow';

type Tab = 'milestone' | 'step' | 'need';
const TABS: { id: Tab; label: string; blurb: string }[] = [
  { id: 'milestone', label: 'Milestones', blurb: 'What proves a project has got somewhere: when it counts as done, the words, and who usually does it.' },
  { id: 'step', label: 'Guide steps', blurb: 'The steps of every guide: the title, the hours, the words at each depth. A step that ticks itself follows its milestone.' },
  { id: 'need', label: 'What the project needs', blurb: 'How the island and the project page word what is missing, and who can act on it.' },
];
const CRAFTS = Object.keys(TOOLKITS).filter((c) => !['Client', 'Investor', 'Distributor or festival guest', 'Press', 'Multi-hyphenate', 'Other'].includes(c));

export default function AdminPathPage() {
  const loaded = useLoad('path-rules', loadRuleEdits);
  const caps = useLoad('path-capabilities', loadCapabilityCatalog);
  const capabilities = useMemo(() => (caps.data?.defs ?? []).map((d) => d.key), [caps.data]);
  const [tab, setTab] = useState<Tab>('milestone');
  const edits = useMemo(() => new Map<string, RuleEdit>((loaded.data ?? []).map((e) => [e.key, e])), [loaded.data]);
  const edit = (kind: Tab, id: string) => edits.get(`${kind}:${id}`);
  const count = (kind: Tab) => (loaded.data ?? []).filter((e) => e.key.startsWith(`${kind}:`)).length;

  return (
    <ProtectedPage require="admin">
      <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', padding: '24px 24px 96px', maxWidth: 'var(--w-content)', margin: '0 auto' }}>
        <Link href="/admin" aria-label="Back to admin" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--fg-muted)', textDecoration: 'none', fontSize: 13 }}><ArrowLeft size={14} aria-hidden /> Admin</Link>
        <h1 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, margin: '12px 0 4px' }}>The Path’s rules</h1>
        <p style={{ color: 'var(--fg-muted)', margin: '0 0 16px', maxWidth: '64ch' }}>
          The rules that decide what a project does next. A change applies to every project on its next page load. A rule you have not edited follows the shipped one, and “Put the shipped rule back” undoes an edit.
        </p>
        <div role="tablist" aria-label="Kinds of rule" style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {TABS.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              style={{ padding: '6px 14px', borderRadius: 9999, border: '1px solid rgba(var(--ink-rgb), 0.2)', background: tab === t.id ? 'rgba(var(--ink-rgb), 0.12)' : 'transparent', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 13 }}>
              {t.label}{count(t.id) > 0 ? ` · ${count(t.id)} edited` : ''}
            </button>
          ))}
        </div>
        <p style={{ color: 'var(--fg-muted)', fontSize: 13, margin: '0 0 16px', maxWidth: '64ch' }}>{TABS.find((t) => t.id === tab)!.blurb}</p>

        {loaded.error ? (
          <p role="alert" style={{ color: 'var(--danger)' }}>Could not load the rules. <button type="button" onClick={loaded.reload} style={{ color: 'inherit', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer' }}>Try again</button></p>
        ) : loaded.loading && !loaded.data ? (
          <p style={{ color: 'var(--fg-muted)' }}>Loading…</p>
        ) : tab === 'milestone' ? (
          PHASES.map((p) => (
            <section key={p.id} aria-label={p.label} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 14, color: 'var(--fg-muted)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 'var(--caps-track)' }}>{p.label}</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                {MILESTONE_RULES.filter((r) => r.stage === p.id).map((r) => (
                  <PathRuleRow key={`${r.id}:${edit('milestone', r.id)?.updated_at ?? 'shipped'}`} kind="milestone" id={r.id} name={edit('milestone', r.id)?.patch.label as string ?? r.label} shipped={{ label: r.label, hint: r.hint, crafts: r.crafts, done: r.done, applies: r.applies }}
                    edit={edit('milestone', r.id)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
                ))}
              </ul>
            </section>
          ))
        ) : tab === 'step' ? (
          PHASES.map((p) => (
            <section key={p.id} aria-label={p.label} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 14, color: 'var(--fg-muted)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 'var(--caps-track)' }}>{p.label}</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                {Object.values(STEPS).filter((s) => s.phase === p.id).map((s) => (
                  <PathRuleRow key={`${s.id}:${edit('step', s.id)?.updated_at ?? 'shipped'}`} kind="step" id={s.id} name={edit('step', s.id)?.patch.title as string ?? s.title} shipped={{ title: s.title, hours: s.hours, text: s.text }}
                    edit={edit('step', s.id)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {NEED_RULES.map((r) => (
              <PathRuleRow key={`${r.reader}:${edit('need', r.reader)?.updated_at ?? 'shipped'}`} kind="need" id={r.reader} name={`${edit('need', r.reader)?.patch.label as string ?? r.label} · ${r.reader}`} shipped={{ label: r.label, capability: r.capability }}
                edit={edit('need', r.reader)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
            ))}
          </ul>
        )}
      </div>
    </ProtectedPage>
  );
}

'use client';

// /admin/formats — the packs: the kinds of project people can start (public.project_formats):
// a name, a line, an icon, the script format it opens, what its phases are called, which it
// skips, which milestones do not apply and where the client signs off. Admins add, edit and
// remove them without a deploy; a project can also carry companion packs (lib/os/packs). A pack also shapes the Studio
// (creative core B): the layers it takes, the tools it shows and what it calls its sections and tools.

import { CatalogueFeed } from '@/components/admin/CatalogueFeed';
import { FormatStagesEditor } from '@/components/admin/FormatStagesEditor';
import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useLoad } from '@/lib/hooks/useLoad';
import { loadRuleEdits } from '@/lib/supabase/admin-path';
import { activeMilestoneRules, applyRuleRows } from '@/lib/os/rules/live';
import { loadFormats } from '@/lib/formats/formats';
import { addFormat, removeFormat, updateFormat } from '@/lib/supabase/admin-formats';
import { checkFormat, FORMAT_ICONS, FORMAT_SCRIPTS, GATEABLE_PHASES, PACK_MILESTONES, parseRoles, parseToolWords, SKIPPABLE_PHASES, toolWordsText, type FormatInput } from '@/lib/formats/check';
import type { ProjectFormat } from '@/lib/formats/core';
import { CREATIVE_STAGE_WORDS, PHASES } from '@/lib/os/phases';
import { FULL_SHAPE, PACK_LAYERS, packToolList, shapeShows, STUDIO_SECTION_IDS, STUDIO_SECTION_LABELS, type PackLayer } from '@/lib/os/studio-sections';
import { kindsText, parseKindsText } from '@/lib/os/kinds';
import { FormatIcon } from '@/components/formats/FormatPicker';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Select } from '@/components/ui/Select';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };
const EMPTY: FormatInput = { name: '', blurb: '', icon: 'film', script_format: 'screenplay', skip_phases: [], approval_gates: [], phase_labels: {}, skip_milestones: [], phased: true, required_roles: [], layers: [...PACK_LAYERS], tools: [], words: { sections: {}, tools: {} }, stages: [] };
const LAYER_TEXT: Record<PackLayer, string> = {
  core: 'Core (every project: Home, the Library, money, paperwork, the finishing path, sharing)',
  story: 'Story (characters, scenes, the world)',
  production: 'Production (shot on a set: breakdown, schedule, call sheets, departments, the day, the cut)',
};
const TOOLS = packToolList();

const toInput = (f: ProjectFormat): FormatInput => ({
  name: f.name, blurb: f.blurb, icon: f.icon as FormatInput['icon'], script_format: f.script_format as FormatInput['script_format'],
  skip_phases: f.rules.skip_phases as FormatInput['skip_phases'], approval_gates: (f.rules.approval_gates ?? []) as FormatInput['approval_gates'],
  phase_labels: f.rules.phase_labels, skip_milestones: f.rules.skip_milestones, phased: f.rules.phased !== false,
  ...(f.kinds.length ? { kinds: f.kinds } : {}),
  stages: f.rules.stages ?? [],
  required_roles: f.required_roles,
  layers: (f.shape ?? FULL_SHAPE).layers, tools: (f.shape ?? FULL_SHAPE).tools, words: (f.shape ?? FULL_SHAPE).words,
});

/** The crew roles a project in this format is asked to confirm; typed as text so a trailing comma survives. */
function RolesField({ roles, onChange }: { roles: string[]; onChange: (r: string[]) => void }) {
  const [text, setText] = useState(roles.join(', '));
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-muted)', width: '100%' }}>Crew roles to confirm (craft names, comma separated; blank: none)
      <Input size="sm" value={text} aria-label="Crew roles to confirm" placeholder="Director, Producer, First assistant director"
        onChange={(e) => { setText(e.target.value); onChange(parseRoles(e.target.value)); }} />
    </label>
  );
}

export default function AdminFormatsPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const loaded = useLoad('formats', () => loadFormats(true));
  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const formats = useMemo(() => loaded.data ?? [], [loaded.data]);
  // The milestones in force, so a stage cannot be closed only by one Admin › Path switched off.
  const edits = useLoad('format-path-rules', loadRuleEdits);
  const rules = useMemo(() => { if (!edits.data) return null; applyRuleRows(edits.data); return activeMilestoneRules(); }, [edits.data]);
  /** Stages are sent only when touched, so a save of something else never rewrites stored ones. */
  const [stagesTouched, setStagesTouched] = useState(false);
  const [draft, setDraft] = useState<FormatInput>({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  /** The name of the pack being edited, or null when adding a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  /** The kinds as typed (one line each); read into `draft.kinds` on save. Null: not touched, the column is left alone. */
  const [kindsInput, setKindsInput] = useState<string | null>(null);
  /** The tool names as typed (`Schedule = Recording sessions`, one per line); read into `draft.words.tools` on save. */
  const [toolWordsInput, setToolWordsInput] = useState('');

  const save = async () => {
    let input = draft;
    if (kindsInput !== null) {
      const parsed = parseKindsText(kindsInput);
      if ('error' in parsed) { toast(parsed.error, 'error'); return; }
      input = { ...draft, kinds: parsed.kinds };
    }
    const toolWords = parseToolWords(toolWordsInput);
    if ('error' in toolWords) { toast(toolWords.error, 'error'); return; }
    input = { ...input, words: { sections: input.words?.sections ?? {}, tools: toolWords.words } };
    if (!stagesTouched) input = { ...input, stages: undefined };
    const checked = checkFormat(input, formats.map((f) => f.name).filter((n) => n !== editing), rules ?? undefined);
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    setBusy(true);
    const error = editing ? await updateFormat(editing, checked.value) : await addFormat(checked.value, formats.length + 1);
    setBusy(false);
    if (error) { toast(`Could not ${editing ? 'save' : 'add'} it: ${error}`, 'error'); return; }
    toast(`${editing ? 'Saved' : 'Added'} ${checked.value.name}`, 'success');
    setDraft({ ...EMPTY });
    setEditing(null);
    setKindsInput(null);
    setToolWordsInput('');
    setStagesTouched(false);
    loaded.reload();
  };
  const startEdit = (f: ProjectFormat) => { setStagesTouched(false); setEditing(f.name); setDraft(toInput(f)); setKindsInput(f.kinds.length ? kindsText(f.kinds) : null); setToolWordsInput(toolWordsText((f.shape ?? FULL_SHAPE).words.tools)); window.scrollTo?.({ top: 0 }); };
  const cancelEdit = () => { setStagesTouched(false); setEditing(null); setDraft({ ...EMPTY }); setKindsInput(null); setToolWordsInput(''); };

  // The Studio shape: layers, the tools shown (empty: every tool of the layers) and the section words.
  const layers = draft.layers ?? [...PACK_LAYERS];
  const pickedTools = draft.tools ?? [];
  const shapeNow = { layers, tools: pickedTools, words: draft.words ?? { sections: {}, tools: {} } };
  const toggleLayer = (l: PackLayer) => {
    if (l === 'core') return;
    setDraft({ ...draft, layers: PACK_LAYERS.filter((x) => (x === l ? !layers.includes(l) : layers.includes(x))) });
  };
  /** Choosing tools one by one starts from what the layers show now, so turning it on changes nothing until a tool is switched. */
  const chooseTools = (on: boolean) => setDraft({ ...draft, tools: on ? TOOLS.filter((t) => layers.includes(t.layer)).map((t) => t.key) : [] });
  const toggleTool = (key: string) => {
    const next = pickedTools.includes(key) ? pickedTools.filter((k) => k !== key) : [...pickedTools, key];
    // Switching the last one off would read as "every tool": keep at least one.
    if (next.length) setDraft({ ...draft, tools: next });
  };
  const setSectionWord = (id: (typeof STUDIO_SECTION_IDS)[number], word: string) =>
    setDraft({ ...draft, words: { sections: { ...(draft.words?.sections ?? {}), [id]: word }, tools: draft.words?.tools ?? {} } });

  const remove = async (name: string) => {
    if (!(await confirm({ title: `Remove ${name}?`, message: 'Projects already made keep it. It just stops being offered when someone starts a project.', confirmLabel: 'Remove' }))) return;
    const error = await removeFormat(name);
    if (error) { toast(`Could not remove it: ${error}`, 'error'); return; }
    toast(`Removed ${name}`, 'success');
    loaded.reload();
  };

  const toggleSkip = (p: (typeof SKIPPABLE_PHASES)[number]) =>
    setDraft({ ...draft, skip_phases: draft.skip_phases.includes(p) ? draft.skip_phases.filter((x) => x !== p) : [...draft.skip_phases, p] });

  const toggleGate = (p: (typeof GATEABLE_PHASES)[number]) => {
    const gates = draft.approval_gates ?? [];
    setDraft({ ...draft, approval_gates: gates.includes(p) ? gates.filter((x) => x !== p) : [...gates, p] });
  };

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>The kinds of project people can start. A format (a pack) sets the script it opens, what its phases are called, which it skips and which milestones do not apply. A project can also carry companion packs.</p>

      <form onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label={editing ? `Edit ${editing}` : 'Add a format'} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 32 }}>
        <label style={label}>Name
          <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={40} readOnly={!!editing} title={editing ? 'Projects point at the name, so it stays' : undefined} size="sm" />
        </label>
        <label style={label}>One line
          <Input size="sm" value={draft.blurb} onChange={(e) => setDraft({ ...draft, blurb: e.target.value })} maxLength={140} style={{ minWidth: 240 }} />
        </label>
        <label style={label}>Icon
          <Select value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value as FormatInput['icon'] })} size="sm">{FORMAT_ICONS.map((i) => <option key={i} value={i}>{i}</option>)}</Select>
        </label>
        <label style={label}>Script format
          <Select value={draft.script_format} onChange={(e) => setDraft({ ...draft, script_format: e.target.value as FormatInput['script_format'] })} size="sm">{FORMAT_SCRIPTS.map((i) => <option key={i} value={i}>{i}</option>)}</Select>
        </label>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>Skips</legend>
          {SKIPPABLE_PHASES.map((p) => (
            <DiscSwitch key={p} compact hideState label={`Skip ${p}`} text={p} on={draft.skip_phases.includes(p)} onChange={() => toggleSkip(p)} />
          ))}
        </fieldset>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>Client must approve before leaving</legend>
          {GATEABLE_PHASES.map((p) => (
            <DiscSwitch key={p} compact hideState label={`Client approves leaving ${p}`} text={p} on={(draft.approval_gates ?? []).includes(p)} onChange={() => toggleGate(p)} />
          ))}
        </fieldset>
        <span style={{ ...label, flexDirection: 'row', alignItems: 'center' }}>
          <DiscSwitch compact hideState label="Has phases" text="Has phases (off: a notes-and-files space, every tool open)" on={draft.phased !== false} onChange={(next) => setDraft({ ...draft, phased: next })} />
        </span>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 10, width: '100%' }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>What this pack calls its phases (blank: the standard name) <Button type="button" variant="ghost" size="sm" onClick={() => setDraft({ ...draft, phase_labels: { ...CREATIVE_STAGE_WORDS } })}>Use Idea, Shape, Make, Finish, Share</Button></legend>
          {PHASES.map((ph) => (
            <label key={ph.id} style={label}>{ph.label}
              <Input size="sm" value={draft.phase_labels?.[ph.id]?.label ?? ''} maxLength={30} placeholder={ph.label} aria-label={`${ph.label} is called`}
                onChange={(e) => setDraft({ ...draft, phase_labels: { ...draft.phase_labels, [ph.id]: { label: e.target.value, abbr: '' } } })} style={{ width: 150 }} />
            </label>
          ))}
        </fieldset>
        <RolesField key={editing ?? 'new'} roles={draft.required_roles ?? []} onChange={(required_roles) => setDraft((d) => ({ ...d, required_roles }))} />
        <fieldset style={{ border: 'none', margin: 0, padding: 0, width: '100%' }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>Milestones that do not apply to this pack</legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 13 }}>
            {PACK_MILESTONES.map((m) => (
              <DiscSwitch key={m.id} compact hideState label={m.label} text={m.label} on={(draft.skip_milestones ?? []).includes(m.id)}
                onChange={() => setDraft({ ...draft, skip_milestones: (draft.skip_milestones ?? []).includes(m.id) ? (draft.skip_milestones ?? []).filter((x) => x !== m.id) : [...(draft.skip_milestones ?? []), m.id] })} />
            ))}
          </div>
        </fieldset>
        {rules ? (
          <FormatStagesEditor stages={draft.stages ?? []} formatName={draft.name} skipPhases={draft.skip_phases} skipMilestones={draft.skip_milestones ?? []} rules={rules} onChange={(stages) => { setStagesTouched(true); setDraft((d) => ({ ...d, stages })); }} />
        ) : (
          <p role={edits.error ? 'alert' : undefined} style={{ width: '100%', margin: 0, fontSize: 13, color: 'var(--fg-muted)' }}>{edits.error ? 'Could not load the milestone rules, so stages cannot be edited. Reload to try again.' : 'Loading the milestones…'}</p>
        )}
        <fieldset style={{ border: 'none', margin: 0, padding: 0, width: '100%' }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>The Studio layers this pack takes (a project can add a film pack as a companion to get the set tools){pickedTools.length > 0 ? '. Tools are chosen one by one below, so the layers do not decide them' : ''}</legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 13 }}>
            {PACK_LAYERS.map((l) => (
              <DiscSwitch key={l} compact hideState label={`Layer: ${l}`} text={LAYER_TEXT[l]} on={layers.includes(l)} disabled={l === 'core' || pickedTools.length > 0} onChange={() => toggleLayer(l)} />
            ))}
          </div>
        </fieldset>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 10, width: '100%' }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>What this pack calls the Studio’s sections (blank: the standard name)</legend>
          {STUDIO_SECTION_IDS.map((id) => (
            <label key={id} style={label}>{STUDIO_SECTION_LABELS[id]}
              <Input size="sm" value={draft.words?.sections?.[id] ?? ''} maxLength={30} placeholder={STUDIO_SECTION_LABELS[id]} aria-label={`The ${STUDIO_SECTION_LABELS[id]} section is called`}
                onChange={(e) => setSectionWord(id, e.target.value)} style={{ width: 120 }} />
            </label>
          ))}
        </fieldset>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, width: '100%' }}>
          <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>The tools it shows</legend>
          <DiscSwitch compact hideState label="Choose the tools one by one" text={pickedTools.length ? 'Chosen one by one (a tool from another layer can be borrowed)' : 'Every tool of its layers'} on={pickedTools.length > 0} onChange={chooseTools} />
          {pickedTools.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {STUDIO_SECTION_IDS.filter((id) => TOOLS.some((t) => t.section === id)).map((id) => (
                <div key={id} role="group" aria-label={`${STUDIO_SECTION_LABELS[id]} tools`} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 13, alignItems: 'center' }}>
                  <span style={{ minWidth: 70, color: 'var(--fg-muted)', fontSize: 12 }}>{STUDIO_SECTION_LABELS[id]}</span>
                  {TOOLS.filter((t) => t.section === id).map((t) => (
                    <DiscSwitch key={t.key} compact hideState label={`Show ${t.label}`} text={t.label} on={shapeShows(shapeNow, t.key)} onChange={() => toggleTool(t.key)} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </fieldset>
        <label style={{ ...label, width: '100%' }}>What this pack calls a tool (one per line, e.g. Schedule = Recording sessions)
          <Textarea value={toolWordsInput} rows={2} maxLength={4000} onChange={(e) => setToolWordsInput(e.target.value)} aria-label="Tool names" placeholder="Schedule = Recording sessions" />
        </label>
        <label style={{ ...label, width: '100%' }}>Kinds of thing a project in this pack keeps (one per line, e.g. Episode [production]: Number (number), Status (Idea | Booked | Aired), Air date (date), Notes (longtext); the square brackets say which departments answer it)
          <Textarea value={kindsInput ?? ''} rows={3} maxLength={4000} onChange={(e) => setKindsInput(e.target.value)} aria-label="Kinds" placeholder="Level: Par time (number), Boss (check), Notes (longtext)" />
        </label>
        <Button type="submit" disabled={busy}>{editing ? null : <Plus size={14} aria-hidden />} {busy ? 'Saving…' : editing ? 'Save changes' : 'Add format'}</Button>
        {editing && <Button type="button" onClick={cancelEdit}>Cancel</Button>}
      </form>

      {loaded.error ? (
        <p role="alert" style={{ color: 'var(--danger)' }}>Could not load the formats. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>
      ) : waiting ? (
        <SkeletonList label="Loading formats" rows={4} height={44} />
      ) : (
        <ul aria-label="Formats" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {formats.map((f) => (
            <li key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14 }}>
              <FormatIcon icon={f.icon} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14 }}>{f.name} <span style={{ color: 'var(--fg-muted)', fontSize: 12 }}>· {f.script_format}{f.rules.phased === false ? ' · no phases' : ''}{f.rules.skip_phases.length ? ` · skips ${f.rules.skip_phases.join(', ')}` : ''}{f.rules.skip_milestones.length ? ` · ${f.rules.skip_milestones.length} milestone${f.rules.skip_milestones.length === 1 ? '' : 's'} off` : ''}{f.rules.stages?.length ? ` · ${f.rules.stages.length} stage${f.rules.stages.length === 1 ? '' : 's'}` : ''}{f.rules.approval_gates?.length ? ` · client approves ${f.rules.approval_gates.join(', ')}` : ''}{f.shape && f.shape.layers.length < PACK_LAYERS.length ? ` · ${f.shape.layers.join(' + ')}` : ''}{f.shape?.tools.length ? ` · ${f.shape.tools.length} tools` : ''}</span></div>
                {f.blurb && <div style={{ fontSize: 13, color: 'var(--fg-muted)' }}>{f.blurb}</div>}
              </div>
              <Button type="button" aria-label={`Edit ${f.name}`} onClick={() => startEdit(f)} variant="ghost" size="sm" style={{ display: 'inline-flex' }}><Pencil size={14} aria-hidden /></Button>
              <Button type="button" variant="danger" size="sm" aria-label={`Remove ${f.name}`} onClick={() => void remove(f.name)}><Trash2 size={14} aria-hidden /> Remove</Button>
            </li>
          ))}
        </ul>
      )}
      <CatalogueFeed table="project_formats" label="Formats" />
    </>
  );
}

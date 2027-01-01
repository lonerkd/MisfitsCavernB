'use client';

import { Button } from '@/components/ui/Button';
import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { setViewAs, setViewAsRole, useViewAs, useViewAsRole, VIEW_AS_LABEL, type PreviewTier, type ViewAsMode } from '@/lib/os/viewAs';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { loadCrewRights, useRoleSentence } from '@/lib/roles/capabilities';
import { getProjectCrew, type CrewMember } from '@/lib/supabase/crew-management';
import { useToast } from '@/components/ui/Toast';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

const MODES: ViewAsMode[] = ['owner', 'crew', 'outsider'];

const NOTE: Record<ViewAsMode, string> = {
  owner: '',
  crew: '',
  outsider: 'Previewing as an outsider: someone with no link and no invite sees nothing of this project.',
};

/** The owner's switch: Me · Crew · Outsider. Shown only to the project's real owner. */
export function ViewAsSwitch({ projectId }: { projectId: string }) {
  const mode = useViewAs(projectId);
  return (
    <div role="group" aria-label="View this project as" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Eye size={14} aria-hidden style={{ color: 'var(--fg-muted)' }} />
      <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>View as</span>
      <SegmentedControl label="View as" layoutId={`view-as-${projectId}`} value={mode} onChange={(m) => setViewAs(projectId, m)}
        options={MODES.map((m) => ({ value: m, label: VIEW_AS_LABEL[m] }))} />
      {mode === 'crew' && <RolePicker projectId={projectId} />}
    </div>
  );
}

/** The project's confirmed crew, for naming one person to preview as; null while loading or when the read failed. */
function useConfirmedCrew(projectId: string): CrewMember[] | null {
  const [crew, setCrew] = useState<CrewMember[] | null>(null);
  useEffect(() => {
    let alive = true;
    getProjectCrew(projectId).then((rows) => { if (alive) setCrew(rows.filter((m) => m.status === 'confirmed')); }, () => { if (alive) setCrew(null); });
    return () => { alive = false; };
  }, [projectId]);
  return crew;
}

/**
 * While previewing as crew: one named person (their crafts, access and the overrides you gave them), or a craft and access of
 * your choosing. Changing the craft or the access by hand leaves the named person, since the preview is then no longer theirs.
 */
function RolePicker({ projectId }: { projectId: string }) {
  const role = useViewAsRole(projectId);
  const crew = useConfirmedCrew(projectId);
  const { toast } = useToast();
  const choosePerson = async (userId: string) => {
    if (!userId) { setViewAsRole(projectId, { craft: role.craft, tier: role.tier }); return; }
    const m = crew?.find((c) => c.user_id === userId);
    if (!m) return;
    try {
      const rights = await loadCrewRights(projectId);
      setViewAsRole(projectId, {
        craft: m.craft, tier: m.role,
        person: { userId, name: m.username ? `@${m.username}` : 'A crew member', crafts: rights.extraCrafts[userId] ?? [], overrides: rights.overrides[userId] ?? {} },
      });
    } catch {
      toast('Could not read their rights, so the preview stays as it was. Try again.', 'error');
    }
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {!!crew?.length && (
        <Select aria-label="Preview as a crew member" value={role.person?.userId ?? ''} onChange={(e) => { void choosePerson(e.target.value); }} size="sm">
          <option value="">Anyone in a craft</option>
          {crew.map((m) => <option key={m.user_id} value={m.user_id}>{m.username ? `@${m.username}` : 'A crew member'}{m.craft ? ` · ${m.craft}` : ''}</option>)}
        </Select>
      )}
      <CraftPicker label="Preview as craft" value={role.craft} onChange={(craft) => setViewAsRole(projectId, { craft, tier: role.tier })} placeholder="Any crew member" noneLabel="No craft" />
      <Select
        aria-label="Preview with access"
        value={role.tier}
        onChange={(e) => setViewAsRole(projectId, { craft: role.craft, tier: e.target.value as PreviewTier })}
        size="sm"
      >
        <option value="contributor">Crew access</option>
        <option value="lead">Lead access</option>
        <option value="viewer">View only</option>
      </Select>
    </span>
  );
}

/** The preview state and the way back, inline with the switch on the project page — shown only
 *  while previewing (owner, Nov 27, 2026: only when you need it, never a bar pinned to the top
 *  of every screen). The outsider screen keeps its own, as the way off a dead end. */
export function ViewAsBanner({ projectId }: { projectId: string }) {
  const mode = useViewAs(projectId);
  const role = useViewAsRole(projectId);
  const sentence = useRoleSentence(role.craft, role.tier);
  if (mode === 'owner') return null;
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '8px 12px', borderRadius: 12, background: 'color-mix(in srgb, var(--warn) 16%, transparent)', border: '1px solid color-mix(in srgb, var(--warn) 55%, var(--border))', color: 'var(--fg)', fontSize: 13 }}>
      <span>{mode === 'crew'
        ? role.person
          ? `Previewing as ${role.person.name}${role.craft ? ` (${role.craft})` : ''}: the screens show what they can see and do here, with the rights you gave them. It is only a view: anything you change is still done as you, never as them, and your real access has not changed.`
          : `Previewing as ${role.craft ?? 'a crew member'}: ${sentence ? `${sentence} ` : ''}The screens show what this role sees; your real access has not changed.`
        : NOTE[mode]}</span>
      <Button type="button" onClick={() => setViewAs(projectId, 'owner')} variant="ghost" size="sm">Back to me</Button>
    </div>
  );
}

/** What an outsider sees of a project: the same as a project that does not exist. */
export function OutsiderPreview({ projectId }: { projectId: string }) {
  return (
    <div style={{ minHeight: '60dvh', display: 'flex', flexDirection: 'column' }}>
      <ViewAsBanner projectId={projectId} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24, textAlign: 'center' }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>This page doesn’t exist.</h1>
        <p style={{ margin: 0, color: 'var(--fg-muted)', maxWidth: 44 + 'ch' }}>Check the link, or head back home. An outsider gets exactly this: no title, no crew, no files.</p>
      </div>
    </div>
  );
}

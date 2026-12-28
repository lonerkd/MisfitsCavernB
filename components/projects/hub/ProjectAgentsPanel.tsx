'use client';

// Project › Agents (BACKLOG 3.88 slice 10; build pack 10-13, 1.6): for the person who made the project, who may bring
// agents here (members' agents, only theirs, or none) and every agent granted onto it, each one removable. Off is
// immediate: an agent's next request is refused. Shown in the Project office behind the `agents` flag.

import React, { useCallback, useEffect, useState } from 'react';
import { useFlag } from '@/components/Flag';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { LoadingText } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import {
  lastUsedWords, projectAgents, refusalWords, setProjectPolicy, ungrantScope,
  type AgentPolicy, type ProjectAgent, type ProjectAgents,
} from '@/lib/agents/client';

const hint: React.CSSProperties = { fontSize: 12, color: 'var(--fg-dim)', lineHeight: 1.5, margin: 0 };
const POLICY_LABEL: Record<AgentPolicy, string> = { members: 'Members’ agents', owner: 'Only mine', off: 'Off' };
const POLICY_HINT: Record<AgentPolicy, string> = {
  members: 'Anyone on the project can give their own agent the scopes their role allows.',
  owner: 'Only your own agents work here. Everyone else’s stop on their next request.',
  off: 'Agents stop on their next request.',
};

/** The panel behind its flag. */
export function ProjectAgentsPanel({ projectId }: { projectId: string }) {
  const on = useFlag('agents');
  return on ? <ProjectAgentsBody projectId={projectId} /> : null;
}

export function ProjectAgentsBody({ projectId }: { projectId: string }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState<ProjectAgents | null | undefined>(undefined);
  const [now, setNow] = useState(() => new Date());
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    projectAgents(projectId).then((d) => { if (alive) { setData(d); setNow(new Date()); } }).catch(() => { if (alive) setData(null); });
    return () => { alive = false; };
  }, [projectId, attempt]);

  const reload = useCallback(async () => {
    try { const d = await projectAgents(projectId); setData(d); setNow(new Date()); }
    catch (e) { toast(refusalWords(e, 'Couldn’t refresh the agents on this project. Reload to try again.'), 'error'); }
  }, [projectId, toast]);

  const choose = async (policy: AgentPolicy) => {
    if (!data || busy || (policy === data.policy && !data.is_default)) return;
    const before = data;
    setBusy(true);
    setData({ ...data, policy, is_default: false });
    try {
      await setProjectPolicy(projectId, policy);
      toast(policy === 'off' ? 'Agents are off on this project.' : policy === 'owner' ? 'Only your agents work here now.' : 'Members’ agents work here now.', 'success');
      await reload();
    } catch (e) {
      setData(before);
      toast(refusalWords(e, 'Couldn’t change who may bring agents here.'), 'error');
    } finally { setBusy(false); }
  };

  const remove = async (a: ProjectAgent) => {
    const who = a.owner_username ? `${a.owner_username}’s ${a.name}` : a.name;
    if (!await confirm({ title: `Remove ${who}?`, message: 'It loses every scope it has on this project and stops on its next request here.', confirmLabel: 'Remove', danger: true })) return;
    setBusy(true);
    try {
      // One scope at a time: the route takes back one scope per call.
      for (const s of a.scopes) await ungrantScope(a.agent_id, projectId, s.scope);
      toast(`${who} is removed from this project.`, 'success');
    } catch (e) {
      toast(refusalWords(e, `Couldn’t remove ${who}. Some of its scopes may still be there.`), 'error');
    } finally {
      await reload();
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 12 }} aria-label="Agents on this project" role="region">
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Agents on this project</h3>
      {data === undefined && <p style={hint}><LoadingText label="Loading the agents on this project" /></p>}
      {data === null && (
        <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
          <p style={hint}>Couldn’t load the agents on this project.</p>
          <Button size="sm" variant="quiet" onClick={() => { setData(undefined); setAttempt((n) => n + 1); }}>Try again</Button>
        </div>
      )}
      {data && (
        <>
          <div style={{ display: 'grid', gap: 6 }}>
            <SegmentedControl label="Agents on this project" layoutId={`agents-policy-${projectId}`} value={data.policy} onChange={(v) => void choose(v)}
              options={(['members', 'owner', 'off'] as const).map((v) => ({ value: v, label: data.is_default && v === data.policy ? `${POLICY_LABEL[v]} (default)` : POLICY_LABEL[v] }))} />
            <p style={hint}>{POLICY_HINT[data.policy]}</p>
          </div>
          {data.items.length === 0 ? (
            <p style={hint}>No agents on this project yet. People add theirs in Settings, under Agents.</p>
          ) : (
            <ul aria-label="Agents on this project" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
              {data.items.map((a) => (
                <li key={a.agent_id} style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', opacity: a.live ? 1 : 0.6 }}>
                  <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{a.owner_username ?? 'Someone'} · {a.name}</span>
                    <span style={hint}>{a.scopes.map((s) => s.label).join(', ') || 'No scopes'}</span>
                    <span style={hint}>
                      {a.apply_modes.includes('direct') ? 'Applies directly' : 'Review first'} · {lastUsedWords(a.last_used_at, now)} · <strong style={{ fontWeight: 600, color: a.live ? 'var(--fg)' : 'var(--fg-dim)' }}>{a.live ? 'Live' : 'Not live'}</strong>
                    </span>
                  </div>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove(a)}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

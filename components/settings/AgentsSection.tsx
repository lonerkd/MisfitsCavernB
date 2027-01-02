'use client';

// Settings › Agents (BACKLOG 3.88 slice 10; build pack 10-13, 1.6): a person makes an agent (a token for Claude Code or a
// script), sees it once, grants it scopes project by project and revokes it. Loaded lazily by the settings page behind
// the `agents` flag, like Settings › Google.
//
// The token is shown once, in the dialog, and lives only in that dialog's state: closing it clears it. It is never in a
// toast, the address bar or a log line.

import React, { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bot, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { useFlag } from '@/components/Flag';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { LoadingText } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import {
  connectLine, createAgent, expiryWords, grantContext, grantScope, lastUsedWords, listAgents, myProjects, refusalWords,
  revokeAgent, scopeReason, ungrantScope,
  type Agent, type AgentGrant, type AgentKind, type AgentsList, type MyProject, type ScopeRow,
} from '@/lib/agents/client';

const hint: React.CSSProperties = { fontSize: 12, color: 'var(--fg-dim)', lineHeight: 1.5, margin: 0 };
const label: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--fg-muted)' };
const mono: React.CSSProperties = { fontFamily: 'var(--code)', fontSize: 12 };
const STATE_WORD = { live: 'Live', expired: 'Expired', revoked: 'Revoked' } as const;
const DAYS = ['7', '30', '90'] as const;

/** Settings › Agents behind its flag; `frame` is the page's own section around it. */
export function AgentsSection({ frame }: { frame: (body: ReactNode) => ReactNode }) {
  const on = useFlag('agents');
  return on ? <>{frame(<AgentsSettings />)}</> : null;
}

/** Copy to the clipboard; when the browser will not, select the text so it can be copied by hand. */
async function copyOrSelect(text: string, select: () => void, toast: (m: string, t?: 'success' | 'error' | 'info') => void, what: string) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    toast(`${what} copied.`, 'success');
  } catch {
    select();
    toast(`Couldn’t copy. The ${what.toLowerCase()} is selected, so copy it by hand.`, 'error');
  }
}

/** The one-time token dialog. Its parent holds the token only while this is open. */
function TokenDialog({ name, token, kind, onClose }: { name: string; token: string; kind: AgentKind; onClose: () => void }) {
  const { toast } = useToast();
  const field = useRef<HTMLInputElement>(null);
  const block = useRef<HTMLElement>(null);
  const line = useMemo(() => connectLine(typeof window === 'undefined' ? '' : window.location.origin, token, kind), [token, kind]);
  const selectBlock = () => {
    const el = block.current;
    const sel = typeof window === 'undefined' ? null : window.getSelection();
    if (!el || !sel) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
  };
  return (
    <Modal title="Your agent’s token" eyebrow={name} onClose={onClose} actions={<Button onClick={onClose}>Done</Button>}>
      <div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>This is the only time the token is shown.</p>
        <p style={hint}>Copy it now and keep it somewhere safe. If you lose it, revoke this agent and make another.</p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Input ref={field} readOnly value={token} aria-label="Token" size="sm" style={{ flex: 1, minWidth: 0 }} onFocus={(e) => e.currentTarget.select()} spellCheck={false} autoComplete="off" />
          <Button size="sm" variant="quiet" leftIcon={<Copy aria-hidden />} onClick={() => void copyOrSelect(token, () => field.current?.select(), toast, 'Token')}>Copy</Button>
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          <span style={label}>{kind === 'mcp' ? 'Connect Claude Code' : 'Try it from a script'}</span>
          <pre style={{ margin: 0, padding: 12, borderRadius: 'var(--r-sm)', background: 'var(--bg-3)', border: '1px solid var(--border)', overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            <code ref={block} style={mono}>{line}</code>
          </pre>
          <div><Button size="sm" variant="quiet" leftIcon={<Copy aria-hidden />} onClick={() => void copyOrSelect(line, selectBlock, toast, 'Line')}>Copy the line</Button></div>
        </div>
      </div>
    </Modal>
  );
}

/** Every agent the person has made, a form to make another, and each one's projects. */
export function AgentsSettings() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState<AgentsList | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AgentKind>('mcp');
  const [days, setDays] = useState<(typeof DAYS)[number]>('30');
  const [busy, setBusy] = useState(false);
  // The one place the token lives: cleared when the dialog closes.
  const [issued, setIssued] = useState<{ name: string; token: string; kind: AgentKind } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // When the list was read: the relative times are worded against it, not against each render.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let alive = true;
    listAgents().then((l) => { if (alive) { setList(l); setNow(new Date()); } }).catch(() => { if (alive) setList(null); });
    return () => { alive = false; };
  }, [attempt]);

  const reload = useCallback(async () => {
    try { const l = await listAgents(); setList(l); setNow(new Date()); }
    catch (e) { toast(refusalWords(e, 'Couldn’t refresh your agents. Reload to try again.'), 'error'); }
  }, [toast]);

  const create = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    try {
      const made = await createAgent({ name: n, kind, days: Number(days) });
      setIssued({ name: n, token: made.token, kind });
      setName('');
      await reload();
    } catch (e) {
      toast(refusalWords(e, 'Couldn’t make the agent. Try again.'), 'error');
    } finally { setBusy(false); }
  };

  const revoke = async (a: Agent) => {
    if (!await confirm({ title: `Revoke ${a.name}?`, message: 'Anything using its token stops working at once.', confirmLabel: 'Revoke', danger: true })) return;
    try {
      await revokeAgent(a.id);
      toast(`${a.name} is revoked.`, 'success');
      if (open === a.id) setOpen(null);
      await reload();
    } catch (e) { toast(refusalWords(e, `Couldn’t revoke ${a.name}. Try again.`), 'error'); }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <p style={hint}>An agent is a token that lets Claude Code or a script read and propose changes on the projects you choose, with the scopes you give it.</p>

      <form onSubmit={(e) => { e.preventDefault(); void create(); }} style={{ display: 'grid', gap: 12 }} aria-label="Make an agent">
        <Input label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <span style={label} aria-hidden>Used from</span>
            <SegmentedControl label="Used from" layoutId="agent-kind" value={kind} onChange={setKind}
              options={[{ value: 'mcp', label: 'MCP client' }, { value: 'api', label: 'Script' }]} />
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <span style={label} aria-hidden>Expires after</span>
            <SegmentedControl label="Expires after" layoutId="agent-days" value={days} onChange={setDays}
              options={DAYS.map((d) => ({ value: d, label: `${d} days` }))} />
          </div>
        </div>
        <div><Button type="submit" size="sm" leftIcon={<Bot aria-hidden />} disabled={!name.trim() || busy} isLoading={busy}>{busy ? 'Making the agent…' : 'Create agent'}</Button></div>
      </form>

      {list === undefined && <p style={hint}><LoadingText label="Loading your agents" /></p>}
      {list === null && (
        <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
          <p style={hint}>Couldn’t load your agents.</p>
          <Button size="sm" variant="quiet" onClick={() => { setList(undefined); setAttempt((n) => n + 1); }}>Try again</Button>
        </div>
      )}
      {list && list.items.length === 0 && <p style={hint}>No agents yet. Create one to connect Claude Code or a script.</p>}
      {list && list.items.length > 0 && (
        <ul aria-label="Your agents" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          {list.items.map((a) => (
            <li key={a.id} style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: 12, display: 'grid', gap: 10, opacity: a.state === 'live' ? 1 : 0.6 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{a.name}</span>
                  <span style={hint}>
                    <span style={mono}>{a.prefix}…</span> · {lastUsedWords(a.last_used_at, now)} · {expiryWords(a.expires_at, now)} · <strong style={{ fontWeight: 600, color: a.state === 'live' ? 'var(--fg)' : 'var(--fg-dim)' }}>{STATE_WORD[a.state]}</strong>
                  </span>
                </div>
                {a.state === 'live' && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button size="sm" variant="ghost" aria-expanded={open === a.id} leftIcon={open === a.id ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                      onClick={() => setOpen(open === a.id ? null : a.id)}>Projects</Button>
                    <Button size="sm" variant="danger" onClick={() => void revoke(a)}>Revoke</Button>
                  </div>
                )}
              </div>
              {a.state !== 'live' && a.grants.length > 0 && (
                <p style={hint}>Had {a.grants.length === 1 ? 'one scope' : `${a.grants.length} scopes`} on {new Set(a.grants.map((g) => g.project_id)).size === 1 ? 'one project' : `${new Set(a.grants.map((g) => g.project_id)).size} projects`}.</p>
              )}
              {open === a.id && a.state === 'live' && <AgentProjects agent={a} scopes={list.scopes} onChanged={reload} />}
            </li>
          ))}
        </ul>
      )}

      {issued && <TokenDialog name={issued.name} token={issued.token} kind={issued.kind} onClose={() => setIssued(null)} />}
    </div>
  );
}

/** Under an agent's row: the projects it may work on, one switch per scope, and a picker to add a project. */
function AgentProjects({ agent, scopes, onChanged }: { agent: Agent; scopes: ScopeRow[]; onChanged: () => Promise<void> }) {
  const [projects, setProjects] = useState<MyProject[] | null | undefined>(undefined);
  const [added, setAdded] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    myProjects().then((p) => { if (alive) setProjects(p); }).catch(() => { if (alive) setProjects(null); });
    return () => { alive = false; };
  }, []);

  const shown = useMemo(() => {
    const ids: string[] = [];
    for (const g of agent.grants) if (!ids.includes(g.project_id)) ids.push(g.project_id);
    for (const id of added) if (!ids.includes(id)) ids.push(id);
    return ids;
  }, [agent.grants, added]);
  const byId = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const addable = (projects ?? []).filter((p) => !shown.includes(p.id));

  return (
    <div style={{ display: 'grid', gap: 12, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
      {projects === undefined && <p style={hint}><LoadingText label="Loading your projects" /></p>}
      {projects === null && <p style={hint}>Couldn’t load your projects. Close and open this again to retry.</p>}
      {projects && (addable.length > 0 ? (
        <Select aria-label="Add a project" size="sm" value="" onChange={(e) => { const v = e.target.value; if (v) setAdded((a) => [...a, v]); }}>
          <option value="">Add a project</option>
          {addable.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </Select>
      ) : shown.length === 0 && <p style={hint}>You have no projects to add yet.</p>)}
      {shown.length === 0 && projects && addable.length > 0 && <p style={hint}>No projects yet. Add one to choose what this agent may do there.</p>}
      {shown.map((pid) => {
        const p = byId.get(pid);
        const title = p?.title ?? agent.grants.find((g) => g.project_id === pid)?.project_title ?? 'A project you can no longer open';
        return (
          <ProjectScopes key={pid} agent={agent} projectId={pid} title={title} created={p?.role === 'owner'}
            scopes={scopes} grants={agent.grants.filter((g) => g.project_id === pid)} onChanged={onChanged} />
        );
      })}
    </div>
  );
}

/** One project's scopes for one agent: a switch each, disabled with its reason where the person's own data says no. */
function ProjectScopes({ agent, projectId, title, created, scopes, grants, onChanged }: {
  agent: Agent; projectId: string; title: string; created: boolean; scopes: ScopeRow[]; grants: AgentGrant[]; onChanged: () => Promise<void>;
}) {
  const { toast } = useToast();
  const uid = useId();
  // undefined while loading; null when it could not be read (then the server's refusal is the reason, as a toast).
  const [ctx, setCtx] = useState<{ caps: ReadonlySet<string>; shapes: boolean } | null | undefined>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [direct, setDirect] = useState(() => grants.some((g) => g.apply_mode === 'direct'));
  useEffect(() => {
    let alive = true;
    grantContext(projectId).then((c) => { if (alive) setCtx(c); }).catch(() => { if (alive) setCtx(null); });
    return () => { alive = false; };
  }, [projectId]);
  const held = new Set(grants.map((g) => g.scope));

  const toggle = async (s: ScopeRow, next: boolean) => {
    setBusy(s.scope);
    try {
      if (next) await grantScope(agent.id, { project_id: projectId, scope: s.scope, ...(created ? { apply_mode: direct ? 'direct' : 'review' } : {}) });
      else await ungrantScope(agent.id, projectId, s.scope);
      await onChanged();
    } catch (e) {
      toast(refusalWords(e, `Couldn’t change what ${agent.name} may do on ${title}.`), 'error');
    } finally { setBusy(null); }
  };

  const setMode = async (next: boolean) => {
    setDirect(next);
    if (!grants.length) return;
    setBusy('apply');
    try {
      for (const g of grants) await grantScope(agent.id, { project_id: projectId, scope: g.scope, apply_mode: next ? 'direct' : 'review' });
      await onChanged();
    } catch (e) {
      setDirect(!next);
      toast(refusalWords(e, `Couldn’t change how ${agent.name}’s changes land on ${title}.`), 'error');
    } finally { setBusy(null); }
  };

  return (
    <section aria-label={title} style={{ display: 'grid', gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</h3>
      {created ? (
        <div style={{ display: 'grid', gap: 2 }}>
          <DiscSwitch compact on={direct} onChange={(v) => void setMode(v)} label={`Apply directly on ${title}`} text="Apply directly" disabled={busy !== null} hideState />
          <p style={hint}>{direct ? 'What it proposes here changes the project at once.' : 'Changes wait for your review.'}</p>
        </div>
      ) : <p style={hint}>Changes wait for review</p>}
      {ctx === undefined && <p style={hint}><LoadingText label="Checking what you can give here" /></p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 2 }}>
        {scopes.map((s) => {
          const on = held.has(s.scope);
          // A scope already given can always be taken back; one not given is disabled with its reason.
          const reason = on ? null : scopeReason(s, ctx ?? null);
          const reasonId = `${uid}-${s.scope}`;
          return (
            <li key={s.scope} style={{ display: 'grid', gap: 0 }}>
              <DiscSwitch compact on={on} onChange={(v) => void toggle(s, v)} label={s.label} text={s.label} hideState
                disabled={reason !== null || busy !== null || ctx === undefined} describedBy={reason ? reasonId : undefined} />
              {reason && <span id={reasonId} style={{ ...hint, paddingLeft: 40 }}>{reason}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

'use client';

// Your day (it was the Today page; now the first section of Community): the suite on the go. Not the desktop squeezed — what someone needs
// between places: the next days on set with their own call and the address a
// tap from maps, what's theirs to do (tick it off here), what's unread in the
// Lounge, what changed (updates), and a one-tap way into each project's
// script, Studio and schedule. Everything comes from what the suite already
// holds, so it's the same work the desk sees.

import { plain } from '@/lib/film/mentions';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Circle, UserPlus, BadgeCheck, Clapperboard, Clock, FileText, LayoutGrid, MapPin, MessageSquare, CalendarDays, CheckSquare, CloudSun, Search } from 'lucide-react';
import { RoleSentence } from '@/components/roles/RoleSentence';
import { ProjectBrainLine } from './ProjectBrainLine';
import { getMyRoles, loadCapabilityCatalog, describeRole } from '@/lib/roles/capabilities';
import { openableViews, toolkitFor } from '@/lib/roles/toolkit';
import { loadCrafts } from '@/lib/crafts/crafts';
import { PRODUCTION_VIEW_LABELS } from '@/lib/os/progress';
import { getMyInvitations, respondToInvitation, type CrewInvitation } from '@/lib/supabase/crew-management';
import { getMyScenes, getTodayWork, getOwnerData, getDirectorDay, getOwnerDirectionFacts, getLookDay, getUsernames, nameUnread, type TodaySheet, type TodayTask } from '@/lib/supabase/today';
import { orderRoleCards, roleCardLabels, type RoleCardLabel } from '@/lib/today/roles';
import { ownerRows, type OwnerData } from '@/lib/today/owner';
import { dayGlance, isDirectionCraft, ownerDirects, seesDayAtAGlance, type DayGlance } from '@/lib/today/director';
import { isLookCraft, lookDay, type LookDay } from '@/lib/today/looks';
import { updateTask } from '@/lib/supabase/project-hub';
import { useCurrentUser, useOSGate, useProject, mapStatusToPhase, PHASES, osAdoptSession } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { fetchNotifications, markRead, type Notification } from '@/lib/supabase/notifications';
import { getLoungeUnread, type LoungeUnread } from '@/lib/supabase/messages';
import { clock, dayLabel, daysUntil, dueLabel, greeting, localDay, mapsHref, nextShootDays, openTasks, urgency } from '@/lib/today/core';
import { readable } from '@/lib/util/color';
import { InstallHint } from '@/components/mobile/InstallHint';
import t from './yourDay.module.css';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { PillZone } from '@/components/island/PillZone';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { studioAddressHref } from '@/lib/os/studio-paths';

type Sheet = TodaySheet;
type Task = TodayTask;
interface Unread { key: string; label: string; href: string; count: number }

/** What needs the owner on one of their projects: unanswered crew, overdue tasks, the next shoot day, call sheets nobody has confirmed, spend over the plan. */
function OwnerFlags({ row, today, onMoney }: { row: import('@/lib/today/owner').OwnerRow; today: string; onMoney: () => void }) {
  const flags: { text: string; warn: boolean; href?: string; onClick?: () => void }[] = [];
  if (row.pendingCrew) flags.push({ text: `${row.pendingCrew} ${row.pendingCrew === 1 ? 'invite' : 'invites'} unanswered`, warn: true });
  if (row.overdueTasks) flags.push({ text: `${row.overdueTasks} ${row.overdueTasks === 1 ? 'task' : 'tasks'} overdue`, warn: true });
  if (row.next) flags.push({ text: `Day ${row.next.day} · ${dayLabel(row.next.date, today)}${row.next.issued ? '' : ' · call sheet not issued'}`, warn: !row.next.issued && row.needsYou });
  for (const u of row.unacked) flags.push({ text: `Day ${u.shoot_day} call sheet · ${u.waiting} of ${u.of} not acknowledged`, warn: true, href: `/call/${u.id}` });
  if (row.overBudget) flags.push({ text: 'Over budget · open Money', warn: true, onClick: onMoney });
  if (!flags.length) return null;
  return (
    <ul aria-label={`${row.title}: what needs you`} style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {flags.map((f) => {
        // Flags are words: plain text when they only inform, an underlined
        // verb-height link/button when they go somewhere (Run B part 3).
        const chip: React.CSSProperties = { fontSize: 12, color: f.warn ? 'var(--warn)' : 'var(--fg-muted)' };
        const tap: React.CSSProperties = { ...chip, display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 4px', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', textDecoration: 'underline', fontWeight: 600 };
        if (f.href) return <li key={f.text}><Link href={f.href} style={tap}>{f.text}</Link></li>;
        if (f.onClick) return <li key={f.text}><Button variant="bare" type="button" onClick={f.onClick} style={{ ...tap, fontFamily: 'inherit' }}>{f.text}</Button></li>;
        return <li key={f.text} style={chip}>{f.text}</li>;
      })}
    </ul>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <p className={t.empty} role="alert">
      Couldn’t load this. <Button type="button" variant="quiet" size="sm" onClick={onRetry}>Try again</Button>
    </p>
  );
}

export function YourDay() {
  const { isLoading, user } = useOSGate();
  const waiting = useLoadingHold(isLoading || !user);
  const userId = user?.id ?? null;
  const { user: profile } = useCurrentUser();
  const { projects, loading: projectsLoading, setActiveProject } = useProject();
  const router = useRouter();
  const { toast } = useToast();
  const today = localDay();
  const [loaded, setLoaded] = useState(false);
  // A failed read must not read as an empty day: each list says it could not load, with a way to try again.
  const [failed, setFailed] = useState(false);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [myCalls, setMyCalls] = useState<Record<string, string | null>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [unread, setUnread] = useState<Unread[]>([]);
  const [updates, setUpdates] = useState<Notification[]>([]);
  const [ownerData, setOwnerData] = useState<OwnerData | null>(null);
  const [invites, setInvites] = useState<CrewInvitation[]>([]);
  const [roles, setRoles] = useState<Array<{ project_id: string; craft: string | null; tier: string; text: string; tools: Array<{ label: string; view: string }>; label?: RoleCardLabel }>>([]);
  const [glances, setGlances] = useState<Array<{ project_id: string; glance: DayGlance }>>([]);
  const [lookDays, setLookDays] = useState<Array<{ project_id: string; day: LookDay }>>([]);
  const [answering, setAnswering] = useState<string | null>(null);
  const profileCraft = (profile as { role?: string | null } | null)?.role ?? null;

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const projectIds = useMemo(() => projects.map((p) => p.id), [projects]);
  const ownerById = useMemo(() => new Map(ownerRows(projects.filter((p) => p.creator_id === user?.id).map((p) => ({ id: p.id, title: p.title, phase: p.status })), ownerData ?? { pendingCrew: [], openTasks: [], sheets: [] }, today).map((r) => [r.id, r])), [projects, user?.id, ownerData, today]);

  // The scenes this person plays in (a performer's own work); a failure shows none, it is a nicety beside their calls.
  const [myScenes, setMyScenes] = useState<Awaited<ReturnType<typeof getMyScenes>>>([]);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    getMyScenes(userId, today).then((r) => { if (alive) setMyScenes(r); }, () => {});
    return () => { alive = false; };
  }, [userId, today]);

  // Gathers the day, then shows it in one go.
  const load = useCallback(() => {
    if (!userId) return Promise.resolve();
    return (async () => {
      const ownedIds = projects.filter((p) => p.creator_id === userId).map((p) => p.id);
      const [work, un, notes, owner, invs, myRoles] = await Promise.all([
        getTodayWork(userId, projectIds, today),
        getLoungeUnread().catch((): LoungeUnread => ({ channels: {}, people: {} })),
        fetchNotifications(userId, 8).catch(() => [] as Notification[]),
        // A failed read must not look like "nothing needs you": say so.
        getOwnerData(ownedIds, today).then((data) => {
          for (const name of data.failed ?? []) toast(`Could not load ${name}. Reload to try again.`, 'error');
          return data;
        }).catch((): OwnerData | null => { toast('Could not load your production alerts. Reload to try again.', 'error'); return null; }),
        // An open invitation is the one thing here someone is waiting on: if it does not load, say nothing rather than guess.
        getMyInvitations().catch((): CrewInvitation[] => []),
        // Your role on the projects you are crew on (not the ones you run): a nicety, so a failure shows none.
        (async () => {
          const crewOnProjects = projects.filter((p) => p.creator_id !== userId);
          const crewOn = crewOnProjects.map((p) => p.id);
          const [mine, catalog, crafts, usernames] = await Promise.all([
            getMyRoles(userId, crewOn), loadCapabilityCatalog(), loadCrafts(),
            getUsernames(crewOnProjects.map((p) => p.creator_id ?? '')),
          ]);
          const dept = new Map(crafts.map((c) => [c.name, c.department]));
          // Whose project each card is about, so a copy someone else runs under the same name is never read as their own.
          const labels = roleCardLabels(crewOn, projects, userId, usernames);
          return orderRoleCards(mine.map((r) => {
            const held = new Set(r.held);
            // Their craft's own working suite (only the tools they may open), not a fixed list: a gaffer and an accountant differ.
            const tools = openableViews(toolkitFor(r.craft, r.craft ? dept.get(r.craft) : null), held).slice(0, 6).map((v) => ({ label: PRODUCTION_VIEW_LABELS[v], view: v }));
            return { project_id: r.project_id, craft: r.craft, tier: r.tier, text: describeRole({ craft: r.craft, tier: r.tier, held, defs: catalog.defs }).text, tools, label: labels.get(r.project_id) };
          }), labels);
        })().catch(() => []),
      ]);

      // Name what's unread: channels by name (and project), people by username.
      // (Unread is a nicety: if the names don't load, it's left out.)
      const named = await nameUnread(un).catch(() => ({ channels: [], people: [] }));
      const rows: Unread[] = [
        ...named.channels.map((c) => ({
          key: c.id, count: un.channels[c.id], href: `/lounge?channel=${c.id}`,
          label: `#${c.name}${c.project_id && projectById.get(c.project_id) ? ` · ${projectById.get(c.project_id)!.title}` : ''}`,
        })),
        ...named.people.map((p) => ({ key: p.id, count: un.people[p.id], href: `/lounge?dm=${p.id}`, label: `@${p.username}` })),
      ].sort((a, b) => b.count - a.count);
      // The director's day at a glance: the productions this person directs (a Direction craft on the crew, or their own profile's
      // craft on a production they run). A nicety: a project that does not load shows no card.
      // An owner with no director on the crew and a dated call sheet is the one directing, whatever their profile says.
      const facts = await getOwnerDirectionFacts(ownedIds).catch(() => null);
      const directing = Array.from(new Set([
        ...myRoles.filter((r) => seesDayAtAGlance(r.craft)).map((r) => r.project_id),
        ...(isDirectionCraft(profileCraft) ? ownedIds : []),
        ...(facts ? ownerDirects(ownedIds, facts.dated, facts.crew) : []),
      ]));
      const glances = (await Promise.all(directing.map(async (id) => {
        const input = await getDirectorDay(id, today).catch(() => null);
        return input ? { project_id: id, glance: dayGlance(input) } : null;
      }))).filter((g): g is { project_id: string; glance: DayGlance } => !!g).sort((a, b) => (a.glance.date ?? '9') < (b.glance.date ?? '9') ? -1 : 1);
      // The looks person's day: the productions where they are on the wardrobe, hair or make-up crew.
      const dressing = Array.from(new Set(myRoles.filter((r) => isLookCraft(r.craft)).map((r) => r.project_id)));
      const lookDays = (await Promise.all(dressing.map(async (id) => {
        const input = await getLookDay(id, today).catch(() => null);
        return input ? { project_id: id, day: lookDay(input) } : null;
      }))).filter((g): g is { project_id: string; day: LookDay } => !!g).sort((a, b) => (a.day.date ?? '9') < (b.day.date ?? '9') ? -1 : 1);
      return { work, notes, rows, owner, invs, myRoles, glances, lookDays };
    })().then(({ work, notes, rows, owner, invs, myRoles, glances, lookDays }) => {
      setGlances(glances);
      setLookDays(lookDays);
      setOwnerData(owner);
      setInvites(invs);
      setRoles(myRoles);
      setSheets(work.sheets);
      setMyCalls(work.myCalls);
      setTasks(work.tasks);
      setUpdates(notes);
      setUnread(rows);
      setFailed(false);
      setLoaded(true);
    }, (e) => {
      console.error('Failed to load Today:', e);
      setFailed(true);
      setLoaded(true);
    });
  }, [userId, projects, projectIds, today, projectById, toast, profileCraft]);

  const lastLoad = useRef(0);
  useEffect(() => { lastLoad.current = Date.now(); void load(); }, [load]);
  useEffect(() => {
    // Coming back to the tab re-reads the day, but not within two minutes of the last read: each read pages every issued sheet,
    // shoot day, budget line and expense of the projects the person runs (free-tier egress).
    const again = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastLoad.current < 120_000) return;
      lastLoad.current = Date.now();
      void load();
    };
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [load]);

  const goTo = async (projectId: string, href: string) => {
    const p = projectById.get(projectId);
    if (p) await setActiveProject(p);
    router.push(href);
  };

  const complete = async (task: Task) => {
    setTasks((list) => list.filter((x) => x.id !== task.id));
    try { await updateTask(task.id, { completed: true }); }
    catch { setTasks((list) => [...list, task]); toast('Could not tick that off', 'error'); return; }
    toast('Done', 'success');
  };

  const answer = async (inv: CrewInvitation, accept: boolean) => {
    setAnswering(inv.project_id);
    try {
      await respondToInvitation(inv.project_id, accept);
    } catch (e) {
      console.error('Could not answer the invitation:', e);
      toast('Could not send your answer. Try again.', 'error');
      setAnswering(null);
      return;
    }
    setInvites((l) => l.filter((x) => x.project_id !== inv.project_id));
    setAnswering(null);
    toast(accept ? `You joined “${inv.title}”` : 'Invitation declined', 'success');
    // The project is now theirs to open: load the list again so it appears.
    if (accept && user) osAdoptSession({ id: user.id, email: (profile as { email?: string | null } | null)?.email ?? null });
  };

  const openUpdate = async (n: Notification) => {
    if (!n.read) {
      setUpdates((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      // The same handling as the bell: a refused save puts it back to unread and says so.
      void markRead(n.id).then((error) => {
        if (!error) return;
        setUpdates((l) => l.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
        toast('Could not mark that update as read.', 'error');
      });
    }
    if (n.link) router.push(n.link);
  };

  if (waiting || !user) return <div className={t.page}><SkeletonList label="Loading your day" rows={2} height={76} gap={16} /></div>;

  // Crew see the days that have been issued to them; the owner sees drafts too (marked).
  const days = nextShootDays(sheets.filter((d) => d.issued_at || projectById.get(d.project_id)?.creator_id === user.id), today, 3);
  const todo = openTasks(tasks, today).slice(0, 8);
  const now = new Date();
  const name = (profile as { username?: string } | null)?.username;

  return (
    <div className={t.page}>
      <header className={t.head}>
        <div>
          <p className={t.date}>{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h2 className={t.hello}>{greeting(now.getHours())}{name ? `, ${name}` : ''}</h2>
        </div>
        <Button variant="bare" type="button" className={t.search} onClick={() => window.dispatchEvent(new Event('mc-open-command-palette'))} aria-label="Search everything">
          <Search size={18} aria-hidden />
        </Button>
      </header>

      <InstallHint className={t.wide} />

      {invites.length > 0 && (
        <section className={`${t.card} ${t.wide}`} aria-labelledby="today-invites">
          <div className={t.cardHead}><h2 id="today-invites" className={t.cardTitle}><UserPlus size={14} aria-hidden /> Invitations</h2></div>
          {invites.map((inv) => (
            <PillZone key={inv.project_id} descriptor={{ module: 'home', title: inv.title, fields: [{ label: 'Invitation', value: inv.craft || 'Crew' }], actions: [
              { id: `accept-${inv.project_id}`, slot: 'create', label: 'Accept invitation', onClick: () => void answer(inv, true) },
              { id: `decline-${inv.project_id}`, slot: 'more', label: 'Decline', onClick: () => void answer(inv, false) },
            ] }}>
            <article className={`${t.day} ${t.dayOnly}`} aria-label={`Invitation to ${inv.title}`}>
              <div className={t.dayBody}>
                <h3 className={t.dayTitle}>{inv.title}</h3>
                <div className={t.facts}>
                  <span className={t.fact}>
                    {inv.invited_by_name ? `${inv.invited_by_name} invited you` : 'You were invited'}
                    {inv.craft ? ` as ${inv.craft}` : ''}
                    {` · ${inv.role === 'viewer' ? 'view only' : inv.role === 'lead' ? 'lead access' : 'crew access'}`}
                  </span>
                </div>
                <RoleSentence craft={inv.craft} tier={inv.role} label={`What you would be able to do on ${inv.title}`} />
                <div className={t.actions}>
                  <Button type="button" variant="primary" size="sm" disabled={answering === inv.project_id} onClick={() => void answer(inv, true)}>Accept</Button>
                  <Button type="button" variant="quiet" size="sm" disabled={answering === inv.project_id} onClick={() => void answer(inv, false)}>Decline</Button>
                </div>
              </div>
            </article>
            </PillZone>
          ))}
        </section>
      )}

      {roles.length > 0 && (
        <section className={`${t.card} ${t.wide}`} aria-labelledby="today-roles">
          <div className={t.cardHead}><h2 id="today-roles" className={t.cardTitle}><BadgeCheck size={14} aria-hidden /> Your role</h2></div>
          {roles.map((r) => (
            <article key={r.project_id} className={`${t.day} ${t.dayOnly}`} aria-label={`Your role on ${projectById.get(r.project_id)?.title ?? 'a project'}`}>
              <div className={t.dayBody}>
                <h3 className={t.dayTitle}>{projectById.get(r.project_id)?.title ?? 'A project'}</h3>
                {(r.label?.runBy || r.label?.sameNameAsYours) && (
                  <p className={t.empty} style={{ margin: '2px 0 0' }}>
                    {r.label.runBy ? `Run by ${r.label.runBy}` : 'Run by someone else'}
                    {r.label.sameNameAsYours ? ' · not your own project of this name' : ''}
                  </p>
                )}
                <p className={t.empty} style={{ margin: '4px 0 0' }}>{r.text}</p>
                {r.tools.length > 0 && (
                  <div className={t.actions}>
                    {r.tools.map((tool) => (
                      <Button key={tool.view} type="button" variant="quiet" size="sm" onClick={() => void goTo(r.project_id, studioAddressHref({ tab: 'production', view: tool.view }))}>{tool.label}</Button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {glances.length > 0 && (
        <section className={`${t.card} ${t.wide}`} aria-labelledby="today-director">
          <div className={t.cardHead}><h2 id="today-director" className={t.cardTitle}><Clapperboard size={14} aria-hidden /> The day at a glance</h2></div>
          {glances.map(({ project_id, glance: g }) => (
            <article key={project_id} className={`${t.day} ${t.dayOnly}`} aria-label={`${projectById.get(project_id)?.title ?? 'Project'}, day ${g.day} at a glance`}>
              <div className={t.dayBody}>
                <h3 className={t.dayTitle}>{projectById.get(project_id)?.title ?? 'A project'} · Day {g.day}{g.date ? ` · ${dayLabel(g.date, today)}` : ''}</h3>
                <div className={t.facts}>
                  <span className={t.fact}>{g.scenes.length} scene{g.scenes.length === 1 ? '' : 's'}</span>
                  <span className={t.fact}>{g.shots} shot{g.shots === 1 ? '' : 's'} planned</span>
                  {g.sheet?.general_call && <span className={t.fact}><Clock size={12} aria-hidden /> Crew call {clock(g.sheet.general_call)}</span>}
                  {g.sheet?.weather && <span className={t.fact}><CloudSun size={12} aria-hidden /> {g.sheet.weather}</span>}
                </div>
                {g.attention.length > 0
                  ? <ul aria-label="Needs you before the day">{g.attention.map((a) => <li key={a} className={t.draft}>{a}</li>)}</ul>
                  : <p className={t.empty}>Nothing needs you before this day.</p>}
                <ol aria-label="Scenes on this day">
                  {g.scenes.map((sc) => (
                    <li key={sc.id}>
                      <strong>{sc.scene_number}. {sc.title}</strong>
                      <span className={t.fact}> {[sc.location, sc.cast.join(', '), `${sc.shots} shot${sc.shots === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                      {sc.flags.length > 0 && <span className={t.draft}> {sc.flags.join(' · ')}</span>}
                    </li>
                  ))}
                </ol>
                <div className={t.actions}>
                  <Button type="button" variant="quiet" size="sm" onClick={() => void goTo(project_id, studioAddressHref({ tab: 'production', view: 'shots' }))}>Shot list</Button>
                  <Button type="button" variant="quiet" size="sm" onClick={() => void goTo(project_id, studioAddressHref({ tab: 'production', view: 'schedule' }))}>Schedule</Button>
                  {g.date === today && <Button href={`/direct/${project_id}`} variant="quiet" size="sm">Live day</Button>}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {lookDays.length > 0 && (
        <section className={`${t.card} ${t.wide}`} aria-labelledby="today-looks">
          <div className={t.cardHead}><h2 id="today-looks" className={t.cardTitle}><Clapperboard size={14} aria-hidden /> Looks for the next shoot day</h2></div>
          {lookDays.map(({ project_id, day: d }) => (
            <article key={project_id} className={`${t.day} ${t.dayOnly}`} aria-label={`${projectById.get(project_id)?.title ?? 'Project'}, day ${d.day} looks`}>
              <div className={t.dayBody}>
                <h3 className={t.dayTitle}>{projectById.get(project_id)?.title ?? 'A project'} · Day {d.day}{d.date ? ` · ${dayLabel(d.date, today)}` : ''}</h3>
                {d.attention.length > 0
                  ? <ul aria-label="Needs wardrobe and make-up before the day">{d.attention.map((a, k) => <li key={`${k}${a}`} className={t.draft}>{a}</li>)}</ul>
                  : <p className={t.empty}>Every look for this day is written down.</p>}
                <ol aria-label="Looks by scene">
                  {d.scenes.map((sc) => (
                    <li key={sc.id}>
                      <strong>{sc.scene_number}. {sc.title}</strong>
                      <span className={t.fact}> {sc.looks.map((l) => `${l.character}: ${l.look || '(no look noted)'}`).join(' · ') || 'No cast in this scene'}</span>
                    </li>
                  ))}
                </ol>
                <div className={t.actions}>
                  <Button type="button" variant="quiet" size="sm" onClick={() => void goTo(project_id, studioAddressHref({ tab: 'production', view: 'continuity' }))}>Continuity</Button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <section className={`${t.card} ${t.wide}`} aria-labelledby="today-set">
        <div className={t.cardHead}><h2 id="today-set" className={t.cardTitle}><Clapperboard size={14} aria-hidden /> On set</h2><Link className={t.btn} href="/call">All my calls</Link></div>
        {!loaded ? <SkeletonList label="Loading your shoot days" rows={2} height={34} gap={8} /> : days.length === 0 ? (
          failed ? <LoadFailed onRetry={() => void load()} /> : <p className={t.empty}>No shoot days coming up. When a call sheet has a date, it shows here — with your call and the way there.</p>
        ) : days.map((d) => {
          const p = projectById.get(d.project_id);
          const mine = myCalls[d.id];
          const isToday = daysUntil(d.shoot_date!, today) === 0;
          const schedule = studioAddressHref({ tab: 'production', view: 'schedule' });
          return (
            <PillZone key={d.id} descriptor={{ module: 'home', title: `${p?.title ?? 'A project'} · Day ${d.shoot_day}`, fields: [{ label: 'Call', value: clock(mine) ?? clock(d.general_call) ?? dayLabel(d.shoot_date!, today) }], actions: [
              ...(isToday ? [{ id: `onset-${d.id}`, slot: 'live' as const, label: '→ Open On Set', onClick: () => void goTo(d.project_id, studioAddressHref({ tab: 'production', view: 'onset' })) }] : []),
              { id: `callsheet-${d.id}`, slot: 'open', label: '→ Call sheet', onClick: () => { if (p?.creator_id === user.id) void goTo(d.project_id, schedule); else router.push(`/call/${d.id}`); } },
            ] }}>
            <article className={`${t.day} ${isToday ? t.dayNow : ''}`} aria-label={`${p?.title ?? 'Project'}, day ${d.shoot_day}, ${dayLabel(d.shoot_date!, today)}`}>
              <div className={t.when}>
                <span className={t.whenLabel}>{dayLabel(d.shoot_date!, today)}</span>
                <span className={t.whenTime}>{clock(mine) ?? clock(d.general_call) ?? '—'}</span>
                <span className={t.whenLabel}>{mine ? 'your call' : 'call'}</span>
              </div>
              <div className={t.dayBody}>
                <h3 className={t.dayTitle}>{p?.title ?? 'A project'} · Day {d.shoot_day}</h3>
                <div className={t.facts}>
                  {d.general_call && <span className={t.fact}><Clock size={12} aria-hidden /> Crew call {clock(d.general_call)}</span>}
                  {mine && <span className={`${t.fact} ${t.mine}`}>You: {clock(mine)}</span>}
                  {d.weather && <span className={t.fact}><CloudSun size={12} aria-hidden /> {d.weather}</span>}
                  {!d.issued_at && <span className={t.draft}>Not issued yet</span>}
                </div>
                <div className={t.actions}>
                  {d.location_address && (
                    <a className={t.btn} href={mapsHref(d.location_address)} target="_blank" rel="noopener noreferrer"><MapPin size={15} aria-hidden /> {d.location_address.length > 26 ? 'Directions' : d.location_address}</a>
                  )}
                  {isToday && <Button type="button" variant="primary" size="sm" onClick={() => void goTo(d.project_id, studioAddressHref({ tab: 'production', view: 'onset' }))}>Open On Set</Button>}
                  {p?.creator_id === user.id
                    ? <Button type="button" variant="quiet" size="sm" onClick={() => void goTo(d.project_id, schedule)}>Call sheet</Button>
                    : <Link className={t.btn} href={`/call/${d.id}`}>{mine ? 'My call' : 'Call sheet'}</Link>}
                </div>
              </div>
            </article>
            </PillZone>
          );
        })}
      </section>

      {myScenes.length > 0 && (
        <section className={t.card} aria-labelledby="today-scenes" data-testid="my-scenes">
          <div className={t.cardHead}><h2 id="today-scenes" className={t.cardTitle}><Clapperboard aria-hidden /> Your scenes</h2></div>
          {myScenes.map((m) => (
            <div key={m.project_id}>
              <h3 className={t.dayTitle}>{m.title}</h3>
              <ul className={t.tasks}>
                {m.work.scenes.map((sc) => (
                  <li key={sc.id}><span>{sc.label}</span> <span className={t.empty}>{sc.why}{sc.when ? ` · ${sc.when}` : ' · not scheduled yet'}</span></li>
                ))}
              </ul>
              {m.work.moreScenes > 0 && <p className={t.empty}>and {m.work.moreScenes} more</p>}
            </div>
          ))}
        </section>
      )}

      <section className={t.card} aria-labelledby="today-tasks">
        <div className={t.cardHead}><h2 id="today-tasks" className={t.cardTitle}><CheckSquare size={14} aria-hidden /> Yours to do</h2></div>
        {!loaded ? <SkeletonList label="Loading your tasks" rows={2} height={34} gap={8} /> : todo.length === 0 ? (
          failed ? <LoadFailed onRetry={() => void load()} /> : <p className={t.empty}>Nothing assigned to you. Tasks given to you on a project page land here.</p>
        ) : (
          <ul className={t.tasks}>
            {todo.map((task) => {
              const u = urgency(task.due_date, today);
              const p = projectById.get(task.project_id);
              return (
                <PillZone key={task.id} descriptor={{ module: 'home', title: plain(task.title), fields: [{ label: 'Task', value: [p?.title, dueLabel(task.due_date, today)].filter(Boolean).join(' · ') || 'Yours to do' }], actions: [
                  { id: `done-${task.id}`, slot: 'create', label: 'Mark done', onClick: () => void complete(task) },
                  { id: `open-task-${task.id}`, slot: 'open', label: '→ Open project', onClick: () => router.push(`/projects/${task.project_id}`) },
                ] }}>
                <li className={t.task}>
                  <IconButton size="lg" label={`Mark done: ${plain(task.title)}`} onClick={() => void complete(task)}><Circle size={20} aria-hidden /></IconButton>
                  <Link href={`/projects/${task.project_id}`} className={t.taskText}>
                    <span className={t.taskTitle}>{plain(task.title)}</span>
                    <span className={`${t.taskMeta} ${u === 'overdue' ? t.overdue : u === 'today' ? t.dueToday : ''}`}>
                      {[p?.title, dueLabel(task.due_date, today)].filter(Boolean).join(' · ')}
                    </span>
                  </Link>
                </li>
                </PillZone>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`${t.card} ${t.tall}`} aria-labelledby="today-lounge">
        <div className={t.cardHead}>
          <h2 id="today-lounge" className={t.cardTitle}><MessageSquare size={14} aria-hidden /> Lounge</h2>
          <Link href="/lounge" className={t.more}>Open</Link>
        </div>
        {!loaded ? <SkeletonList label="Loading Lounge unread" rows={2} height={34} gap={8} /> : unread.length === 0 ? (
          failed ? <LoadFailed onRetry={() => void load()} /> : <p className={t.empty}>You’re caught up.</p>
        ) : (
          <ul className={t.rows}>
            {unread.slice(0, 6).map((u) => (
              <PillZone key={u.key} descriptor={{ module: 'home', title: u.label, fields: [{ label: 'Unread', value: `${u.count}`, color: 'var(--ok)' }], actions: [{ id: `open-unread-${u.key}`, slot: 'people', label: '→ Open in Lounge', onClick: () => router.push(u.href) }] }}>
              <li><Link href={u.href} className={`${t.rowLink} ${t.unreadRow}`}>{u.label}<span className={t.count} aria-label={`${u.count} unread`}>{u.count}</span></Link></li>
              </PillZone>
            ))}
          </ul>
        )}
      </section>

      <section id="updates" className={t.card} aria-labelledby="today-updates">
        <div className={t.cardHead}><h2 id="today-updates" className={t.cardTitle}><Bell size={14} aria-hidden /> Updates</h2></div>
        {!loaded ? <SkeletonList label="Loading updates" rows={2} height={34} gap={8} /> : updates.length === 0 ? (
          failed ? <LoadFailed onRetry={() => void load()} /> : <p className={t.empty}>No updates yet — call sheets, applications, replies and mentions arrive here.</p>
        ) : (
          <ul className={t.rows}>
            {updates.map((n) => (
              <PillZone key={n.id} descriptor={{ module: 'home', title: n.title, fields: [{ label: 'Update', value: n.read ? 'Read' : 'New' }], actions: [{ id: `open-update-${n.id}`, slot: 'open', label: '→ Open update', onClick: () => void openUpdate(n) }] }}>
              <li>
                <Button variant="bare" type="button" className={t.rowLink} onClick={() => void openUpdate(n)}>
                  <span className={`${t.pip} ${n.read ? t.pipRead : ''}`} aria-label={n.read ? 'Read' : 'New'} />
                  <span className={t.note}><span className={t.noteTitle}>{n.title}</span>{n.body && <span className={t.noteBody}>{n.body}</span>}</span>
                </Button>
              </li>
              </PillZone>
            ))}
          </ul>
        )}
      </section>

      <section className={`${t.card} ${t.wide}`} aria-labelledby="today-projects">
        <div className={t.cardHead}>
          <h2 id="today-projects" className={t.cardTitle}><CalendarDays size={14} aria-hidden /> Your projects</h2>
          <Link href="/projects" className={t.more}>All</Link>
        </div>
        {projectsLoading && projects.length === 0 ? (
          <SkeletonList label="Loading your projects" rows={2} height={52} gap={10} />
        ) : projects.length === 0 ? (
          <p className={t.empty}>No projects yet. <Link href="/projects">Start one</Link> — it can begin as a single idea.</p>
        ) : (
          <div className={t.projects}>
            {projects.slice(0, 6).map((p) => {
              const phase = PHASES.find((x) => x.id === mapStatusToPhase(p.status));
              return (
                <div key={p.id} className={t.project}>
                  <Link href={`/projects/${p.id}`} className={t.projectHead}>
                    <span className={t.dot} style={{ background: p.accent_color || 'var(--accent)' }} aria-hidden />
                    <span style={{ minWidth: 0 }}>
                      <span className={t.projectTitle} style={{ display: 'block', color: readable(p.accent_color || '#e8431a') }}>{p.title}</span>
                      <span className={t.phase}>{phase?.label ?? p.status}</span>
                    </span>
                  </Link>
                  {/* The brain's one quiet line: only when this project needs something this viewer can act on. */}
                  <ProjectBrainLine projectId={p.id} isOwner={p.creator_id === user.id} ready={loaded} />
                  {ownerById.get(p.id) && <OwnerFlags row={ownerById.get(p.id)!} today={today} onMoney={() => void goTo(p.id, `/studio?project=${p.id}&tab=production&view=money`)} />}
                  <div className={t.jump}>
                    <Button variant="bare" type="button" className={t.jumpBtn} onClick={() => void goTo(p.id, '/editor')}><FileText size={17} aria-hidden /> Script</Button>
                    <Button variant="bare" type="button" className={t.jumpBtn} onClick={() => void goTo(p.id, '/studio')}><LayoutGrid size={17} aria-hidden /> Studio</Button>
                    <Button variant="bare" type="button" className={t.jumpBtn} onClick={() => void goTo(p.id, studioAddressHref({ tab: 'production', view: 'schedule' }))}><CalendarDays size={17} aria-hidden /> Schedule</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

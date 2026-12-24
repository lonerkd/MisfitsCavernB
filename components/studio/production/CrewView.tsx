'use client';

import { Button } from '@/components/ui/Button';
import React, { useEffect, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { PanelLoading } from '@/components/ui/Loading';
import Link from 'next/link';
import { Briefcase, UserPlus, Users } from 'lucide-react';
import { useOnlinePresence } from '@/lib/hooks/usePresence';
import { useToast } from '@/components/ui/Toast';
import { setCrewCraft } from '@/lib/supabase/crew-management';
import { loadCrewRights, type CrewRightsRows, type CrewTier } from '@/lib/roles/capabilities';
import { CrewRights } from '../CrewRights';
import { GrantRequestBar } from './GrantRequestBar';
import { useCanShape } from '@/lib/brief';
import { describeRange, localToday, upcoming, useProjectAvailability } from '@/lib/availability';
import { CrewMemberCard, RecruitModal } from '../CrewBoards';
import { CreditRequests } from '../CreditRequests';
import { useStudio } from '../StudioContext';
import { PrintButton } from '@/components/ui/PrintButton';
import { crewDoc } from '@/lib/studio/crew-print';
import { ToolHeader } from '../ToolHeader';
import { LinkedRecords, useLinkedRecordCounts } from './LinkedRecords';
import s from '../studio.module.css';

export type CrewRow = { id: string; user_id: string; role: string; craft?: string | null; status?: string | null; profiles?: { username?: string | null; avatar_url?: string | null } | null };

/** The crew: who is on the project, who's online, recruiting. Casting is in Cast (owner, 2026-12-05). */
import { BriefHints } from '@/components/brief/BriefHints';
import { useProgressContext } from '@/components/progress/LockedTool';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

export function CrewView({ crew, pending, onChanged }: { crew: CrewRow[]; /** Set while the crew has not been read: no counts and no empty state then. */ pending?: 'loading' | 'failed'; onChanged: () => void }) {
  const { project, userId, isOwner } = useStudio();
  const online = useOnlinePresence(userId);
  const { toast } = useToast();
  // The owner sees each person's other crafts and per-person rights; the database only shows them to the owner and the person.
  const [rights, setRights] = useState<CrewRightsRows>({ extraCrafts: {}, overrides: {} });
  const [rightsTick, setRightsTick] = useState(0);
  // A failed load hides the rights controls rather than showing everyone with none (which the owner could then "fix").
  const [rightsError, setRightsError] = useState<string | null>(null);
  useEffect(() => {
    if (!isOwner) return;
    let alive = true;
    loadCrewRights(project.id).then((r) => { if (alive) { setRights(r); setRightsError(null); } }).catch((e) => {
      if (alive) setRightsError((e as { message?: string } | null)?.message || 'The crew’s rights could not be loaded.');
    });
    return () => { alive = false; };
  }, [isOwner, project.id, rightsTick, crew.length]);
  const [recruiting, setRecruiting] = useState(false);
  const named = useLinkedRecordCounts('person_id');
  // Those who plan the production see when people are away (dates only).
  const canShape = useCanShape(project.id, isOwner);
  const signals = useProgressContext()?.signals;
  const openPosts = signals?.job_posts_open ?? 0;
  const candidates = signals?.casting_candidates ?? 0;
  const away = useProjectAvailability(project.id, canShape);
  const today = localToday();
  const awayText = (userId: string) => upcoming(away, userId, today).slice(0, 3).map((a) => describeRange(a.starts_on, a.ends_on)).join(' · ') || null;

  // The owner changes what someone does on the project; the database refuses anyone else.
  const changeCraft = async (m: CrewRow, craft: string | null) => {
    try {
      const who = m.profiles?.username || 'they';
      await setCrewCraft(project.id, m.user_id, craft, userId, (reason) => toast(`Saved, but ${who} wasn’t notified: ${reason}`, 'error'));
      toast(craft ? `${m.profiles?.username || 'They'} is now ${craft}` : 'Craft cleared', 'success');
      onChanged();
    } catch (e) {
      toast((e as { message?: string } | null)?.message || 'Could not change the craft', 'error');
    }
  };

  return (
    <div className={s.stack} style={{ gap: 32 }}>
      <div style={{ maxWidth: 760 }}>
        <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={['roles', 'night']} place="crew" isOwner={isOwner} style={{ marginBottom: 16 }} />
        <ToolHeader icon={<Users size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.crew} title="Crew" purpose="Who is on the project, their craft and when they are away. Casting a character is in Cast."
          stats={pending ? undefined : [{ label: crew.length === 1 ? 'person' : 'people', value: crew.length }]}
          next={!pending && crew.length === 0 ? { text: isOwner ? 'Recruit your first person, or post a role to Jobs.' : 'The project owner recruits crew.' } : null}
          actions={<>{crew.length > 0 && <PrintButton label="the crew list" build={() => crewDoc({
              project: project.title, accent: project.accent_color, logo: project.logo_url,
              crew: crew.map((m) => ({ name: m.profiles?.username || 'Unknown', role: m.craft || (m.role === 'lead' ? 'Lead' : 'Crew'), status: m.status ?? null, away: canShape ? awayText(m.user_id) : null })),
              generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
            })} />}{isOwner && <Button type="button" variant="quiet" size="sm" onClick={() => setRecruiting(true)}><UserPlus size={12} /> Recruit</Button>}</>} />
        {(openPosts > 0 || candidates > 0) && (
          <p className={s.hint} role="status">
            Staffing: {openPosts} open post{openPosts === 1 ? '' : 's'} · {candidates} candidate{candidates === 1 ? '' : 's'} in play.
          </p>
        )}
        <div style={{ height: 14 }} />
        {isOwner && <GrantRequestBar projectId={project.id} ownerId={userId} crew={crew} overrides={rights.overrides} onGranted={() => setRightsTick((t) => t + 1)} />}
        {isOwner && <CreditRequests projectId={project.id} ownerId={userId} onChanged={onChanged} />}
        {isOwner && rightsError && crew.length > 0 && (
          <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--warn)', margin: '0 0 12px' }}>
            Each person’s other crafts and rights didn’t load, so they are hidden for now. {rightsError}
            <Button variant="quiet" size="sm" onClick={() => setRightsTick((t) => t + 1)}>Try again</Button>
          </p>
        )}
        {named.failed && crew.length > 0 && <p className={s.hint} role="alert" style={{ color: 'var(--warn)' }}>Could not read the production records, so the records naming each person are not shown.</p>}
        {pending === 'loading' ? (
          <PanelLoading label="Loading the crew" minHeight={160} />
        ) : pending ? null : crew.length ? (
          <div className={s.stack} style={{ gap: 10 }}>
            {crew.map((m, i) => (
              <CrewMemberCard
                key={m.id}
                index={i}
                isOnline={online.has(m.user_id)}
                away={awayText(m.user_id)}
                member={{ name: m.profiles?.username || 'Unknown', role: m.craft || (m.role === 'lead' ? 'Lead' : 'Crew'), status: m.status, avatar: m.profiles?.avatar_url, userId: m.user_id }}
                craft={m.craft ?? null}
                onCraftChange={isOwner ? (c) => void changeCraft(m, c) : undefined}
                rights={isOwner && !rightsError ? (
                  <CrewRights
                    projectId={project.id} userId={m.user_id} name={m.profiles?.username || 'this person'} currentUserId={userId}
                    tier={(m.role as CrewTier) ?? 'contributor'} primaryCraft={m.craft ?? null}
                    extraCrafts={rights.extraCrafts[m.user_id] ?? []} overrides={rights.overrides[m.user_id] ?? {}}
                    onChanged={() => setRightsTick((n) => n + 1)} status={m.status}
                  />
                ) : undefined}
                records={<LinkedRecords name={m.profiles?.username || 'this person'} counts={named.byId.get(m.user_id)} />}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Users size={26} />} title="No crew yet" subtitle={isOwner ? 'Recruit people from the community, or post roles to Jobs.' : 'The project owner recruits crew.'}
            action={isOwner ? (
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button type="button" variant="primary" size="sm" onClick={() => setRecruiting(true)}><UserPlus size={12} /> Recruit</Button>
                <Link href="/jobs" className={s.btn}><Briefcase size={12} /> Post a role</Link>
              </div>
            ) : undefined} />
        )}
      </div>
      <RecruitModal isOpen={recruiting} onClose={() => setRecruiting(false)} projectId={project.id} onSuccess={onChanged} />
    </div>
  );
}

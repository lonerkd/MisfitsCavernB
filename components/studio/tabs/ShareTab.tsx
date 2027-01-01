'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Lock, Users, Link2 } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { refreshActiveProject } from '@/lib/os';
import { PROJECT_VISIBILITY, updateProjectVisibility, type ProjectVisibility } from '@/lib/supabase/projects';
import { studio, useSignedUrls, mediaSrc, type Media } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { CaseStudyConsent } from './CaseStudyConsent';
import { ReviewPanel } from './ReviewPanel';
import { DeliverablesPanel } from '@/components/ad/DeliverablesPanel';
import { BrandKitPanel } from '@/components/ad/BrandKitPanel';
import { Toggle, cx } from '../ui';
import { TabHeader } from '../TabHeader';
import { ToolGuidance } from '@/components/guides/ToolGuidance';
import { StudioBriefAsk } from '../StudioBriefAsk';
import { useProgressContext } from '@/components/progress/LockedTool';
import { promoAssets } from '@/lib/os/lifecycle';
import { MediaThumbVisual } from '../media/MediaThumb';
import s from '../studio.module.css';
import { PillZone } from '@/components/island/PillZone';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const ICON: Record<ProjectVisibility, React.ReactNode> = {
  private: <Lock size={14} />,
  team: <Users size={14} />,
  link: <Link2 size={14} />,
  public: <Globe size={14} />,
};

/**
 * Who can see the project, the link to send, and exactly what a viewer gets:
 * the title and logline, plus the library items the owner publishes, grouped
 * under the scenes they belong to. Notes are never shared.
 */
export function ShareTab() {
  const { project, isOwner, media, scenesByMedia, goTo } = useStudio();
  const { toast } = useToast();
  const [changing, setChanging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const visibility = (project.visibility ?? 'team') as ProjectVisibility;
  const linkLive = visibility === 'link' || visibility === 'public';
  const url = project.share_token && typeof window !== 'undefined' ? `${window.location.origin}/shared/${project.share_token}` : '';

  const published = media.rows.filter((m) => m.shared);
  const linkedUnpublished = media.rows.filter((m) => !m.shared && m.lifecycle !== 'archived' && (scenesByMedia.get(m.id)?.length ?? 0) > 0);
  const signed = useSignedUrls(media.rows.map((m) => (m.kind === 'image' || m.kind === 'video' ? m.storage_path : null)));
  const ordered = useMemo(() => [...media.rows].sort((a, b) => Number(b.shared) - Number(a.shared) || a.title.localeCompare(b.title)), [media.rows]);

  const setVisibility = async (v: ProjectVisibility) => {
    if (!isOwner || v === visibility || changing) return;
    setChanging(true);
    try {
      await updateProjectVisibility(project.id, v);
      await refreshActiveProject(project.id);
      toast(PROJECT_VISIBILITY.find((x) => x.id === v)?.hint ?? 'Updated', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change who can see this', 'error');
    } finally {
      setChanging(false);
    }
  };

  const setShared = async (items: Media[], shared: boolean) => {
    const ids = new Set(items.map((m) => m.id));
    setBusyIds((prev) => new Set([...Array.from(prev), ...Array.from(ids)]));
    let failed = 0;
    for (const m of items) {
      try { media.upsertLocal(await studio.updateMedia(m.id, { shared })); }
      catch { failed++; }
    }
    setBusyIds((prev) => new Set(Array.from(prev).filter((id) => !ids.has(id))));
    if (failed) toast(`${failed} item${failed === 1 ? '' : 's'} could not be updated`, 'error');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Could not copy — select the link and copy it manually.', 'error');
    }
  };

  return (
    <section aria-labelledby="share-title" className={s.stack} style={{ gap: 28 }}>
      <TabHeader
        id="share-title"
        title="Share"
        tool={{ icon: <Globe size={16} />, eyebrow: 'Studio', purpose: 'Who can see the project, its share link and the lookbook. The pitch lives in the Library.' }}
      />
      <StudioBriefAsk place="share" />
      <ToolGuidance tab="share" />

      <div className={s.panel}>
        <div className={s.panelTitle}>Who can see this project</div>
        <div className={s.options} role="radiogroup" aria-label="Project visibility">
          {PROJECT_VISIBILITY.map((v) => (
            <PillZone key={v.id} descriptor={{ module: 'studio', title: v.label, fields: [{ label: 'Visibility', value: visibility === v.id ? 'Current' : v.hint }], actions: isOwner && !changing && visibility !== v.id ? [
              { id: `set-visibility-${v.id}`, slot: 'share' as const, label: `Set visibility: ${v.label}`, onClick: () => void setVisibility(v.id) },
            ] : [] }}>
            <button
              type="button"
              role="radio"
              aria-checked={visibility === v.id}
              disabled={!isOwner || changing}
              className={cx(s.option, visibility === v.id && s.optionOn)}
              onClick={() => void setVisibility(v.id)}
            >
              <span className={s.optionName}>{ICON[v.id]} {v.label}</span>
              <span className={s.optionHint}>{v.hint}</span>
            </button>
            </PillZone>
          ))}
        </div>
        {!isOwner && <p className={s.hint} style={{ marginTop: 10 }}>Only the project owner can change this.</p>}
      </div>

      <ShareAssets />
      <CaseStudyConsent projectId={project.id} isOwner={isOwner} />

      <ReviewPanel />
      {(project.project_type === 'Advertising' || project.project_type === 'Copywriting') && (
        <>
          <DeliverablesPanel />
          <BrandKitPanel />
        </>
      )}

      <div className={s.panel}>
        <div className={s.panelTitle}>Share link</div>
        {linkLive && url ? (
          <div className={s.stack} style={{ gap: 10 }}>
            <PillZone descriptor={{ module: 'studio', title: 'Share link', fields: [{ label: 'Link', value: PROJECT_VISIBILITY.find((v) => v.id === visibility)?.label ?? visibility }], actions: [
              { id: 'copy-share-link', slot: 'share', label: 'Copy link', onClick: () => void copy() },
              { id: 'preview-share-link', slot: 'open', label: '→ Preview lookbook', onClick: () => window.open(url, '_blank', 'noopener,noreferrer') },
            ] }}>
            <div className={s.linkBox}>
              <label className={s.srOnly} htmlFor="share-url">Share link</label>
              <Input id="share-url" size="sm" style={{ flex: 1, minWidth: 0 }} readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="primary" size="sm" leftIcon={copied ? <Check aria-hidden /> : <Copy aria-hidden />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
              <a className={s.btn} href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> Preview</a>
            </div>
            </PillZone>
            <p className={s.hint}>Anyone holding this link sees the lookbook below. Switch to Team or Private and the link stops working immediately.</p>
          </div>
        ) : (
          <p className={s.hint}>The link is off. Choose “{PROJECT_VISIBILITY.find((v) => v.id === 'link')?.label}” or “Public” above to turn it on{isOwner ? '' : ' (owner only)'}.</p>
        )}
      </div>

      <div className={s.panel}>
        <div className={s.toolbar} style={{ marginBottom: 14 }}>
          <div className={s.panelTitle} style={{ marginBottom: 0 }}>
            In the lookbook · {published.length} of {media.rows.length}
          </div>
          {isOwner && linkedUnpublished.length > 0 && (
            <Button type="button" variant="quiet" size="sm" onClick={() => void setShared(linkedUnpublished, true)}>
              Include all {linkedUnpublished.length} scene reference{linkedUnpublished.length === 1 ? '' : 's'}
            </Button>
          )}
        </div>
        {media.rows.length === 0 ? (
          <EmptyState icon={<Globe size={24} />} title="Nothing to share yet" subtitle="Add references in the Library first."
            action={<Button type="button" variant="primary" size="sm" onClick={() => goTo('library')}>Open the Library</Button>} />
        ) : (
          <div className={s.stack} style={{ gap: 6 }}>
            {!isOwner && <p className={s.hint}>Only the project owner chooses what goes in the lookbook.</p>}
            {ordered.map((m) => {
              const n = scenesByMedia.get(m.id)?.length ?? 0;
              return (
                <PillZone key={m.id} descriptor={{ module: 'studio', title: m.title || 'Untitled', fields: [{ label: 'Lookbook', value: m.shared ? 'Included' : 'Not included', color: m.shared ? 'var(--ok)' : undefined }, { label: 'Scenes', value: n ? `${n} linked` : 'Not linked' }], toggles: isOwner && !busyIds.has(m.id) && m.lifecycle !== 'archived' ? [
                  { id: `lookbook-${m.id}`, label: 'In the lookbook', active: m.shared, onToggle: () => void setShared([m], !m.shared) },
                ] : [] }}>
                <div className={`${s.publishRow} ${s.publishRowThumb}`}>
                  <div className={s.publishThumb}><MediaThumbVisual media={m} src={mediaSrc(m, signed)} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div className={s.cardTitle}>{m.title || 'Untitled'}</div>
                    <div className={s.hint}>{n ? `Linked to ${n} scene${n === 1 ? '' : 's'}` : 'Not linked to a scene — appears under “More references”'}</div>
                  </div>
                  <Toggle on={m.shared} disabled={!isOwner || busyIds.has(m.id) || m.lifecycle === 'archived'} label={`Include ${m.title || 'item'} in the lookbook`} onChange={(next) => void setShared([m], next)} />
                </div>
                </PillZone>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/** Press kit and screener, once the finishing path has them done (Run D D4). */
function ShareAssets() {
  const signals = useProgressContext()?.signals;
  if (!signals) return null;
  const ready = promoAssets(signals).filter((a) => (a.key === 'press-kit' || a.key === 'screener') && a.state === 'done');
  if (!ready.length) return null;
  return (
    <div className={s.panel} role="group" aria-label="Press assets ready">
      <div className={s.panelTitle}>Ready to send</div>
      <div className={s.stack} style={{ gap: 6 }}>
        {ready.map((a) => (
          <div key={a.key} className={s.row} style={{ justifyContent: 'space-between' }}>
            <span>✓ {a.label}</span>
            <span className={s.hint}>done on the finishing path</span>
          </div>
        ))}
      </div>
      <p className={s.hint} style={{ marginTop: 8 }}>The press kit and screener live with the finishing deliverables in Post; send them with the share link above.</p>
    </div>
  );
}

'use client';

import { StageDot } from './StageDot';
import React from 'react';
import Link from 'next/link';
import { Archive, BookOpen, Briefcase, ClipboardList, Film, Globe, LayoutGrid, Lock, Video, type LucideIcon } from 'lucide-react';
import { FULL_SHAPE, sectionLabel, shapeShows, type PackShape, type SectionTool, type StudioSectionId } from '@/lib/os/studio-sections';
import { Button } from '@/components/ui/Button';
import { TabStrip } from '@/components/ui/TabStrip';
import { Breadcrumb, Crumb } from '@/components/ui/Breadcrumb';
import { cx } from './ui';
import { studioPath } from '@/lib/os/studio-paths';
import { PillZone } from '@/components/island/PillZone';
import page from '@/app/(suite)/studio/studio-page.module.css';

// The Studio's seven sections and the Office drawer (owner, 2026-12-12:
// "Ok on ur plan"). A wide screen shows them as a side rail with the open
// section's tools under it; a narrow one as the strip of sections at the top,
// with the tools in a row under it where the section has no row of its own.

/**
 * The open project's pack shape (creative core B): which layers and tools its format shows and what it calls them. The Studio
 * page provides it; the tabs' own tool rows read it so a hidden tool is hidden there too. Outside a Studio: today's whole Studio.
 */
export const PackShapeContext = React.createContext<PackShape>(FULL_SHAPE);
export const usePackShape = () => React.useContext(PackShapeContext);
/** Does the open project's pack show this tool (by its key, `lib/os/studio-sections.ts`)? */
export function useShowsTool(): (key: string) => boolean {
  const shape = usePackShape();
  return React.useCallback((key: string) => shapeShows(shape, key), [shape]);
}

export const SECTION_ICONS: Record<StudioSectionId, LucideIcon> = {
  home: LayoutGrid,
  write: BookOpen,
  library: Archive,
  prep: ClipboardList,
  shoot: Video,
  post: Film,
  release: Globe,
  office: Briefcase,
};

/** A section's icon, at the size the strip and the rail share. */
export function SectionIcon({ id }: { id: StudioSectionId }) {
  const Icon = SECTION_ICONS[id];
  return <Icon size={14} aria-hidden />;
}

/** Where a section or a tool is locked to a later phase: the phase it opens in. */
type LockOf<T> = (item: T) => { phaseLabel: string } | null;

const LockMark = ({ phase }: { phase: string }) => (
  <>
    <Lock size={12} aria-hidden style={{ opacity: 0.7 }} />
    <span className="sr-only">(opens in {phase})</span>
  </>
);

/**
 * A rail item's real address (3.75 item 3b): `/studio/<section>/<tool>?project=<id>`, so open-in-new-tab, copy-link and
 * middle-click work. A plain click still moves in place (no page load); a click with a modifier key is left to the browser.
 */
function railLink(href: string, go: () => void) {
  return {
    href,
    onClick: (e: React.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go();
    },
  } as unknown as React.ButtonHTMLAttributes<HTMLButtonElement>;
}
const withProject = (path: string, projectId?: string | null) => (projectId ? `${path}?project=${encodeURIComponent(projectId)}` : path);

/** The sections as a column of tabs: the rail's top. The Office drawer sits under a rule, apart from the six steps of the work. */
export function SectionRail({ sections, current, onSection, lockOf, tools, openTool, onTool, toolLockOf, stage, projectId }: {
  /** The open project, carried in each item's address. */
  projectId?: string | null;
  sections: readonly StudioSectionId[];
  current: StudioSectionId;
  onSection: (id: StudioSectionId) => void;
  lockOf: LockOf<StudioSectionId>;
  tools: readonly SectionTool[];
  openTool: SectionTool | null;
  onTool: (tool: SectionTool) => void;
  toolLockOf: LockOf<SectionTool>;
  /** The lifecycle band the work is in (§6.4): its section carries the marker + fraction. Home/Library/Office are places, never stages. */
  stage?: { section: StudioSectionId; label: string; done: number; total: number } | null;
}) {
  const shape = usePackShape();
  const L = (id: StudioSectionId) => sectionLabel(id, shape);
  const main = sections.filter((id) => id !== 'office');
  const office = sections.includes('office');
  const tab = (id: StudioSectionId) => {
    const lock = lockOf(id);
    return (
      <PillZone key={id} descriptor={{ module: 'studio', title: L(id), fields: [{ label: 'Section', value: current === id ? 'Open' : lock ? `Opens in ${lock.phaseLabel}` : 'Studio' }], actions: [{ id: `open-section-${id}`, slot: 'open', label: `→ Open ${L(id)}`, onClick: () => onSection(id) }] }}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        role="tab"
        aria-selected={current === id}
        className={cx(page.railItem, page.railSection, current === id && page.railItemOn)}
        title={L(id)}
        {...railLink(withProject(studioPath(id), projectId), () => onSection(id))}
      >
        <SectionIcon id={id} /> <span className={page.railLabel}>{L(id)}</span>
        {stage && stage.section === id && (
          <span className={page.railStage}><StageDot label={stage.label} done={stage.done} total={stage.total} /></span>
        )}
        {lock && <LockMark phase={lock.phaseLabel} />}
      </Button>
      </PillZone>
    );
  };
  // The open section's tools, under group names where the section has them (Prep: plan, places & people, departments).
  const groups: Array<{ name: string | undefined; tools: SectionTool[] }> = [];
  for (const t of tools) {
    const last = groups[groups.length - 1];
    if (last && last.name === t.group) last.tools.push(t); else groups.push({ name: t.group, tools: [t] });
  }
  const label = L(current);
  return (
    <aside className={page.rail}>
      <nav className={page.railNav} aria-label="Studio sections">
        <div role="tablist" aria-label="Studio sections" aria-orientation="vertical">
          {main.map(tab)}
          {office && <hr className={page.railRule} aria-hidden />}
          {office && tab('office')}
        </div>
      </nav>
      {tools.length > 0 && (
        <nav className={page.railNav} aria-label={`${label} tools`}>
          <p className={page.railHead} aria-hidden>{label}</p>
          {groups.map((g) => (
            <React.Fragment key={g.name ?? label}>
              {g.name && <p className={page.railGroup} aria-hidden>{g.name}</p>}
              <div role="tablist" aria-label={g.name ? `${label} · ${g.name}` : `${label} tools`} aria-orientation="vertical">
                {g.tools.map((t) => {
                  const on = openTool?.key === t.key;
                  const lock = toolLockOf(t);
                  return (
                    <PillZone key={t.key} descriptor={{ module: 'studio', title: t.label, fields: [{ label: label, value: on ? 'Open' : lock ? `Opens in ${lock.phaseLabel}` : 'Tool' }], actions: [{ id: `open-tool-${t.key}`, slot: 'open', label: `→ Open ${t.label}`, onClick: () => onTool(t) }] }}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      role="tab"
                      aria-selected={on}
                      className={cx(page.railItem, on && page.railItemOn)}
                      {...railLink(withProject(studioPath(current, t.key), projectId), () => onTool(t))}
                    >
                      {t.label}
                      {lock && <LockMark phase={lock.phaseLabel} />}
                    </Button>
                    </PillZone>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </nav>
      )}
    </aside>
  );
}

/**
 * On a narrow screen, the open section's tools in one row under the strip of
 * sections, for the sections whose own page has no row of tools (Prep, Shoot,
 * Office, Release). Write, the Library and Post keep their own rows.
 */
export function SectionToolStrip({ section, tools, openTool, onTool, projectId }: {
  projectId?: string | null;
  section: StudioSectionId;
  tools: readonly SectionTool[];
  openTool: SectionTool | null;
  onTool: (tool: SectionTool) => void;
}) {
  const shape = usePackShape();
  if (!(section === 'prep' || section === 'shoot' || section === 'office' || section === 'release') || tools.length < 2) return null;
  return (
    <div className={page.toolStrip}>
      <TabStrip
        label={`${sectionLabel(section, shape)} tools`}
        value={openTool?.key ?? ''}
        onChange={(key) => { const t = tools.find((x) => x.key === key); if (t) onTool(t); }}
        options={tools.map((t) => ({ value: t.key, label: t.label, href: withProject(studioPath(section, t.key), projectId) }))}
      />
    </div>
  );
}

/**
 * Studio › Project › Section › Tool: where you are, and a way back to the section's start. The project's name is in every
 * section (the walkthrough of 2026-12-19 found nothing outside Home said which project was open); it links to the project page.
 */
export function StudioBreadcrumb({ section, tool, onSection, project }: {
  section: StudioSectionId;
  tool: SectionTool | null;
  onSection: (id: StudioSectionId) => void;
  project?: { id: string; title: string } | null;
}) {
  const word = sectionLabel(section, usePackShape());
  const name = project?.title?.trim() || 'Untitled project';
  return (
    <Breadcrumb>
      <Crumb>Studio</Crumb>
      {project && (
        <Crumb truncate>
          <Link href={`/projects/${project.id}`} title={name}>{name}</Link>
        </Crumb>
      )}
      <Crumb current={!tool}>
        {tool ? <Link {...(railLink(withProject(studioPath(section), project?.id), () => onSection(section)) as unknown as React.ComponentProps<typeof Link>)}>{word}</Link> : word}
      </Crumb>
      {tool && <Crumb current>{tool.label}</Crumb>}
    </Breadcrumb>
  );
}

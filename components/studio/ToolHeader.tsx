'use client';

import React, { createContext, useContext } from 'react';
import { Search } from 'lucide-react';
import { usePresence } from '@/lib/os/PresenceContext';
import { useCurrentUser } from '@/lib/os';
import { hereLine, othersInTool } from '@/lib/studio/tool-presence';
import { ToolHereContext, useToolFind } from './toolFind';
import h from './toolHeader.module.css';
import { ProgressBar } from '@/components/ui/ProgressBar';

/** Actions a parent supplies to the header of whatever tool it is showing (the Production tab's Print / CSV for a record tool), so the tool need not know. */
export const ToolActionsContext = createContext<React.ReactNode>(null);

/** True inside a tab that already opened with its own header (Story, Post): a tool's header there is the second level, so it renders smaller and as an h3, never a second header of the same weight (owner, Dec 12). */
export const UnderTabHeaderContext = createContext(false);

/** The tool name the page's own header already shows (Production's one header: where you are and which tool). A nested
 * tool header with that same title keeps its heading for screen readers only, so the name is on screen once (owner, Dec 28:
 * "we dont need three different things all taking up huge screen real estate"). */
export const ShownToolTitleContext = createContext<string | null>(null);

export interface ToolHeaderProps {
  icon?: React.ReactNode;
  /** The heading's id (for aria-labelledby) and level; a tab's title is an h2, a tool inside a tab an h3. */
  id?: string;
  as?: 'h2' | 'h3';
  /** The group it lives in ("Money", "Pre-production"). */
  eyebrow?: string;
  title: string;
  /** What the tool is for, in one line. */
  purpose?: React.ReactNode;
  /** Live counts in one line ("3 of 8 ready · 2 pending"). */
  summary?: React.ReactNode;
  /** @deprecated Ignored: the Studio has one accent, the theme's Studio colour (owner, Dec 12). Kept so callers need not change at once. */
  accent?: string | null;
  /** How far along the tool's data is. Shown as a bar and "n of m". */
  progress?: { value: number; of: number; label?: string } | null;
  stats?: Array<{ label: string; value: string | number }>;
  /** What to do next when the tool's data is incomplete (the project page's hint voice). Omit when there is nothing to do. */
  next?: { text: string; action?: React.ReactNode } | null;
  /** Print / CSV / Share, in one row. */
  actions?: React.ReactNode;
}

/** The one header every Studio tool opens with: what it is, where it stands, what is next, and its actions. Flat type over a hairline, in the Studio's one accent. */
export function ToolHeader({ icon, id, as = 'h3', eyebrow, title, purpose, summary, progress, stats, next, actions }: ToolHeaderProps) {
  const nested = useContext(UnderTabHeaderContext);
  const Heading = nested ? 'h3' : as;
  const shownTitle = useContext(ShownToolTitleContext);
  const titleShownAbove = nested && shownTitle != null && shownTitle === title;
  const extra = useContext(ToolActionsContext);
  const find = useToolFind();
  const tool = useContext(ToolHereContext);
  const { onlineUsers } = usePresence();
  const { user } = useCurrentUser();
  const others = tool ? othersInTool(onlineUsers, tool, user?.id) : [];
  const here = hereLine(others);
  const pct = progress && progress.of > 0 ? Math.min(100, Math.round((progress.value / progress.of) * 100)) : null;
  return (
    <header className={nested ? `${h.head} ${h.nested}` : h.head}>
      <div className={h.top}>
        {icon && !nested && <span className={h.icon} aria-hidden>{icon}</span>}
        <div className={h.text}>
          {eyebrow && !nested && <div className={h.eyebrow}>{eyebrow}</div>}
          <Heading id={id} className={titleShownAbove ? 'sr-only' : h.title}>{title}</Heading>
          {purpose && <p className={h.purpose}>{purpose}</p>}
          {summary != null && <div className={h.summary}>{summary}</div>}
        </div>
        {(actions || extra) && <div className={h.actions}>{actions}{extra}</div>}
      </div>
      {(find?.searchable || here) && (
        <div className={h.tools}>
          {find?.searchable && (
            <label className={h.find}>
              <Search size={12} aria-hidden />
              <input type="search" aria-label="Search this tool" placeholder="Search this tool" value={find.q} onChange={(e) => find.setQ(e.target.value)} />
              {find.q.trim() && find.counts && <span className={h.findCount} role="status">{find.counts.shown} of {find.counts.total}</span>}
            </label>
          )}
          {here && (
            <span className={h.here} role="status">
              <span className={h.dots} aria-hidden>{others.slice(0, 4).map((o) => <span key={o.userId} className={h.dot} style={{ background: o.color }} />)}</span>
              {here}
            </span>
          )}
        </div>
      )}
      {(stats?.length || progress) && (
        <div className={h.stats}>
          {progress && (
            <span className={h.stat}>
              <span className={h.statValue}>{progress.value} of {progress.of}</span>
              <span className={h.statLabel}>{progress.label ?? 'done'}</span>
            </span>
          )}
          {stats?.map((s) => (
            <span key={s.label} className={h.stat}><span className={h.statValue}>{s.value}</span><span className={h.statLabel}>{s.label}</span></span>
          ))}
        </div>
      )}
      {pct !== null && progress && (
        <ProgressBar value={progress.value} max={progress.of} label={`${title} progress`} tone="phase" />
      )}
      {next && (
        <div className={h.next}>
          <span className={h.nextTag}>Next</span>
          <span>{next.text}</span>
          {next.action}
        </div>
      )}
    </header>
  );
}

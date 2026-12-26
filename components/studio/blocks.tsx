'use client';

import React, { useId } from 'react';
import s from './studio.module.css';
import b from './blocks.module.css';
import { Button } from '@/components/ui/Button';

// Three of the Studio's eight shared blocks (3.75 item 6), the ones the record tools repeat by hand: a titled Section,
// a RecordList of RecordCards, and an InlineAdd form. ToolHeader and EmptyState are the other two that exist; the rest
// (StatStrip, ListRow, SideSheet) arrive with the tools that need them. Same classes the tools already used, so the look
// does not move; what changes is that there is one place to change it.

/** A titled group inside a tool (pass `id` when a spec or a link names the heading): a labelled region with a small heading (icon, title, a quiet aside), its content below. */
export function Section({ id: given, icon, title, aside, children }: { id?: string; icon?: React.ReactNode; title: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode }) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <section aria-labelledby={id} className={s.stack} style={{ gap: 12 }}>
      <h3 id={id} className={s.panelTitle} style={{ marginBottom: 0 }}>{icon} {title}{aside && <> <span className={s.hint}>{aside}</span></>}</h3>
      {children}
    </section>
  );
}

/** The list a tool's records sit in. */
export function RecordList({ children }: { children: React.ReactNode }) {
  return <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>{children}</ul>;
}

/**
 * One record as a row: what it is (with a quiet line under it), then what sits at its end (amount, status, a control).
 * It forwards its ref and any li props, because a PillZone wraps it and needs the real element's handlers.
 * `below` is what opens under the row inside the same card (a record's editor, its signature status).
 */
export const RecordCard = React.forwardRef<HTMLLIElement, { title: React.ReactNode; meta?: React.ReactNode; gap?: number; below?: React.ReactNode } & Omit<React.LiHTMLAttributes<HTMLLIElement>, 'title'>>(
  function RecordCard({ title, meta, children, below, gap = 12, style, ...rest }, ref) {
    const row: React.CSSProperties = { padding: '10px 12px', display: 'flex', alignItems: 'center', gap, flexWrap: 'wrap' };
    const content = <>
      <span style={{ flex: '1 1 220px', minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13 }}>{title}</span>
        {meta && <span className={s.hint}>{meta}</span>}
      </span>
      {children}
    </>;
    return (
      <li ref={ref} {...rest} className={[s.panel, rest.className].filter(Boolean).join(' ')} style={{ ...(below === undefined ? row : { padding: 0 }), ...style }}>
        {below === undefined ? content : <><div style={row}>{content}</div>{below}</>}
      </li>
    );
  },
);

/** The add-a-record form that sits above a list: fields in a flowing row, one primary button (pass it as a child). */
export function InlineAdd({ onSubmit, label, children }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void; label?: string; children: React.ReactNode }) {
  return (
    <form onSubmit={onSubmit} aria-label={label} className={s.panel} style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, alignItems: 'end' }}>
      {children}
    </form>
  );
}

/** A row of totals: a figure over a small caption, in the same boxes every tool's top strip used by hand. Pass `null`/`false` items to leave one out. */
export function StatStrip({ items }: { items: Array<{ value: React.ReactNode; label: React.ReactNode } | null | false | undefined> }) {
  return (
    <div className={b.stats}>
      {items.map((it, i) => it ? (
        <div key={i} className={b.stat}><div className={b.statValue}>{it.value}</div><div className={b.statLabel}>{it.label}</div></div>
      ) : null)}
    </div>
  );
}

/**
 * One selectable row in a dense list: a marker at the start, a title with a quiet line under it, a figure at the end.
 * It is a button that says whether its detail is open (`aria-expanded`); `selected` tints it.
 */
export function ListRow({ lead, title, sub, end, selected, onClick }: { lead?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; end?: React.ReactNode; selected?: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" className={[b.listRow, selected && b.listRowOn].filter(Boolean).join(' ')} aria-expanded={!!selected} data-longlist-row onClick={onClick}>
      {lead ?? <span aria-hidden />}
      <span style={{ minWidth: 0 }}>
        <span className={b.listRowTitle}>{title}</span>
        {sub && <span className={b.listRowSub}>{sub}</span>}
      </span>
      {end != null && <span className={b.listRowEnd}>{end}</span>}
    </Button>
  );
}

/** The detail beside a list: a named complementary region that stays in view while the list scrolls. */
export function SideSheet({ label, children }: { label: string; children: React.ReactNode }) {
  return <aside aria-label={label} className={b.sideSheet}>{children}</aside>;
}

'use client';

import type { CSSProperties, ReactNode } from 'react';
import { readable } from '@/lib/util/color';
import { craftColor } from '@/components/jobs/craftColor';
import type { Craft } from '@/lib/crafts/crafts';
import type { JobRateType } from '@/lib/supabase/jobs';
import { useEdgeFades } from '@/components/ui/fades';

/**
 * The jobs board's filter: the crafts that have postings, then the rate shapes that have postings. A rail beside
 * the list on a desk; on a phone (`.mc-jobs-filter` in globals.css) one slim, scrolling row of filter rows over the list.
 * Its buttons are direct children of the rail, which is what that CSS relies on.
 */
const MONO: CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' };
const HEADING: CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', textTransform: 'var(--caps)' };

function FilterRow({ active, tint, textTint, count, onClick, children, spaced }: {
  active: boolean; tint?: string; textTint?: string; count?: number | string; onClick: () => void; children: ReactNode; spaced?: boolean;
}) {
  const hover = (on: boolean) => (e: React.MouseEvent<HTMLElement>) => { if (!active) e.currentTarget.style.color = on ? 'rgba(var(--fg-rgb), 0.7)' : 'var(--fg-dim)'; };
  return (
    <button
      type="button" aria-pressed={active} onClick={onClick}
      style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '8px 10px', borderRadius: 8,
        background: active ? (tint ?? 'rgba(var(--ink-rgb), 0.06)') : 'transparent', border: 'none', cursor: 'pointer',
        marginBottom: spaced ? 4 : 2, color: active ? (textTint ?? 'var(--fg)') : 'var(--fg-dim)', textAlign: 'left',
        transition: 'background 0.2s, color 0.2s', ...MONO,
      }}
      onMouseEnter={hover(true)} onMouseLeave={hover(false)}
    >
      {children}
      {count !== undefined && count !== '' && <span style={{ fontSize: 11, color: active ? (textTint ?? 'var(--fg-dim)') : 'var(--fg-dim)' }}>{count}</span>}
    </button>
  );
}

const Dot = ({ on, color }: { on: boolean; color: string }) => (
  <span aria-hidden style={{ width: 5, height: 5, borderRadius: '50%', background: on ? color : 'var(--fg-dim)', flexShrink: 0, boxShadow: on ? `0 0 6px ${color}` : 'none' }} />
);

export function JobsFilter({ loading, total, roles, roleCounts, craftByName, roleFilter, onRole, rateTypes, rateCounts, rateFilter, onRate }: {
  loading: boolean; total: number;
  roles: string[]; roleCounts: Record<string, number>; craftByName: Map<string, Craft>; roleFilter: string; onRole: (r: string) => void;
  rateTypes: { value: JobRateType; label: string }[]; rateCounts: Record<JobRateType, number>; rateFilter: '' | JobRateType; onRate: (r: '' | JobRateType) => void;
}) {
  // On a phone this rail is a sideways row: the edge fade says more filters hide past the edge.
  const { ref: fadeRef, left: fadeLeft, right: fadeRight } = useEdgeFades<HTMLDivElement>();
  return (
    <div
      ref={fadeRef} data-more-left={fadeLeft || undefined} data-more-right={fadeRight || undefined}
      className="mc-jobs-filter mc-edge-fade" role="group" aria-label="Filter jobs"
      style={{ width: 220, flexShrink: 0, borderRight: '1px solid rgba(var(--ink-rgb), 0.04)', padding: '32px 20px', position: 'sticky', top: 12, height: 'calc(100dvh - 58px)', overflowY: 'auto', background: 'var(--surface-2)' }}
    >
      <div className="mc-hide-phone" style={{ ...HEADING, marginBottom: 16 }}>Role</div>
      <FilterRow spaced active={!roleFilter} count={loading ? '' : total} onClick={() => onRole('')}>All Roles</FilterRow>
      {roles.map((r) => {
        const active = roleFilter === r;
        const color = craftColor(craftByName, r);
        return (
          <FilterRow key={r} active={active} tint={`${color}12`} textTint={readable(color)} count={roleCounts[r] ?? 0} onClick={() => onRole(active ? '' : r)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Dot on={active} color={color} />{r}</span>
          </FilterRow>
        );
      })}

      {rateTypes.length > 1 && (
        <>
          <div className="mc-hide-phone" style={{ ...HEADING, margin: '24px 0 16px' }}>Rate</div>
          <span className="mc-jobs-filter-sep" aria-hidden />
          <FilterRow spaced active={!rateFilter} count={loading ? '' : total} onClick={() => onRate('')}>All Rates</FilterRow>
          {rateTypes.map((o) => {
            const active = rateFilter === o.value;
            return (
              <FilterRow key={o.value} active={active} tint="rgba(var(--violet-rgb), 0.08)" textTint="var(--jobs-text)" count={rateCounts[o.value]} onClick={() => onRate(active ? '' : o.value)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Dot on={active} color="var(--jobs-color)" />{o.label}</span>
              </FilterRow>
            );
          })}
        </>
      )}
    </div>
  );
}

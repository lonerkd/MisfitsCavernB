'use client';

// The change feed under a catalogue (3.58 A4): who changed what and when, from the audit log's `catalogue_change` rows.
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoad } from '@/lib/hooks/useLoad';
import { describeCatalogueChange, listCatalogueChanges } from '@/lib/supabase/audit';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

export function CatalogueFeed({ table, label }: { table: 'crafts' | 'project_formats' | 'channel_presets' | 'path_rules' | 'production_record_departments'; label: string }) {
  const loaded = useLoad(`catalogue-feed:${table}`, () => listCatalogueChanges(table));
  const waiting = useLoadingHold(loaded.loading);
  return (
    <section aria-label={`${label} changes`} style={{ marginTop: 32 }}>
      <h2 style={{ fontSize: 14, margin: '0 0 8px', color: 'var(--fg-muted)' }}>Recent changes</h2>
      {waiting ? <SkeletonList label="Loading the change feed" rows={3} height={20} />
        : loaded.error ? <p role="alert" style={{ fontSize: 12, color: 'var(--danger)' }}>Could not load the change feed.</p>
        : !loaded.data?.length ? <p style={{ fontSize: 12, color: 'var(--fg-muted)' }}>No edits recorded yet.</p>
        : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, fontSize: 12, fontFamily: 'var(--mono)' }}>
            {loaded.data.map((c) => (
              <li key={c.id} style={{ color: 'var(--fg-muted)' }}>
                <span style={{ color: 'var(--fg)' }}>{describeCatalogueChange(c)}</span> · {c.who} · {new Date(c.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}

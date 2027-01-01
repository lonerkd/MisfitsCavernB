'use client';

// Where this came from (BACKLOG 3.88 P4b): the tiered chain around a thing — what it was derived from and
// what grew from it, grouped by tier — plus, for the person who kept it, the spark it began as. Read
// through the provenance route, which walks only what this reader may see; this only draws it.

import React from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { getProvenance } from '@/lib/intake/client';
import { byTier, type ProvenanceNode } from '@/lib/core/provenance';
import { Button } from '@/components/ui/Button';

export function ProvenancePanel({ projectId, entityId, onOpen }: {
  projectId: string;
  entityId: string;
  onOpen?: (id: string) => void;
}) {
  const loaded = useLoad(`provenance:${projectId}:${entityId}`, () => getProvenance(projectId, entityId));
  const data = loaded.data;

  const linkNote = (node: ProvenanceNode): string => {
    if (!data) return '';
    const touching = data.edges.filter((e) => e.from === node.id || e.to === node.id);
    if (!touching.length) return '';
    const kinds = [...new Set(touching.map((e) => e.kind))].join(', ');
    return touching.some((e) => e.backwards) ? `${kinds} (out of order)` : kinds;
  };

  return (
    <section aria-label="Where this came from" style={{ marginTop: 16 }}>
      <h3 style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--fg-muted)', margin: '0 0 8px' }}>Where this came from</h3>
      {loaded.loading ? (
        <p style={{ color: 'var(--fg-muted)', fontSize: 14, margin: 0 }}>Tracing where this came from…</p>
      ) : loaded.error ? (
        <p role="alert" style={{ color: 'var(--danger)', fontSize: 14, margin: 0 }}>
          Could not trace where this came from. <Button type="button" onClick={() => loaded.reload()} variant="ghost" size="sm">Try again</Button>
        </p>
      ) : data ? (
        <>
          {data.kept_from && (
            <p style={{ color: 'var(--fg-muted)', fontSize: 14, margin: '0 0 8px' }}>
              You kept the spark this came from on {new Date(data.kept_from.kept_at).toLocaleDateString()}.
            </p>
          )}
          {byTier(data.nodes, data.root).length === 0 && !data.kept_from ? (
            <p style={{ color: 'var(--fg-muted)', fontSize: 14, margin: 0 }}>Nothing is linked to this yet. Where it came from will show here once things are derived from it.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {byTier(data.nodes, data.root).map((g) => (
                <div key={g.tier}>
                  <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>{`${g.label} · ${g.nodes.length}`}</div>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
                    {g.nodes.map((n) => {
                      const note = linkNote(n);
                      const label = (
                        <>
                          <span>{n.label}</span>
                          {note && <span style={{ color: 'var(--fg-muted)' }}> · {note}</span>}
                        </>
                      );
                      return (
                        <li key={n.id}>
                          {onOpen ? (
                            <button type="button" onClick={() => onOpen(n.id)} style={{ width: '100%', textAlign: 'left', background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 14 }}>{label}</button>
                          ) : (
                            <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', fontSize: 14 }}>{label}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {data.truncated && (
            <p style={{ color: 'var(--fg-muted)', fontSize: 12, margin: '8px 0 0' }}>This chain is long; the nearest part is shown.</p>
          )}
        </>
      ) : null}
    </section>
  );
}

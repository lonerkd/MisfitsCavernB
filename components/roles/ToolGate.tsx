'use client';

import React from 'react';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from './NeedsCapability';

/**
 * Shows a tool read-only to someone without its write capability: every control inside is disabled at once (a disabled
 * fieldset), and one line says which permission it needs, with "Ask the owner". The database refuses the writes anyway; this
 * keeps the interface from offering what it will refuse. `capability` null means the tool decides for itself.
 * `isOwner` drops the pointless "ask yourself" button while the owner previews a role.
 */
export function ToolGate({ projectId, capability, isOwner = false, actions = null, children }: {
  projectId: string; capability: string | null; isOwner?: boolean;
  /** Controls a reader may still use (print, export): kept outside the disabled tool while it is read-only. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const caps = useMyCapabilities(capability ? projectId : null);
  if (!capability) return <>{children}</>;
  const writable = !caps.loading && (caps.error || caps.can(capability));
  return (
    <>
      {!caps.loading && !caps.error && !writable && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, fontSize: 13, color: 'var(--fg-muted)' }}>
          <NeedsCapability projectId={projectId} capability={capability} canAsk={!isOwner} lead="You can read this tool but not change it." />
          {actions}
        </div>
      )}
      <fieldset disabled={!writable} aria-busy={caps.loading || undefined} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        {children}
      </fieldset>
    </>
  );
}

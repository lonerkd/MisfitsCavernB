'use client';

// "Stuck?" on any one thing in a project (BACKLOG 3.80, stream G): a button that opens deterministic help — a constraint, up to
// three references from the project and its Library, the question the form asks at that point, and a part of the project the
// Path says is ready instead. What it says is `lib/craft/unstuck.ts`; this only reads what it needs and draws it.
// It takes plain props (an entity, the project's entities and links) so any card can mount it: the Studio's item card does,
// in its row of actions beside Branch from here. Open, the help takes the row's whole width.

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import type { UnstuckEntity, UnstuckLink } from '@/lib/craft/unstuck';

const UnstuckHelp = dynamic(() => import('./UnstuckHelp').then((m) => m.UnstuckHelp), {
  ssr: false,
  loading: () => <p style={{ flexBasis: '100%', margin: 0, fontSize: 13, color: 'var(--fg-muted)' }}>Finding something to help…</p>,
});

export interface UnstuckPanelProps {
  projectId: string;
  /** The project's format name (`project_type`): picks the form's words and questions. */
  format: string | null | undefined;
  entity: UnstuckEntity;
  /** Its status field, when its kind has one. */
  status?: string | null;
  entities: readonly UnstuckEntity[];
  links: readonly UnstuckLink[];
  /** The project's scenes, so a scene's place in the structure can be found. */
  scenes?: ReadonlyArray<{ id: string; scene_number: number; ordinal?: number | null }>;
  /** Open a referenced thing (in the card, its trail). */
  onOpen?: (id: string) => void;
  /** For a narrow host (a card on the canvas): the help opens as a panel over the page, not inside the host. */
  floating?: boolean;
}

/** The button, and the help once it is pressed. Nothing is read until then. */
export function UnstuckPanel(props: UnstuckPanelProps) {
  const [open, setOpen] = useState(false);
  // A different thing starts closed again.
  const [forId, setForId] = useState(props.entity.id);
  if (forId !== props.entity.id) { setForId(props.entity.id); setOpen(false); }
  if (!open) {
    return (
      <Button type="button" variant="quiet" size="sm" onClick={() => setOpen(true)}>
        Stuck?
      </Button>
    );
  }
  const { floating, ...rest } = props;
  const help = <UnstuckHelp {...rest} onClose={() => setOpen(false)} />;
  if (!floating || typeof document === 'undefined') return help;
  // Portalled to the body: a frosted card is a containing block for fixed children, so the panel would be clipped to it.
  return createPortal(
    <div role="presentation" style={{ position: 'fixed', zIndex: 60, left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(440px, calc(100vw - 24px))', maxHeight: 'min(80vh, 640px)', overflowY: 'auto', borderRadius: 14, boxShadow: 'var(--shadow-3)', background: 'var(--surface)' }}
      onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}>
      {help}
    </div>,
    document.body,
  );
}

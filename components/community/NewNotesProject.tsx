'use client';

// A shortcut on the signed-in home to a project that is just notes and files (BACKLOG 3.54). It opens the real New Project
// form on /projects with the Notes format picked; nothing is created until the person names it and presses Create.

import React from 'react';
import Link from 'next/link';
import { NotebookPen } from 'lucide-react';

export function NewNotesProject() {
  return (
    <Link href="/projects?new=Notes" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 16px', borderRadius: 9999, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', textDecoration: 'none', fontSize: 14 }}>
      <NotebookPen size={16} aria-hidden /> New notes project
    </Link>
  );
}

'use client';

// Every admin screen, guarded once: the layout asks for admin and puts the
// screen in the shared shell (header, tab row, the single h1). Pages no
// longer guard or frame themselves.

import React from 'react';
import { ProtectedPage } from '@/lib/os';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedPage require="admin">
      <AdminShell>{children}</AdminShell>
    </ProtectedPage>
  );
}

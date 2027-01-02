'use client';

// A person's drafts on a project (BACKLOG 3.88 slice 17): changes kept to themselves until shared, sent for review or
// applied. A draft is the same sandbox an agent uses, opened by a person; everything goes through the product API.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { DraftsList } from '@/components/drafts/DraftsList';
import { useOSGate } from '@/lib/os';

export default function DraftsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useOSGate();
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '24px 20px 48px' }}>
      <p style={{ margin: 0 }}>
        <Link href={`/projects/${id}`} style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>Back to the project</Link>
      </p>
      <h1 style={{ fontFamily: 'var(--ui)', fontSize: 24, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--fg)', margin: '8px 0 20px' }}>Drafts</h1>
      <DraftsList projectId={id} me={user?.id ?? null} />
    </div>
  );
}

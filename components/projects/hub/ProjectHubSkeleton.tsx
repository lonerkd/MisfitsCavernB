import { Skeleton } from '@/components/ui/Skeleton';

/**
 * The project hub's shape while it loads (loading taxonomy, Dec 12): title,
 * logline, the cavern's rooms, then the phase/path panels — composed blocks
 * in the arriving layout, never one lone slab and never a bare
 * loading word alone on a void. Shared by the route loader and the page's own gate so
 * the two waits are the same picture.
 */
export function CavernSkeleton({ phone = false }: { phone?: boolean }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading the project cavern" style={{ marginBottom: 24 }}>
      <Skeleton height={14} width="34%" radius="xs" style={{ marginBottom: 12 }} />
      {/* The rooms' own grid (globals.css .mc-hub-rooms), so the frame is the shape the rooms arrive in. */}
      <div aria-hidden className="mc-hub"><div className="mc-hub-rooms">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i}>
            <Skeleton height={phone ? 92 : 104} radius="md" style={{ marginBottom: 8 }} />
            <Skeleton height={10} width={i % 2 ? '58%' : '76%'} radius="xs" />
          </div>
        ))}
      </div></div>
    </div>
  );
}

export function ProjectHubSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading the project" style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', boxSizing: 'border-box' }}>
      <div className="mc-project-body" style={{ padding: '24px 24px 48px' }}>
        <Skeleton height={12} width={120} radius="full" style={{ marginBottom: 16 }} />
        <Skeleton height={56} width="min(520px, 82%)" radius="md" style={{ marginBottom: 12 }} />
        <Skeleton height={16} width="min(420px, 64%)" radius="xs" style={{ marginBottom: 24 }} />
        <CavernSkeleton />
        <Skeleton height={18} width="28%" radius="xs" style={{ marginBottom: 12 }} />
        <Skeleton height={120} radius="lg" style={{ marginBottom: 16 }} />
        <Skeleton height={18} width="22%" radius="xs" style={{ marginBottom: 12 }} />
        <Skeleton height={96} radius="lg" />
      </div>
    </div>
  );
}

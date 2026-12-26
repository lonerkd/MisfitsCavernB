'use client';

import { Button } from '@/components/ui/Button';

/**
 * The signed-in home's head (design upgrade Wave 3): a product surface, not
 * the marketing poster. The resume offer sits above this, your day below it;
 * the head only names the place and carries the one way back into work —
 * the open project, or your projects when none is open.
 */
export function HomeHead({ activeProjectTitle }: { activeProjectTitle: string | null }) {
  return (
    <header
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: '24px 16px 4px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 16,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <p
          style={{
            margin: 0,
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: 'var(--caps-track)',
            textTransform: 'var(--caps)',
            color: 'var(--fg-muted)',
          }}
        >
          The Cavern
        </p>
        <h1
          style={{
            margin: '6px 0 0',
            fontFamily: 'var(--display)',
            fontSize: 'var(--display-2)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            lineHeight: 1,
            color: 'var(--fg)',
          }}
        >
          Home
        </h1>
      </div>
      {/* A long project title ends in an ellipsis; the button never runs off a phone. */}
      <Button href={activeProjectTitle ? '/studio' : '/projects'} variant="primary" size="lg" style={{ maxWidth: '100%' }}>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {activeProjectTitle ? `Open ${activeProjectTitle}` : 'Your projects'}
        </span>
      </Button>
    </header>
  );
}

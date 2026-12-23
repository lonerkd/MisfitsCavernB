// A shared script (/s/<token>): read-only, for anyone holding the link.
// Server-rendered so link previews show the title and the writer. It reads
// only through get_shared_script — the exact token, while sharing is on — so
// turning sharing off or making a new link closes this one at once (nothing
// is cached). Nobody can list shared scripts or read one by id.

import { cache } from 'react';
import type React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { publicClient } from '@/lib/supabase/public';
import ReportSharedLink from '@/components/ui/ReportSharedLink';
import { parseScript } from '@/lib/scriptos/parser';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { logShareLookup } from '@/lib/scriptos/shareLog';
import type { ScriptLine } from '@/lib/scriptos/types';

export const dynamic = 'force-dynamic';

interface SharedScript {
  title: string;
  content: string;
  format: string | null;
  author_username: string | null;
  author_avatar_url: string | null;
  author_role: string | null;
}

// cache(): the metadata and the page both ask; one lookup (and one log line)
// per request.
const load = cache(async (token: string): Promise<SharedScript | null> => {
  const db = publicClient();
  if (!db || !token) return null;
  const { data, error } = await db.rpc('get_shared_script', { p_token: token });
  if (error) {
    logShareLookup('share_link_error', token, error.message);
    return null;
  }
  const script = data?.[0] ?? null;
  if (!script) logShareLookup('share_link_miss', token);
  return script;
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const script = await load(token);
  if (!script) return { title: 'The Cavern', robots: { index: false } };
  const description = `A script by ${script.author_username ?? 'a writer on The Cavern'}.`;
  return {
    title: `${script.title} — The Cavern`,
    description,
    // Shared by link: unlisted, never indexed.
    robots: { index: false, follow: false },
    openGraph: { title: script.title, description, type: 'article' },
    twitter: { card: 'summary', title: script.title, description },
  };
}

/* Page tokens (S1 theme truth): the shared page is print paper in the dark
   house theme, so its ink is --page-ink, never theme --fg. */
const PRINT_COLORS: Record<string, string> = {
  slug: 'var(--page-ink)',
  character: 'var(--page-ink)',
  dialogue: 'var(--page-ink)',
  parenthetical: 'var(--page-dim)',
  transition: 'var(--page-ink)',
  action: 'var(--page-ink)',
};

function ScriptLineView({ line, index }: { line: ScriptLine; index: number }) {
  const base: React.CSSProperties = {
    fontFamily: 'var(--script)',
    fontSize: 14,
    lineHeight: '1.7',
    color: PRINT_COLORS[line.type] || 'var(--page-ink)',
    fontWeight: (line.type === 'slug' || line.type === 'character') ? 700 : 400,
    textTransform: (line.type === 'slug' || line.type === 'character' || line.type === 'transition') ? 'uppercase' : 'none',
    whiteSpace: 'pre-wrap',
  };

  if (line.type === 'empty') return <div style={{ height: 14 }} />;
  if (line.type === 'slug') {
    return <div style={{ ...base, marginTop: index > 0 ? 24 : 0, marginBottom: 8 }}>{line.text}</div>;
  }
  if (line.type === 'character') {
    return <div style={{ ...base, marginLeft: '22ch', marginTop: 16 }}>{line.text}{line.meta?.isContinued ? " (CONT'D)" : ''}</div>;
  }
  if (line.type === 'dialogue') {
    return <div style={{ ...base, marginLeft: '10ch', marginRight: '15ch', marginBottom: 12 }}>{line.text}</div>;
  }
  if (line.type === 'parenthetical') {
    return <div style={{ ...base, marginLeft: '16ch', marginRight: '20ch', fontStyle: 'italic' }}>{line.text}</div>;
  }
  if (line.type === 'transition') {
    return <div style={{ ...base, textAlign: 'right', marginTop: 16, marginBottom: 16 }}>{line.text}</div>;
  }
  return <div style={base}>{line.text}</div>;
}

export default async function PublicScriptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const script = await load(token);
  const lines: ScriptLine[] = script ? parseScript(script.content, readingFormat(script.format)).lines : [];

  if (!script) {
    return (
      <div data-theme="default" style={{
        minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 24, fontFamily: 'var(--mono)',
      }}>
        <div style={{ fontFamily: 'var(--display)', fontSize: 'clamp(3rem, 10vw, 7rem)', letterSpacing: '-0.02em', color: 'var(--accent)', lineHeight: 1 }}>404</div>
        <p style={{ fontSize: 13, letterSpacing: '-0.02em', color: 'var(--fg-dim)' }}>SCRIPT NOT FOUND</p>
        <p style={{ fontSize: 11, maxWidth: 320, textAlign: 'center', lineHeight: 1.7, color: 'var(--fg-dim)' }}>
          This link may have expired, or the author has turned off public sharing.
        </p>
        <Link href="/" style={{
          marginTop: 8, padding: '10px 24px', border: '1px solid rgba(var(--ink-rgb), 0.15)', color: 'var(--fg)',
          fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textDecoration: 'none',
        }}>
          BACK TO HOME
        </Link>
      </div>
    );
  }

  return (
    <div data-theme="default" style={{ minHeight: '100dvh', background: 'var(--bg)' }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: 'var(--surface)', backdropFilter: 'var(--blur-sm)',
        borderBottom: '1px solid rgba(var(--ink-rgb), 0.08)',
        padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <div style={{ fontFamily: 'var(--display)', fontSize: '1.1rem', letterSpacing: '-0.02em', color: 'var(--fg-strong)' }}>{script.title}</div>
          {script.author_username && (
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginTop: 2 }}>
              by {script.author_username}{script.author_role ? ` · ${script.author_role}` : ''}
            </div>
          )}
        </div>
        <Link href="/auth" style={{
          fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--accent)', textDecoration: 'none',
        }}>
          CREATE YOUR OWN →
        </Link>
      </header>

      <div style={{ maxWidth: 'var(--w-reading)', margin: '40px auto 80px', padding: '0 16px' }}>
        <div style={{
          background: 'var(--page-bg)', color: 'var(--page-ink)',
          padding: 'clamp(32px, 6vw, 48px) clamp(24px, 6vw, 48px)',
          boxShadow: '0 24px 60px rgba(var(--scrim-rgb), 0.4)',
          borderRadius: 4,
        }}>
          {lines.every((l) => l.type === 'empty') ? (
            <div style={{ fontFamily: 'var(--script)', fontSize: 13, textAlign: 'center', padding: 40, color: 'var(--page-dim)' }}>
              This script is empty.
            </div>
          ) : (
            lines.map((line, i) => <ScriptLineView key={i} line={line} index={i} />)
          )}
        </div>
      </div>

      <footer style={{ textAlign: 'center', paddingBottom: 24 }}>
        <div style={{ marginBottom: 8 }}><ReportSharedLink kind="script" token={token} /></div>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)' }}>
          POWERED BY{' '}
          <Link href="/auth" style={{ color: 'rgba(var(--ink-rgb), 0.6)', textDecoration: 'none', borderBottom: '1px solid rgba(var(--ink-rgb), 0.2)' }}>
            THE CAVERN
          </Link>
        </span>
      </footer>
    </div>
  );
}

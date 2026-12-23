// A shared mood board: read-only, for anyone holding the link. Server-rendered so a link preview shows the board's
// name. What it shows comes from one SECURITY DEFINER function, get_shared_board(token), which resolves only for a
// board with a live link: the board, its cards and, for each library item, only what shows it. Images are signed
// here as the visitor (the storage "shared read" rule says yes only for a file on a board with a live link).
// Nothing is cached: closing the link stops the next load at once.

import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import GrainOverlay from '@/components/ui/GrainOverlay';
import { publicClient } from '@/lib/supabase/public';
import { createStudioApi } from '@/lib/studio/api';
import type { SharedBoard, SharedBoardItem } from '@/lib/studio/boards';
import { sharedSlides } from '@/lib/studio/board-slides';
import { readableKind } from '@/lib/studio/canvas';
import { boardCardLine } from '@/lib/studio/board-preview';
import SharedSlideshow from './SharedSlideshow';
import ReportSharedLink from '@/components/ui/ReportSharedLink';
import s from './board.module.css';

export const dynamic = 'force-dynamic';

async function load(token: string): Promise<{ board: SharedBoard; urls: Record<string, string> } | null> {
  const db = publicClient();
  if (!db || !token) return null;
  const board = await createStudioApi(db).getSharedBoard(token).catch(() => null);
  if (!board) return null;
  const paths = board.items.map((i) => (i.media?.kind === 'image' ? i.media.storage_path : null)).filter((p): p is string => !!p);
  const urls: Record<string, string> = {};
  if (paths.length) {
    const { data } = await db.storage.from('project-media').createSignedUrls(paths, 3600);
    for (const row of data ?? []) if (row.path && row.signedUrl && !row.error) urls[row.path] = row.signedUrl;
  }
  return { board, urls };
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const data = await load(token);
  if (!data) return { title: 'The Cavern', robots: { index: false } };
  const { board } = data;
  const description = `A mood board: ${boardCardLine(board)}.`; // the line already ends with the project's title
  return {
    title: `${board.name} — The Cavern`,
    description,
    // A link-shared board is unlisted.
    robots: { index: false, follow: false },
    openGraph: { title: board.name, description, type: 'website' },
    twitter: { card: 'summary_large_image', title: board.name, description },
  };
}

function hostOf(url: string | null) {
  try { return url ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch { return ''; }
}

function Card({ item, urls }: { item: SharedBoardItem; urls: Record<string, string> }) {
  const m = item.media;
  // Laid out exactly as the Studio lays a card out (a note's text, or a 4:3 visual over a one-line caption), because a pin's
  // x and y are percentages of the whole card: a different shape here would put the pin on a different part of the picture.
  let body: React.ReactNode;
  if (item.entity) {
    body = <div className={s.note}><span className={s.kind}>{readableKind(item.entity.kind)}</span>{item.entity.label}</div>;
  } else if (item.note || !m) {
    body = <div className={s.note}>{item.note || 'An item that is not shown here'}</div>;
  } else {
    const src = m.kind === 'image' ? (m.storage_path ? urls[m.storage_path] : m.external_url) : null;
    body = (
      <>
        <div className={s.visual}>
          {src
            // eslint-disable-next-line @next/next/no-img-element -- a signed storage URL or an image from any host
            ? <img className={s.image} src={src} alt={m.title} loading="lazy" referrerPolicy="no-referrer" />
            : m.external_url
              ? <a className={s.link} href={m.external_url} target="_blank" rel="noopener noreferrer nofollow"><ExternalLink size={14} aria-hidden /> <span>{hostOf(m.external_url) || 'Open link'}</span></a>
              : <span className={s.link}>Not shown here</span>}
        </div>
        <div className={s.caption}>{m.title || 'Untitled'}</div>
      </>
    );
  }
  return (
    <div className={s.card} style={{ left: `${item.x}%`, top: `${item.y}%`, width: `${item.w}%`, zIndex: item.z + 1 }}>
      {body}
      {(item.pins ?? []).map((p, n) => (
        <span key={p.id} className={s.pin} style={{ left: `${p.x}%`, top: `${p.y}%` }} title={p.text} tabIndex={0} role="note" aria-label={`Pin ${n + 1}: ${p.text}`}>{n + 1}</span>
      ))}
    </div>
  );
}

export default async function SharedBoardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await load(token);

  if (!data) {
    return (
      <div className={s.missing} data-theme="default">
        <GrainOverlay />
        <div className={s.wordmark}>CAVERN</div>
        <p className={s.eyebrow}>This board isn’t shared, the link has expired, or the link is wrong.</p>
        <Link href="/" className={s.back}>← The Cavern</Link>
      </div>
    );
  }

  const { board, urls } = data;
  return (
    <div className={s.main} data-theme="default">
      <GrainOverlay />
      <header className={s.hero}>
        <p className={s.eyebrow}>Mood board · {board.project_title}</p>
        <h1 className={s.title}>{board.name}</h1>
        <SharedSlideshow name={board.name} slides={sharedSlides(board, urls)} />
      </header>
      <div className={s.canvas} role="group" aria-label={`Mood board: ${board.name}`}>
        {(board.groups ?? []).map((g) => (
          <div key={g.id} className={s.frame} style={{ left: `${g.x}%`, top: `${g.y}%`, width: `${g.w}%`, height: `${g.h}%` }}><span className={s.frameLabel}>{g.label}</span></div>
        ))}
        {board.items.length === 0 && <div className={s.empty}>Nothing on this board yet.</div>}
        {board.items.map((i) => <Card key={i.id} item={i} urls={urls} />)}
      </div>
      {board.items.some((i) => (i.pins ?? []).length > 0) && (
        <section className={s.pinNotes} aria-label="Pinned notes">
          <h2 className={s.pinHead}>Pinned notes</h2>
          {board.items.filter((i) => (i.pins ?? []).length > 0).map((i) => (
            <div key={i.id}>
              <h3 className={s.pinCard}>{i.note ? `Note: ${i.note.slice(0, 40)}` : i.entity ? `${readableKind(i.entity.kind)}: ${i.entity.label}` : i.media?.title || 'Untitled'}</h3>
              <ol>{(i.pins ?? []).map((p, n) => <li key={p.id}><span>{n + 1}</span> {p.text}</li>)}</ol>
            </div>
          ))}
        </section>
      )}
      <footer className={s.footer}><span>Made in <Link href="/">The Cavern</Link></span><ReportSharedLink kind="board" token={token} /></footer>
    </div>
  );
}

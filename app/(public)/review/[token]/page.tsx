// A review link (/review/<token>): a client reads the versions sent to them,
// comments, and approves or asks for changes — no account. Server-rendered and
// never cached or indexed. It reads only through get_review (the exact token,
// while the link is live), so revoking or expiring a link closes it at once; an
// unknown, revoked and expired link look the same. A version can be of a script,
// a board or any thing in the project; the files it shows (a cut, an image, the
// pictures on a board) are signed here as the visitor, which the storage "shared
// read" rule allows only for files on a version a live review link shows.

import type { Metadata } from 'next';
import { publicClient } from '@/lib/supabase/public';
import type { GuestReview } from '@/lib/review/versions';
import { readVersionData } from '@/lib/review/compare';
import { ReviewClient } from './ReviewClient';
import ReportSharedLink from '@/components/ui/ReportSharedLink';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Review — The Cavern',
  robots: { index: false, follow: false },
};

async function load(token: string): Promise<{ review: GuestReview; urls: Record<string, string> } | null> {
  const db = publicClient();
  if (!db || !token) return null;
  const { data, error } = await db.rpc('get_review', { p_token: token });
  if (error || !data) return null;
  const review = data as unknown as GuestReview;
  // The files the versions show: a thing's own file (a cut, a picture) and the pictures on a board.
  const paths = new Set<string>();
  for (const v of review.versions) {
    const d = readVersionData(v.snapshot_data);
    if (d?.type === 'thing' && d.media?.storage_path) paths.add(d.media.storage_path);
    if (d?.type === 'board') for (const c of d.items) if (c.media?.kind === 'image' && c.media.storage_path) paths.add(c.media.storage_path);
  }
  const urls: Record<string, string> = {};
  if (paths.size) {
    const { data: signed } = await db.storage.from('project-media').createSignedUrls(Array.from(paths), 3600);
    for (const row of signed ?? []) if (row.path && row.signedUrl && !row.error) urls[row.path] = row.signedUrl;
  }
  return { review, urls };
}

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const loaded = await load(token);
  if (!loaded) {
    return (
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '48px 16px', color: 'var(--fg)' }}>
        <h1 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800 }}>This link isn’t available</h1>
        <p style={{ color: 'var(--fg-muted)' }}>It may have been replaced or closed. Ask the person who sent it for a new one.</p>
      </div>
    );
  }
  return (
    <>
      <ReviewClient token={token} review={loaded.review} urls={loaded.urls} />
      <footer style={{ textAlign: 'center', paddingBottom: 24 }}><ReportSharedLink kind="review" token={token} /></footer>
    </>
  );
}

'use client';

import React, { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Archive, LayoutGrid, Link2, Maximize2, Megaphone, Music, Search, StickyNote } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import type { Media } from '@/lib/studio';
import type { LibrarySection } from '@/lib/os/studio-tabs';
import type { StudioSection } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { ErrorBar, cx } from '../ui';
import { TabHeader } from '../TabHeader';
import { MediaFilters, MediaGrid, GridSkeleton, useMediaFilters } from '../media/MediaGrid';
import { AddLinkForm, AddNoteForm, DropOverlay, UploadButton, UploadQueue, useFileDrop } from '../media/AddMedia';
import { MediaDetail } from '../media/MediaDetail';
import { useUploader } from '../media/useUploader';
import { FindReferences } from '../media/FindReferences';
import { BoardsPanel } from '../boards/BoardsPanel';
import s from '../studio.module.css';

// Sound, pitch and promos are sections of the material layer now (owner,
// 2026-12-10); each loads only when its section opens.
const sectionLoading = () => <div style={{ minHeight: 240, display: 'grid', placeItems: 'center' }} aria-busy="true"><span className={s.spinner} role="status" aria-label="Loading" /></div>;
const PitchSection = dynamic(() => import('./PitchTab').then((m) => m.PitchTab), { loading: sectionLoading });
const PromosSection = dynamic(() => import('./PromosTab').then((m) => m.PromosTab), { loading: sectionLoading });
const SoundSection = dynamic(() => import('@/components/audio/SoundRoom').then((m) => m.SoundRoom), { loading: sectionLoading });

export const LIBRARY_SECTION_LABELS: Record<LibrarySection, { label: string; icon: React.ReactNode }> = {
  references: { label: 'References', icon: <Archive size={12} /> },
  boards: { label: 'Mood boards', icon: <LayoutGrid size={12} /> },
  sound: { label: 'Sound', icon: <Music size={12} /> },
  pitch: { label: 'Pitch', icon: <Maximize2 size={12} /> },
  promos: { label: 'Promos', icon: <Megaphone size={12} /> },
};

/**
 * The Library — the project's material layer: references and media, mood
 * boards, sound, the pitch and the promos, gathered at the desk or captured on a
 * phone and shared with all crew, live. Finding is first-class: Find
 * references (film stills, openly-licensed images), search, and filters by
 * kind, board and where an item is used.
 */
export function LibraryTab({ section, sections, onSection }: {
  section: StudioSection | null;
  sections: LibrarySection[];
  onSection: (section: StudioSection | undefined) => void;
}) {
  const { project, userId, media, scenesByMedia } = useStudio();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [writing, setWriting] = useState(false);
  const [finding, setFinding] = useState(false);
  const f = useMediaFilters(media.rows, scenesByMedia);

  const onUploaded = useCallback((m: Media) => media.upsertLocal(m), [media]);
  const uploader = useUploader(project.id, userId, onUploaded, f.board);
  const open: LibrarySection = section && sections.includes(section as LibrarySection) ? (section as LibrarySection) : 'references';
  const dragging = useFileDrop((files) => void uploader.add(files), open === 'references' && !openId && !finding);

  const count = media.rows.length;
  // The tool header leads the page and the view switch sits under it (owner, Nov 27, 2026):
  // the same anatomy on every tool page — header, then the sub-nav, then the work.
  const sectionChips = (
    <div className={s.chips} role="tablist" aria-label="Library sections" style={{ margin: '12px 0', flexWrap: 'wrap' }}>
      {sections.map((id) => (
        <button key={id} type="button" role="tab" aria-selected={open === id} className={cx(s.chip, open === id && s.chipOn)} onClick={() => onSection(id === 'references' ? undefined : id)}>
          {LIBRARY_SECTION_LABELS[id].icon} {LIBRARY_SECTION_LABELS[id].label}
        </button>
      ))}
    </div>
  );
  if (open === 'boards') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Mood boards" tool={{ icon: <LayoutGrid size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: 'Boards for a character, a place, a tone or a palette — pulled from the library.' }} />
        {sectionChips}
        <BoardsPanel />
      </section>
    );
  }
  if (open === 'sound') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Sound" tool={{ icon: <Music size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: 'Find music, place it in scenes, and keep the project’s sound.' }} />
        {sectionChips}
        <SoundSection project={project} userId={userId} />
      </section>
    );
  }
  if (open === 'pitch') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Pitch" tool={{ icon: <Maximize2 size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: 'Present the idea in the room. The share link is the send-ahead version; the pitch board is where its pages are built.' }} />
        {sectionChips}
        <PitchSection />
        <Link href={`/projects/${project.id}/pitch`} className={s.panel} style={{ display: 'block', textDecoration: 'none', color: 'inherit', marginTop: 16, padding: 16 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}><Maximize2 size={14} aria-hidden /> Build the pitch board</span>
          <span className={s.hint} style={{ display: 'block', marginTop: 4 }}>The board editor holds the pitch pages and their share token. It keeps its own address, so links to it keep working.</span>
        </Link>
      </section>
    );
  }
  if (open === 'promos') {
    return (
      <section aria-labelledby="library-title">
        <PromosSection subNav={sectionChips} />
      </section>
    );
  }
  return (
    <section aria-labelledby="library-title">
      <TabHeader
        id="library-title"
        title="References & Media"
        tool={{ icon: <Archive size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: count ? `${count} item${count === 1 ? '' : 's'}: images, clips, audio, links and notes for the look.` : 'Images, clips, audio, links and notes for the look and feel.' }}
        actions={
          <>
            <Button variant="quiet" size="sm" onClick={() => setFinding(true)}>
              <Search /> Find references
            </Button>
            <Button variant="quiet" size="sm" aria-expanded={writing} onClick={() => { setWriting((w) => !w); setAdding(false); }}>
              <StickyNote /> Note
            </Button>
            <Button variant="quiet" size="sm" aria-expanded={adding} onClick={() => { setAdding((a) => !a); setWriting(false); }}>
              <Link2 /> Add link
            </Button>
            <UploadButton onFiles={(files) => void uploader.add(files)} />
          </>
        }
      />
      {sectionChips}
      {adding && <AddLinkForm projectId={project.id} userId={userId} board={f.board} onAdded={onUploaded} onCancel={() => setAdding(false)} />}
      {writing && <AddNoteForm projectId={project.id} userId={userId} board={f.board} onAdded={onUploaded} onCancel={() => setWriting(false)} />}
      <UploadQueue queue={uploader.queue} onRetry={uploader.retry} onDismiss={uploader.dismiss} />
      {media.status === 'error' && <ErrorBar message={media.error ?? 'Could not load the library'} onRetry={() => void media.reload()} />}

      {media.status === 'loading' ? (
        <GridSkeleton />
      ) : count === 0 ? (
        <EmptyState
          icon={<Archive size={28} />}
          title="Nothing here yet"
          subtitle="Find stills from a film you love, upload a file, or paste a link — then link it to scenes."
          action={(<><Button variant="primary" size="sm" onClick={() => setFinding(true)}><Search /> Find references</Button><UploadButton onFiles={(files) => void uploader.add(files)} label="Upload files" /></>)}
        />
      ) : (
        <>
          <MediaFilters f={f} />
          {f.filtered.length ? (
            <MediaGrid items={f.filtered} onOpen={(m) => setOpenId(m.id)} sceneCounts={scenesByMedia} />
          ) : (
            <EmptyState icon={<Archive size={26} />} title="No matches" subtitle="Try another filter or search — or Find references to gather more." />
          )}
        </>
      )}

      {openId && <MediaDetail mediaId={openId} onClose={() => setOpenId(null)} />}
      {finding && (
        <FindReferences
          projectId={project.id}
          userId={userId}
          board={f.board}
          existingUrls={new Set(media.rows.map((m) => m.external_url).filter(Boolean) as string[])}
          onAdded={onUploaded}
          onClose={() => setFinding(false)}
        />
      )}
      {dragging && <DropOverlay label={`Drop to upload to ${project.title}`} />}
    </section>
  );
}

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Archive, LayoutGrid, Link2, Maximize2, Megaphone, Music, Search, StickyNote } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { pasteIsForThePage, readPaste } from '@/lib/studio/paste';
import type { Media } from '@/lib/studio';
import type { Pin } from '@/lib/integrations/links';
import type { LibrarySection } from '@/lib/os/studio-tabs';
import type { StudioSection } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { ErrorBar } from '../ui';
import { TabHeader } from '../TabHeader';
import { MediaFilters, MediaGrid, GridSkeleton, useMediaFilters } from '../media/MediaGrid';
import { AddLinkForm, AddNoteForm, DropOverlay, UploadButton, UploadQueue, captureLink, useFileDrop } from '../media/AddMedia';
import { MediaDetail } from '../media/MediaDetail';
import { useUploader } from '../media/useUploader';
import { rememberBoard, rememberedBoard } from '../media/libraryMemory';
import { FindReferences } from '../media/FindReferences';
import { BoardsPanel } from '../boards/BoardsPanel';
import { PanelLoading } from '@/components/ui/Loading';
import { TabStrip } from '@/components/ui/TabStrip';

// Sound, pitch and promos are sections of the material layer now (owner,
// 2026-12-10); each loads only when its section opens.
const sectionLoading = () => <PanelLoading />;
const PitchSection = dynamic(() => import('./PitchTab').then((m) => m.PitchTab), { loading: sectionLoading });
const PitchBoardSection = dynamic(() => import('../pitch/PitchBoard').then((m) => m.PitchBoard), { loading: sectionLoading });
const PromosSection = dynamic(() => import('./PromosTab').then((m) => m.PromosTab), { loading: sectionLoading });
const SoundSection = dynamic(() => import('@/components/audio/SoundRoom').then((m) => m.SoundRoom), { loading: sectionLoading });

export const LIBRARY_SECTION_LABELS: Record<LibrarySection, { label: string; icon: React.ReactNode }> = {
  references: { label: 'References', icon: <Archive size={12} /> },
  find: { label: 'Find', icon: <Search size={12} /> },
  boards: { label: 'Mood boards', icon: <LayoutGrid size={12} /> },
  sound: { label: 'Sound', icon: <Music size={12} /> },
  pitch: { label: 'Pitch', icon: <Maximize2 size={12} /> },
  promos: { label: 'Promos', icon: <Megaphone size={12} /> },
};

/**
 * The Library — the project's material layer: references and media, mood
 * boards, sound, the pitch and the promos, gathered at the desk or captured on a
 * phone and shared with all crew, live. Finding is first-class: Find is a
 * section of its own (films, their stills, openly-licensed images), the
 * references have search and filters by kind, board and where an item is
 * used, and an image or a link pasted onto References is kept (3.66 b).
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
  /** A pasted Pinterest board waits in the Add link form with its pins, so they are offered before any is added. */
  const [pastedLink, setPastedLink] = useState<{ url: string; board: string | null; pins: Pin[] } | null>(null);
  const { toast } = useToast();
  // Each section remounts this tab, so the board filter is remembered per
  // project: Find keeps to the board References was showing, and coming back
  // from Find shows the same board.
  const f = useMediaFilters(media.rows, scenesByMedia, rememberedBoard(project.id));
  const settled = media.status !== 'loading';
  useEffect(() => { if (settled) rememberBoard(project.id, f.board); }, [settled, project.id, f.board]);

  const onUploaded = useCallback((m: Media) => media.upsertLocal(m), [media]);
  const uploader = useUploader(project.id, userId, onUploaded, f.board, 'library');
  const open: LibrarySection = section && sections.includes(section as LibrarySection) ? (section as LibrarySection) : 'references';
  const dragging = useFileDrop((files) => void uploader.add(files), open === 'references' && !openId);

  // Paste to capture: an image or a link pasted onto References is kept, the
  // way a dropped file is. A paste into a field or a dialog stays there.
  const capture = useRef({ uploader, board: f.board, onUploaded, toast });
  useEffect(() => { capture.current = { uploader, board: f.board, onUploaded, toast }; });
  useEffect(() => {
    // Not while a link or note form is open: a paste then belongs to the form.
    if (open !== 'references' || openId || adding || writing) return;
    const onPaste = (e: ClipboardEvent) => {
      if (!pasteIsForThePage(e.target)) return;
      const got = readPaste(e.clipboardData);
      if (!got) return;
      e.preventDefault();
      const c = capture.current;
      if (got.kind === 'files') { void c.uploader.add(got.files); return; }
      void captureLink(project.id, userId, got.url, c.board)
        .then((r) => {
          if (r.kind === 'board') { setPastedLink({ url: got.url, board: r.board, pins: r.pins }); setAdding(true); setWriting(false); return; }
          c.onUploaded(r.media);
          c.toast('Pasted link kept in the library', 'success');
        })
        .catch((err: unknown) => c.toast(err instanceof Error ? err.message : 'Could not keep the pasted link', 'error'));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, openId, adding, writing, project.id, userId]);

  const count = media.rows.length;
  // The tool header leads the page and the view switch sits under it (owner, Nov 27, 2026):
  // the same anatomy on every tool page — header, then the sub-nav, then the work.
  const goTo = (id: LibrarySection) => onSection(id === 'references' ? undefined : id);
  const sectionChips = (
    <TabStrip
      label="Library sections"
      value={open}
      onChange={goTo}
      style={{ margin: '12px 0' }}
      options={sections.map((id) => ({ value: id, label: <>{LIBRARY_SECTION_LABELS[id].icon} {LIBRARY_SECTION_LABELS[id].label}</> }))}
    />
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
        <TabHeader id="library-title" title="Pitch" tool={{ icon: <Maximize2 size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: 'Present the idea in the room, and build the pitch board: the pages you send ahead with a link.' }} />
        {sectionChips}
        <PitchSection />
        <PitchBoardSection />
      </section>
    );
  }
  if (open === 'find') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Find references" tool={{ icon: <Search size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: 'Look up a film by its title, director or cinematographer, find stills from it, or search openly licensed images. What you keep lands in References with its credit.' }} />
        {sectionChips}
        <FindReferences
          projectId={project.id}
          userId={userId}
          board={f.board}
          existingUrls={new Set(media.rows.map((m) => m.external_url).filter(Boolean) as string[])}
          onAdded={onUploaded}
          onSeeLibrary={() => goTo('references')}
        />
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
        tool={{ icon: <Archive size={16} />, eyebrow: 'Library', accent: project.accent_color, purpose: count ? `${count} item${count === 1 ? '' : 's'}: images, clips, audio, links and notes for the look. Paste an image or a link here to keep it.` : 'Images, clips, audio, links and notes for the look and feel. Paste an image or a link here to keep it.' }}
        actions={
          <>
            <Button variant="quiet" size="sm" onClick={() => goTo('find')}>
              <Search /> Find references
            </Button>
            <Button variant="quiet" size="sm" aria-expanded={writing} onClick={() => { setWriting((w) => !w); setAdding(false); }}>
              <StickyNote /> Note
            </Button>
            <Button variant="quiet" size="sm" aria-expanded={adding} onClick={() => { setAdding((a) => !a); setWriting(false); setPastedLink(null); }}>
              <Link2 /> Add link
            </Button>
            <UploadButton onFiles={(files) => void uploader.add(files)} />
          </>
        }
      />
      {sectionChips}
      {adding && <AddLinkForm key={pastedLink?.url ?? ''} projectId={project.id} userId={userId} board={f.board} initialUrl={pastedLink?.url} initialPinboard={pastedLink ?? undefined} onAdded={onUploaded} onCancel={() => { setAdding(false); setPastedLink(null); }} />}
      {writing && <AddNoteForm projectId={project.id} userId={userId} board={f.board} onAdded={onUploaded} onCancel={() => setWriting(false)} />}
      <UploadQueue queue={uploader.queue} onRetry={uploader.retry} onDismiss={uploader.dismiss} />
      {media.status === 'error' && <ErrorBar message={media.error ?? 'Could not load the library'} onRetry={() => void media.reload()} />}

      {media.status === 'loading' ? (
        <GridSkeleton />
      ) : count === 0 ? (
        <EmptyState
          icon={<Archive size={28} />}
          title="Nothing here yet"
          subtitle="Find stills from a film you love, upload a file, or paste an image or a link anywhere here — then link it to scenes."
          action={(<><Button variant="primary" size="sm" onClick={() => goTo('find')}><Search /> Find references</Button><UploadButton onFiles={(files) => void uploader.add(files)} label="Upload files" /></>)}
        />
      ) : (
        <>
          <MediaFilters f={f} />
          {f.filtered.length ? (
            <MediaGrid items={f.filtered} onOpen={(m) => setOpenId(m.id)} sceneCounts={scenesByMedia} />
          ) : (
            <EmptyState icon={<Archive size={26} />} title="No matches" subtitle="Try another filter or search — or Find references to gather more." action={<Button variant="quiet" size="sm" onClick={() => goTo('find')}><Search /> Find references</Button>} />
          )}
        </>
      )}

      {openId && <MediaDetail mediaId={openId} onClose={() => setOpenId(null)} />}
      {dragging && <DropOverlay label={`Drop to upload to ${project.title}`} />}
    </section>
  );
}

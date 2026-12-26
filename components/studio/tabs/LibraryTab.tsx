'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Archive, LayoutGrid, Link2, Maximize2, Megaphone, Music, Search, StickyNote } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { pasteIsForThePage, readPaste } from '@/lib/studio/paste';
import { keepOnce } from '@/lib/intake/keep';
import type { Media } from '@/lib/studio';
import type { Pin } from '@/lib/integrations/links';
import type { LibrarySection } from '@/lib/os/studio-tabs';
import type { StudioSection } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';
import { ErrorBar } from '../ui';
import { TabHeader } from '../TabHeader';
import { UnderTabHeaderContext } from '../ToolHeader';
import { MediaFilters, MediaGrid, GridSkeleton, useMediaFilters } from '../media/MediaGrid';
import { AddLinkForm, AddNoteForm, DropOverlay, UploadButton, UploadQueue, captureLink, useFileDrop } from '../media/AddMedia';
import { MediaDetail } from '../media/MediaDetail';
import { useUploader } from '../media/useUploader';
import { rememberBoard, rememberedBoard } from '../media/libraryMemory';
import { FindReferences } from '../media/FindReferences';
import { FromYourScript, type BriefSearch } from '../media/FromYourScript';
import { PanelLoading } from '@/components/ui/Loading';
import { TabStrip } from '@/components/ui/TabStrip';
import studioCss from '../studio.module.css';

// Sound and pitch are sections of the material layer (owner, 2026-12-10;
// promos moved on to Release, 2026-12-12); each loads only when its section opens.
const sectionLoading = () => <PanelLoading />;
const PitchSection = lazyPanel(() => import('./PitchTab').then((m) => m.PitchTab), { loading: sectionLoading });
const PitchBoardSection = lazyPanel(() => import('../pitch/PitchBoard').then((m) => m.PitchBoard), { loading: sectionLoading });
// The boards are the project's canvas (3.80 D): loaded when the section opens, like Pitch and Sound.
const BoardsPanel = lazyPanel(() => import('../boards/BoardsPanel').then((m) => m.BoardsPanel), { loading: sectionLoading });
const SoundSection = lazyPanel(() => import('@/components/audio/SoundRoom').then((m) => m.SoundRoom), { loading: sectionLoading });

export const LIBRARY_SECTION_LABELS: Record<LibrarySection, { label: string; icon: React.ReactNode }> = {
  references: { label: 'References', icon: <Archive size={12} /> },
  find: { label: 'Find', icon: <Search size={12} /> },
  boards: { label: 'Mood boards', icon: <LayoutGrid size={12} /> },
  sound: { label: 'Sound', icon: <Music size={12} /> },
  pitch: { label: 'Pitch', icon: <Maximize2 size={12} /> },
  promos: { label: 'Promos', icon: <Megaphone size={12} /> },
};

/**
 * The Library — the project's material layer, one surface with one
 * language: References is what is kept, Find is where more is found, and
 * the shared From your script panel leads both, so a scene's searches
 * start from either and what is kept lands in References with its credit.
 * Mood boards, sound and the pitch sit beside them; an image or a link
 * pasted onto References is kept the same way (3.66 b).
 */
export function LibraryTab({ section, sections, onSection }: {
  section: StudioSection | null;
  sections: LibrarySection[];
  onSection: (section: StudioSection | undefined) => void;
}) {
  const { project, userId, media, scenesByMedia } = useStudio();
  const [openId, setOpenId] = useState<string | null>(null);
  /** A scene search chosen on References, run when Find opens on it. */
  const [pendingSearch, setPendingSearch] = useState<BriefSearch | null>(null);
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
      // A link kept before is not added again (3.87); a pasted board still waits for its pins, so it notes no key yet.
      void keepOnce(project.id, userId, got.url, () => captureLink(project.id, userId, got.url, c.board), (r) => r.kind !== 'board')
        .then((kept) => {
          if (kept.repeat) { c.toast('Already kept — that link is in your library', 'info'); return; }
          const r = kept.value;
          if (r.kind === 'board') { setPastedLink({ url: got.url, board: r.board, pins: r.pins }); setAdding(true); setWriting(false); return; }
          c.onUploaded(r.media);
          c.toast('Kept in References', 'success');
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
      className={studioCss.narrowOnly}
      style={{ margin: '12px 0' }}
      options={sections.map((id) => ({ value: id, label: <>{LIBRARY_SECTION_LABELS[id].icon} {LIBRARY_SECTION_LABELS[id].label}</> }))}
    />
  );
  if (open === 'boards') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Mood boards" tool={{ icon: <LayoutGrid size={16} />, eyebrow: 'Library', purpose: 'Boards for a character, a place, a tone or a palette — pulled from the library.' }} />
        {sectionChips}
        <BoardsPanel />
      </section>
    );
  }
  if (open === 'sound') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Sound" tool={{ icon: <Music size={16} />, eyebrow: 'Library', purpose: 'Find music, place it in scenes, and keep the project’s sound.' }} />
        {sectionChips}
        <SoundSection project={project} userId={userId} />
      </section>
    );
  }
  if (open === 'pitch') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Pitch" tool={{ icon: <Maximize2 size={16} />, eyebrow: 'Library', purpose: 'Present the idea in the room, and build the pitch board: the pages you send ahead with a link.' }} />
        {sectionChips}
        {/* Under the section's header the deck and the board are the second level (3.75). */}
        <UnderTabHeaderContext.Provider value>
          <PitchSection />
          <PitchBoardSection />
        </UnderTabHeaderContext.Provider>
      </section>
    );
  }
  if (open === 'find') {
    return (
      <section aria-labelledby="library-title">
        <TabHeader id="library-title" title="Find references" tool={{ icon: <Search size={16} />, eyebrow: 'Library', purpose: 'Start from your script: each scene brings searches for music, stills, clips, films and music videos. Or look a film up by title, director or cinematographer. What you keep lands in References with its credit.' }} />
        {sectionChips}
        {f.board && <p className={studioCss.hint} style={{ marginBottom: 12 }}>Keeping to the board “{f.board}” — the board References was showing. Clear it there to keep unfiled.</p>}
        <FindReferences
          projectId={project.id}
          userId={userId}
          board={f.board}
          existingUrls={new Set(media.rows.map((m) => m.external_url).filter(Boolean) as string[])}
          onAdded={onUploaded}
          onSeeLibrary={() => goTo('references')}
          initialSearch={pendingSearch}
          format={project.project_type ?? null}
        />
      </section>
    );
  }
  return (
    <section aria-labelledby="library-title">
      <TabHeader
        id="library-title"
        title="References & Media"
        tool={{ icon: <Archive size={16} />, eyebrow: 'Library', purpose: count ? `${count} item${count === 1 ? '' : 's'}: images, clips, audio, links and notes for the look. Paste an image or a link here to keep it.` : 'Images, clips, audio, links and notes for the look and feel. Paste an image or a link here to keep it.' }}
        actions={
          <>
            <Button variant="quiet" size="sm" onClick={() => goTo('find')}>
              <Search /> Find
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
      <FromYourScript projectId={project.id} onSearch={(search) => { setPendingSearch(search); goTo('find'); }} />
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
          subtitle="Start from your script above, find stills from a film you love, upload a file, or paste an image or a link anywhere here — then link it to scenes."
          action={(<><Button variant="primary" size="sm" onClick={() => goTo('find')}><Search /> Find</Button><UploadButton onFiles={(files) => void uploader.add(files)} label="Upload files" /></>)}
        />
      ) : (
        <>
          <MediaFilters f={f} />
          {f.filtered.length ? (
            <MediaGrid items={f.filtered} onOpen={(m) => setOpenId(m.id)} sceneCounts={scenesByMedia} />
          ) : (
            <EmptyState icon={<Archive size={26} />} title="No matches" subtitle="Try another filter or search — or Find to gather more." action={<Button variant="quiet" size="sm" onClick={() => goTo('find')}><Search /> Find</Button>} />
          )}
        </>
      )}

      {openId && <MediaDetail mediaId={openId} onClose={() => setOpenId(null)} />}
      {dragging && <DropOverlay label={`Drop to upload to ${project.title}`} />}
    </section>
  );
}

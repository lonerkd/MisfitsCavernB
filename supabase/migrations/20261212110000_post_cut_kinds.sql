-- Run D D6 (backlog 3.71, owner 2026-12-11): every cut accounted for.
-- post_cuts gains a kind (rough / fine / locked / trailer / social /
-- screener / other), a parent cut (lineage: this cut came from that one,
-- same project by composite foreign key), and an optional finishing
-- deliverable it satisfies (the DELIVERABLE_KEYS vocabulary in
-- lib/os/finish.ts). Additive only: existing rows read as rough cuts with
-- no parent and no deliverable. Row security is unchanged — the existing
-- post_cuts policies cover the new columns, and the lock guard already
-- freezes a locked cut's row, kind and lineage included.

ALTER TABLE public.post_cuts
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'rough'
    CONSTRAINT post_cuts_kind_check CHECK (kind IN ('rough', 'fine', 'locked', 'trailer', 'social', 'screener', 'other')),
  ADD COLUMN IF NOT EXISTS parent_cut_id uuid,
  ADD COLUMN IF NOT EXISTS deliverable_key text
    CONSTRAINT post_cuts_deliverable_key_check CHECK (deliverable_key IS NULL OR deliverable_key IN (
      'picture-master', 'audio-stems', 'subtitles', 'captions', 'cue-sheet', 'trailer', 'key-art', 'stills',
      'press-kit', 'screener', 'social-cut', 'cutdowns', 'thumbnail', 'episode-file', 'transcript', 'show-notes', 'cover-art'
    )),
  ADD CONSTRAINT post_cuts_parent_fkey FOREIGN KEY (parent_cut_id, project_id)
    REFERENCES public.post_cuts(id, project_id) ON DELETE SET NULL (parent_cut_id),
  ADD CONSTRAINT post_cuts_not_own_parent CHECK (parent_cut_id IS NULL OR parent_cut_id <> id);

CREATE INDEX IF NOT EXISTS post_cuts_parent_fkey_idx ON public.post_cuts USING btree (parent_cut_id, project_id);

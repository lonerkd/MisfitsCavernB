# Provenance: where a thing came from, and where it went (G0 verdict: PARTIAL)

> **Superseded (2026-12-26):** direction, status and order now live in [CANON.md](../CANON.md) §1.17, §5 and §7. This file is kept as the record; where it disagrees with the canon, the canon wins.

"Provenance" and every name below that is not already on screen is a **proposal**, not an approved label.

## What exists (checked on `main` at 43cfddb8)

| Edge | Stored in | Shown |
|---|---|---|
| Thing → board branched from it | `mood_boards.origin_entity_id` (`20261219081500_board_canvas_and_tangents.sql`) | on the board ("branched from", `BoardsPanel.tsx`) and, from this slice, on the thing's card (`BranchedBoards.tsx`) |
| Board → board | `mood_boards.parent_board_id`, `folded_at` | the board's trail (`BoardsPanel.tsx`) |
| Script → script | `scripts.branch_of` | "A branch of" (`ScriptBranches.tsx`) |
| Cut → cut | `post_cuts.parent_cut_id` | "from Rough v2" (`lib/studio/cuts.ts` `lineageLabel`) |
| Reference → its outside source | text in `media.notes` (`lib/references/films.ts` `stillNotes`, `open-sources.ts`) | wherever the notes show; not a field |
| Thing ↔ thing | `links` (`kind` "about", "mentions", or "reference" from a script to an ad reference; who and when) | the card's connected lists. **An association, not an origin: it must never be shown as "came from".** |

## What is absent
No record says that a jotted spark became a reference, a reference fed a concept, or a concept became a piece of craft. "Spark" is a
lifecycle stage (`lib/os/lifecycle.ts`), not a thing. `intake_items` has no pointer to what an item turned into. Nothing here can be
derived after the fact without guessing, so nothing should be drawn as if it were known.

## Gates (nothing below is built)
- **P1, owner: what counts as "came from".** Proposed: only a press that makes one thing from another writes it (branch, promote,
  "use this as"), never a link and never a guess or an auto-draft.
- **P2, owner: the names.** Proposed: "Came from" and "Went into"; no screen called "Provenance".
- **P3, migration (after P1):** a `links.kind = 'from'` row, written by those presses, with a persona test (crew see only what they can
  see; an outsider nothing). Outside sources get `media.source_name` / `source_url` in place of notes text.
- **P4, view (after P2 and P3):** the card grows "Came from" above "Went into", whole-row presses, no graph picture.

## Census: records that name a thing without linking it (2026-12-25)

| Record (field) | Names | Now | Why, or what gates it |
|---|---|---|---|
| Comms (`to`) | person, vendor | **closed**: `person_id` / `vendor_id` on one exact name | rows written earlier: backfill (M2) |
| Gear (`owner`) | vendor, person | **closed**, same rule | M2 |
| Claims (`date`, from a wrap) | shoot day | **closed**: `shoot_day_id` | M2 |
| `character_arcs.scene_ref` | scene | gated | no id column (M1) |
| `jobs.character_name` | character | gated | no id column (M1) |
| `project_beats.scene_number` | scene | gated | no id column (M1) |
| `budget_items.lab_person` | crew member or character | gated | no id column; the Labour writer keys on the name, so it changes in the same PR |
| `casting_*.character_name`, `call_sheet_calls`, `project_audio_references.for_scene` | character, scene | already linked | each has `character_id` or `scene_id` beside the text |
| `breakdown_elements.assigned_to` | person | already linked | it is a profile id |
| `vendors.contact`, `project_locations.contact`, `signing_requests.signer_label`, call sheet hospital | outside people and places | not a link | no record in the project to point at |
| Reference credit (`media.notes`) | outside source | gated | free text; P3 adds columns |
| Cut → the cuts made from it | cut | not built | the child's "from …" is on the same screen |

## Gated migration spec (owner applies)

**M1 is written** as `20261226200000_link_id_columns.sql` (not applied). The file is the truth: it also adds the CHECK that a job
with a `character_id` has a `project_id`. After it is applied: the app writes the ids when a beat, arc or casting call is saved.

**M1, scene and character ids.** Each foreign key is composite on `(id, project_id)`, so the database refuses another project's row.
No policy changes: a new column is covered by its table's existing policies.

```sql
ALTER TABLE public.character_arcs ADD COLUMN scene_id uuid;
ALTER TABLE public.character_arcs ADD CONSTRAINT character_arcs_scene_fkey FOREIGN KEY (scene_id, project_id)
  REFERENCES public.scenes(id, project_id) ON DELETE SET NULL (scene_id);
ALTER TABLE public.project_beats ADD COLUMN linked_scene_id uuid;
ALTER TABLE public.project_beats ADD CONSTRAINT project_beats_scene_fkey FOREIGN KEY (linked_scene_id, project_id)
  REFERENCES public.scenes(id, project_id) ON DELETE SET NULL (linked_scene_id);
ALTER TABLE public.jobs ADD COLUMN character_id uuid;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_character_fkey FOREIGN KEY (character_id, project_id)
  REFERENCES public.characters(id, project_id) ON DELETE SET NULL (character_id);
CREATE INDEX character_arcs_scene_idx ON public.character_arcs (scene_id, project_id);
CREATE INDEX project_beats_scene_idx ON public.project_beats (linked_scene_id, project_id);
CREATE INDEX jobs_character_idx ON public.jobs (character_id, project_id);
```

Backfill, only where exactly one row matches (never a guess):

```sql
UPDATE public.character_arcs a SET scene_id = s.id FROM public.scenes s
 WHERE a.scene_id IS NULL AND s.project_id = a.project_id AND btrim(a.scene_ref) = coalesce(s.scene_label, s.scene_number::text)
   AND (SELECT count(*) FROM public.scenes x WHERE x.project_id = a.project_id
        AND coalesce(x.scene_label, x.scene_number::text) = btrim(a.scene_ref)) = 1;
-- project_beats: the same statement on scene_number -> linked_scene_id.
UPDATE public.jobs j SET character_id = c.id FROM public.characters c
 WHERE j.character_id IS NULL AND c.project_id = j.project_id AND upper(btrim(j.character_name)) = upper(c.name)
   AND (SELECT count(*) FROM public.characters x WHERE x.project_id = j.project_id AND upper(x.name) = upper(c.name)) = 1;
```

Jobs can be public: the applying PR must show a persona test that an outsider reading a job learns nothing from `character_id`.

**M2, backfill of the records closed above.** Data only, on `production_records`: for `comms` (`data->>'to'`) and `gear`
(`data->>'owner'`) set `vendor_id` or `person_id` on one exact name (a person must be on the project), and for `claims`
(`data->>'date'`) set `shoot_day_id` when one shoot day has that date. It changes live rows, so it waits for the owner.

**M3, origin (waits on P1).** `links.kind` is free text, so writing `'from'` needs no migration, only the decision.
`media.source_name text` and `media.source_url text` are the one schema change P3 needs.

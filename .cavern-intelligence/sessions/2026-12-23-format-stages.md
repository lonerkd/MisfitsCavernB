# Session - 2026-12-23: edit a format's stages in Admin > Formats (BACKLOG 3.58)

An admin can add, rename, reorder and remove a format's stages, set each one's phase and pick its milestones. Validation (`lib/formats/check.ts`) stays inside the column's limits and refuses a stage that could never show. No migration (`20261220110000` already has the column). Milestones an admin added elsewhere are kept and shown by id, but cannot be picked here.

VERIFIED_LINE

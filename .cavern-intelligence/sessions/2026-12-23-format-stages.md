# Session - 2026-12-23: edit a format's stages in Admin > Formats (BACKLOG 3.58)

An admin can add, rename, reorder and remove a format's stages, set each one's phase and pick its milestones. Validation (`lib/formats/check.ts`) stays inside the column's limits and checks milestones against the Admin > Path rules in force. Stages are written only when edited. No migration (`20261220110000` already has the column). A switched-off or removed milestone already on a stage is marked as such.

VERIFIED_LINE

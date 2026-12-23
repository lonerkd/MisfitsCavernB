# Permits have one home: Paperwork — Dec 5, 2026

The first overlap in step (d) of the plan "Production tools by workflow stage". Permits
were kept in three places: Locations (a needed / applied / granted state per place),
Paperwork (permit documents with a file, an end date, the "still needed" list) and the
Permits tool (a loose list in `production_records`, kind `permits`). The owner chose
Paperwork as the one home (decision card, 2026-12-05).

- `PermitView` is now `PaperworkView only="permit"`: the same documents, gaps and add
  form, narrowed to permits. Locations keeps its permit state; Paperwork already read it.
- What the old tool suggested is kept: exteriors in the script that nobody has checked
  for a permit show under "Still needed" with an Add.
- `OlderPermits`: the entries of the old list show once, with "Copy all into Paperwork".
  Each becomes a permit document (pending stays pending, approved and expired become
  granted with their end date, issuer as the party, the place linked by name). The old
  entry is kept and marked `copiedTo`, so nothing is deleted or copied twice.
- `PermitsFromLocations` is gone. `crew-records.spec.ts` used Permits as its example of
  a crew-writable list; it now uses Location scouts. `production-from-script.spec.ts`
  looks for the exterior under "Still needed".

Checked: typecheck, lint, the unit suite, `next build`; a conversion test pins the
copy (`OlderPermits.test.ts`).

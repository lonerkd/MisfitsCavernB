# Handoff after the launch-gaps batch (2026-12-06)

STATE item 1a now lists what #1013 built and what is still open on the film launch list. Learned: this container cannot start the local Supabase stack (image pulls are refused by the proxy and rate limited), so browser specs and migrations (fingerprint, types) cannot be produced here; the browser specs in #1013 (`project-manager`, `onset-day-path`) were written and typechecked but not run. Run them in the nightly or on a machine with Docker before trusting them.

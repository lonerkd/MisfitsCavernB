# 2026-12-19: the Studio names the open project in every section

**Ask:** the live walkthrough of the creative core (coordinator, 2026-12-19) found that outside Home nothing in the Studio said which project was open.

**Built:** the breadcrumb reads Studio › *project* › section › tool in every section, on desktop and phone; the project's name links to its project page, an empty title reads "Untitled project", and a long one is cut with an ellipsis (the full name is its tooltip). `components/studio/StudioSections.tsx` (`StudioBreadcrumb` takes `project`), `app/(suite)/studio/page.tsx`, `studio-page.module.css` (`.crumbProject`). Test: `components/studio/StudioBreadcrumb.test.tsx` (the name and link, the pack's word for the section, an untitled project). `e2e/studio-ia.spec.ts`'s breadcrumb check (`/Studio.*Write.*Scenes/`) still holds.

**Also:** the migration of #1246 (`20261219120000_pack_shaped_core`) is on production and staging (read back on production: every reshaped row as written, Feature unchanged), and the drift check was dispatched.

**Not verified:** a real screen (no browser reaches this container).

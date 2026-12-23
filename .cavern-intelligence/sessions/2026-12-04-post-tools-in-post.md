# The post tools open in Post — Dec 4, 2026

Step 2 of the owner-approved plan "Production tools by workflow stage". Editorial
handoff, Sound spotting, Music cues & licensing and VFX shots now open in the
Post tab, beside cut review and the finishing path that reads them. Before,
the finishing path's Go for the VFX, mix and music steps sent people back into
Production to do post work.

- `lib/os/progress.ts`: `POST_VIEWS`, `isPostView`, `studioTabFor`. The four stay
  Production views by id (role suites, workflows, presence and print name them
  so); only where they open changed. `placeHref` and the Studio's `useTab` send
  any `tab=production&view=<post tool>` to `tab=post`, so notifications already
  sent, bookmarks and every Place that still says production land right.
- Post shows the four as chips after Finishing path. They are not locked to the
  post-production phase when opened (they never were: VFX is planned in prep and
  dailies go to the editor during the shoot). Presence keeps `production:<id>`.
- Production's All tools list keeps them under After the shoot, marked "in Post";
  a click opens them there.
- `lib/os/finish.ts` places and the editor-package notification link say post.

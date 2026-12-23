# Story & World get a Studio tab of their own — Dec 5, 2026

Step 4 of the owner-approved plan "Production tools by workflow stage" (owner: Story
and World get "their own" tab, with the Library for references). Same pattern as the
post tools in Post (#962):

- `STORY_VIEWS` (`story`, `world`) and `isStoryView` in `lib/os/progress.ts`;
  `studioTabFor` sends them to the new `story` Studio tab, so an old
  `?tab=production&view=story|world` link, a milestone's Go and the brain's places all
  land there. They stay Production views by id (roles, workflows, presence, print).
- `components/studio/tabs/StoryTab.tsx`: Story and World chips, and **References in
  the Library** that opens the Library tab. The tab sits after Library, is hidden for
  a notes project like Production, and opens with the beat board's phase
  (`STUDIO_TAB_TOOL.story`).
- Production now opens on the Breakdown when no view is named (it opened on Story).
  The split-view surfaces and the pocket's saved places follow: a bare Production link
  is the Breakdown, the story surface is `?tab=story`.
- Production's All tools list still lists Story and World, marked "in Story & World".

Checked: typecheck, lint, the unit suite (573 files), `next build`. One spec now
asserts that an old story link lands in the new tab (`character-cards.spec.ts`); the
notes spec lists the new tab. Not looked at in a browser: the local stack cannot pull
its images here and Vercel's daily deploy limit blocks the preview; the owner checks it
on the live site after merge (his call on #958, #962 and #964).

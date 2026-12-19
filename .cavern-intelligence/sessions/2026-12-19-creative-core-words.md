# 2026-12-19: the creative core, stream A — words and first impression (3.80)

**Owner asks:** "Too film focused again, the cavern needs to BE the peak … the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind", then "let's get started building the whole of it asap". Stream A of [plans/2026-12-19-creative-core.md](../plans/2026-12-19-creative-core.md), built on the plan's suggested answers (decision 7 for the line under the name; Peter picks the final words).

## Changed

- **One line, said one way** (`components/landing/words.ts`): "The creative space for every part of any project, the hardest parts included." It is the page description (`app/layout.tsx`), the landing's visible line and its screen-reader heading (`Hero.tsx`, `app/(suite)/page.tsx`), the share card (`opengraph-image.tsx`) and the "Made in" line on a shared project.
- **Welcome asks "What are you making?"** (`app/(suite)/welcome/making.ts`, tested in `making.test.tsx`): ten kinds of work (film or series, music, a book, design or art, a podcast, videos for online, a game, writing for online, ads and copy, a space for ideas), each picking the format that fits from `project_formats` (Music, Book and Design start in their own format once stream C adds it, in Other until then). "Where is it now?" keeps the film words for a film and reads Just an idea · Making it · Finishing it · Sharing it for everything else; a stage the format skips folds into the phase before it; a Notes space shows none. The pitch's placeholder follows the kind, the film's "Logline" is "In one sentence" elsewhere, and the title placeholder no longer names one of the owner's projects. The paths read Find work, Meet other creatives, and people (not productions) find you.
- **Home and landing:** "People open to work", "Scripts & writing", "Collaboration", "Showcase", the live totals as creatives, scripts and projects.
- **Public pages:** a shared project's credits read "Cast & crew" only when it has a cast, otherwise "Credits"; a person's page and the portfolio directory speak of makers and creatives; the privacy page's product sentence (lawyer review still pending, BACKLOG §1).
- **Docs:** README's line, RULES "What this is", `overview-and-goals.md` §1.
- **Guard** (`components/landing/words.test.ts`): "filmmaker" and "production suite" appear only in seven listed film contexts, each with its reason, and a file that stops needing the words must leave the list.

## Decided

- Film keeps its own stage words ("Planning the shoot", "In the edit"): the plan's "film loses nothing".
- The stage chips and the kind cards share one radio button (`Choice` in the welcome page) so the primitive-adoption and chip ratchets do not grow; the chips moved onto the spacing scale (design census −2).

## Not verified

- Not looked at in a browser: this container has no browser and cannot pull the local Supabase images, and welcome needs a signed-in account. The e2e specs touched (`onboarding`, `community-page`, `community-personas`, `home-routing`) were updated and not run.

## Left

The command palette's "Production suite" and "Filmmakers…" hints (stream E owns `CommandPalette.tsx`); the press kit's "Filmmaker" heading (`lib/credits/core.ts`); the craft step's list stays film crafts until stream C adds the others.

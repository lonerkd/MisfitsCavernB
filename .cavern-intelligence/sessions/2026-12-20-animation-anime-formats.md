# 2026-12-20: Animation and Anime as formats (brief/guide redesign, Slice 3)

**Owner ask:** finish the Brief's specced work, Animation and the Japanese anime format first (owner decisions 2026-11-26: both formats, stages extend the spine).

**Built:** migration `20261220100000_animation_and_anime_formats` (two `project_formats` rows with their own phase words; five brief questions `anim_medium`, `anim_shape`, `anim_lead`, `voice`, `anime_run`, asked only of those formats; `style`, `capture`, `locations`, `dailies`, `shoot_days` and `frame_rate` skip both, merged into `not_formats`). App: nine guide steps (series composition, storyboard, design, layout, key animation, in-betweens, colour, compositing, dubbing), the `animation` and `anime` workflows with `pickWorkflow` routing (a crew member still gets the on-the-crew guide), and `FORMAT_OVERRIDES` for both: Anime asks the voice question as prelay (presco) / post-sync (afureko) with the core option ids.

**Verified:** 803 unit tests in the touched areas, `tsc`, lint (0 errors). New tests pin the routing, the step order, no set steps, the anime terms and the voice override ids.

**Not verified:** the migration has not been applied to a database yet (apply to production, then staging, then dispatch the drift check); an Anime project's Path has not been looked at in a browser.

**Follow-up in the same PR:** the catalogue test (`tests/integration/brief.test.ts`) found that "Key animator" and "In-betweener" are not crafts, so the technique options no longer imply them (VFX artist and Voice actor exist). The project's phase bar (`PhaseTimeline`) now reads a format-renamed phase in the format's own word (an anime's "Animation", a podcast's "Recording") instead of the spine's Write/Prep/Shoot; pinned by a test.

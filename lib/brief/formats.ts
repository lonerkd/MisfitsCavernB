// Format modules for the brief: how each format rewords the shared
// catalogue in its own production language (brief/guide redesign, Slice 1).
//
// The core catalogue (public.brief_questions) is worded for live action.
// An entry here overrides a question's label, hint or options for one
// format — or stops the format being asked it at all. This is the brief's
// counterpart to the guide's per-workflow step overrides
// (lib/guides/workflows): presentation only. Keys and option ids are the
// catalogue's own, answers are stored against them unchanged, and the
// admin catalogue stays the single source of the core wording.
//
// Formats with no entry ask the core catalogue verbatim.

import type { FormatQuestionOverrides } from './core';

/**
 * A format's pace against the budget tier's pages a day (brief Slice 5). The tier is worded for scripted live action; a format
 * that shoots slower or faster scales it. A default, not a measurement: documentary shoots (interviews, set-ups around people who
 * are not actors) are taken at 0.7 of the tier's pace; formats not named here keep the tier's pace.
 */
export const FORMAT_PACE: Record<string, number> = { Documentary: 0.7 };

export const FORMAT_OVERRIDES: FormatQuestionOverrides = {
  // A music video is built around the track: the song is the script, the
  // shoot is a day or two, and nothing is measured in pages.
  'Music Video': {
    target_runtime: {
      hint: 'The track sets the length — the edit is built around the song, so aim for its running time.',
    },
    budget_tier: {
      hint: 'Sets the pace the schedule expects — how much of the video you can get through in a shoot day.',
    },
    shoot_days: {
      hint: 'How many days you’re giving the shoot.',
    },
    music: {
      label: 'The track',
      hint: 'The song the video is built on.',
      options: {
        score: { label: 'An original track' },
        licensed: { label: 'A licensed track' },
        library: { label: 'A library track' },
        mix: { label: 'A mix of tracks' },
      },
    },
    finishing: {
      hint: 'Pick what the video gets before it’s done.',
    },
  },

  // A game is built, not shot: no camera style, no dailies, and nothing
  // exterior to light at night.
  'Video Game': {
    style: { hidden: true },
    dailies: { hidden: true },
    needs: {
      label: 'Anything special to build?',
      options: {
        night: { hidden: true },
      },
    },
  },

  // A blog is written, not shot: the same set-bound questions drop out.
  'Blog / Newsletter': {
    style: { hidden: true },
    dailies: { hidden: true },
    needs: {
      label: 'Anything special involved?',
      options: {
        night: { hidden: true },
      },
    },
  },

  // Drawn films: nothing is shot, so the set questions drop out and the
  // voices are asked in the animator's order.
  Animation: {
    voice: {
      hint: 'Recorded first, the animators draw to the performance; recorded last, the actors match the picture.',
    },
    target_runtime: { hint: 'Animation is priced by the minute: the length sets the cost more than anything else.' },
    budget_tier: { hint: 'Sets the pace the schedule expects, in cuts finished a week rather than days on a set.' },
  },

  // Japanese anime uses its own words for the same answers (the keys and
  // option ids are the core catalogue's, so one answer reads in both).
  Anime: {
    voice: {
      label: 'Voice workflow',
      hint: 'Prelay (presco) records voices against the storyboard before a frame is animated; post-sync (afureko) dubs them to the finished cut.',
      options: {
        prelay: { label: 'Prelay (presco)' },
        postsync: { label: 'Post-sync (afureko)' },
        mixed: { label: 'Both, by scene' },
      },
    },
    target_runtime: { hint: 'An episode runs about twenty-four minutes with the opening and ending.' },
    budget_tier: { hint: 'Sets the pace the schedule expects, in cuts finished a week.' },
    music: { label: 'Music and songs', hint: 'The score and the opening and ending themes.' },
  },
};

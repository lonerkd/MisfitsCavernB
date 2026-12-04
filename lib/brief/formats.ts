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
};

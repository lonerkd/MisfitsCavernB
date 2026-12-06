# Deliverable spec checks (2026-12-06)

Launch gap "nothing checks a file against a spec". `lib/os/deliverable-specs.ts` checks the library file attached to a finishing-path deliverable against what that deliverable usually is (picture master HD landscape, trailer up to 3:30, social cut vertical and up to 1:30, cut-downs up to 0:30, stems and episode file audio, subtitles and captions `.srt`, key art and thumbnail images). It reads only the media row (kind, width, height, duration, name), so nothing is fetched; a file with no known size says so instead of failing. The result shows under the step in the Finishing path and never blocks ticking it. External links are not checked.

Left: loudness, frame rate and codec need a real probe of the file (not in the library row).

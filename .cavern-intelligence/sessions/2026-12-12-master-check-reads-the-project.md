# 2026-12-12 — The master check reads the project (3.63, film launch list)

Owner Dec 12: build the half-built and specced work, film first. The film
launch list's finishing line had four named leftovers on the master file
check; three are built here.

## Shipped
- **MKV and WebM headers** (`lib/media/matroska.ts`): codec (a ProRes track
  by its own profile), frame rate from `DefaultDuration`, size, sound codec,
  channels, sample rate and length, read from the first 4 MB, following the
  SeekHead when the tracks sit further in. `probeMedia` sniffs the file and
  hands it over. An MXF is named as one and not guessed at.
- **True peak** (`truePeak` in `lib/media/loudness.ts`): 4× oversampling with
  a windowed-sinc interpolator (BS.1770-4 Annex 2's method, within about
  0.2 dB of its reference filter); the check holds the true peak, not the
  sample peak, to the ceiling.
- **The project's own targets** (`deliveryTargets` in `lib/os/master-spec.ts`):
  the brief's frame rate, frame (`aspect`: a wider film in a 16:9 frame is
  noted as letterboxed, a sideways file is a problem), sound mix (stereo 2,
  5.1 six channels) and release (`platforms`: TV broadcast -24 LUFS and
  -2 dBTP, online only -14 LUFS, otherwise -24 and -1). Unanswered questions
  keep the usual numbers. `FinishingPath` passes the progress context's
  answers to `FileCheck`.
- **The `frame_rate` question** (migration `20261212100000`, catalogue data
  only): pre-production, nine standard rates, not asked of a podcast. Persona
  test `tests/integration/brief-frame-rate.test.ts`. **Apply to production
  then staging after merge** (no schema change, so drift is unaffected).
- Stale docs fixed: 3.63 slice 3's "pass the answers to the evaluators" was
  already true (`readSignals` carries `answers`).

## Left
MXF headers (KLV, a picture descriptor); loudness for files over 300 MB
(decoding needs the whole file in the browser).

## Verified
See the PR's `Verified:` line.

# 2026-12-12 — "Check the file" reads an MXF master

**What:** the finishing path's "Check codec, frame rate and loudness" used to stop at an MXF ("cannot be read here yet").
`lib/media/mxf.ts` now reads its header partition (SMPTE ST 377-1): the partition pack says how many bytes of header metadata
follow, and the picture and sound descriptors in it give the codec (ProRes by profile, DNxHD / DNxHR, JPEG 2000, H.264,
H.265, MPEG-2, uncompressed), frame rate, stored size (doubled for separate fields), channels, sample rate and length. Only the
first 512 KB is fetched, more only when the header says it is longer (up to 16 MB), so a master of many gigabytes is probed by
range reads. A file whose header names no picture or sound (an open, incomplete header) is reported as unreadable, never guessed.
The probe's container gains `mxf`; `master-spec.ts` checks it like any other (ProRes and DNx are master codecs already).

**Loudness:** not measured for an MXF: browsers cannot decode its sound, so the check says so instead of downloading the file for
nothing.

**Verified:** `lib/media/mxf.test.ts` (6 cases on hand-built KLV files: ProRes HQ with broadcast wave at 23.976, DNxHD
interlaced, AES3 sound alone, an empty header, a file that does not open with a header partition, the codec labels) and the
existing probe tests; typecheck, lint, full unit suite, build. Not verified: a real camera or editing-app MXF; the fixtures follow
the standard's keys and tags, and a real file may carry descriptors this reader skips (a multiple descriptor's sub-descriptors are
read because they are ordinary sets in the same metadata).

**2026-12-19, brought up to date with `main`:** a partition pack too short to hold its header byte count (+32..+40) now reads as unreadable instead of throwing a RangeError from the DataView; a test pins it.

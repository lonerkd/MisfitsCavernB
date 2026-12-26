# The Cavern experience — an explorable cave that listens (sketch, 2026-11-08)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

Owner brief: "I usually have Wallpaper Engine, but a cavern version synced to my stuff and my Spotify can be great. You should be able to explore the cave with simple arrow keys or hold-to-guide, so when I'm bored I have an inside distraction while listening to music and can just zone out. Like the no-wifi game from Chrome: while it's AFK it does its own interactive journey."

Nothing here is built. It replaces the current full-screen cavern (`CavernVisualizer`: a static cutout of black spikes and one orange glow, which the owner called ugly).

## What it is

A calm, endless, side-on **flight through a procedurally generated cave**, drawn in layers so it has depth. You steer a small light (a lantern spirit) with the arrow keys, or hold a direction (or hold the mouse / a finger) and it drifts toward it. **There is no fail state** and no score you must chase: it is for zoning out. Leave it alone for a few seconds and an **autopilot** takes over and flies its own wandering route; touch any key and control is yours again, with no jerk. The music is yours (Spotify, already playing); the cave only watches it.

## The honest limit on "synced to Spotify"

Spotify does not hand a web page the audio. The Web Playback SDK plays protected audio the page cannot read, and the track-analysis endpoints (beats, loudness, energy) are closed to new apps. So a cave that visibly beats in time with the kick drum **cannot come from Spotify alone**. What can be real, in three levels (each stands on its own):

1. **Always on: synced to the player's state.** Play and pause (the cave breathes in and settles), track changes (a slow transition to a new cave), the song's progress (the journey has a shape: a long tunnel that opens into a chamber near the end), the album art's colours (the light takes the cover's palette), and a **seed from the track id** so the same song always makes the same cave. This is real data, available now through `useSpotify()`.
2. **Opt-in: real audio reactivity.** The browser can analyse whatever the computer is playing if the person chooses to share it: `getDisplayMedia({ audio: true })` ("share system audio" on Windows Chrome / Edge, or this tab) into an `AnalyserNode`, then a frequency read each frame (bass pushes the glow, highs shimmer the spores, a beat flash). This is the same way web visualisers work. It needs a prompt every session, and **whether it hears Spotify's protected in-page audio is unverified** (system audio capture should; tab capture of protected audio may be silent): the first build tries it and says plainly when it hears nothing. Microphone is a crude last resort and not recommended.
3. **Your stuff: the project.** With a project active, the scenes' moods and the tracks tagged to scenes colour the world. A song tagged to a Dread scene turns the cave dark red; Quiet is cold blue-grey; the scene's heading is carved faintly into a rock face you pass; characters can be the fireflies. The journey can follow the script's own timeline (the Scenes timeline's length and moods) so a film's shape becomes a flight. All of it is data the suite already has.

## Playing it

| Input | Does |
|---|---|
| Arrow keys / WASD | steer (up and down move the lantern, left and right set the pace) |
| Hold a direction, hold the mouse, or hold a finger | drift toward that point, smoothly |
| Space | a gentle pulse of light (lights nearby spores, costs nothing) |
| Esc, or the corner button | leave |
| Nothing for ~6 s | the autopilot flies its own route; any input hands back at once |

- **No fail state:** the walls steer you softly away (a magnet, not a crash). Zoning out is the point.
- **Spores to find:** drifting lights you can brush for a soft ripple of colour; nothing is counted unless a quiet "caves explored" tally in a corner is wanted (a question below).
- **Reduced motion** (`prefers-reduced-motion`): slower drift, no pulses, no flashes; never more than three brightness changes a second.

## How it is made

- **Canvas 2D, layered parallax** (no WebGL needed): far rock, mid rock, near rock and a foreground, each a different speed, blurred and fogged by depth; **rim light** along the rock edges from the lantern; drifting mist; spores and dust; a soft off-centre glow. This is what turns "cutout" into "cave".
- **Procedural and seeded:** the cave is generated in chunks ahead of the lantern from seeded noise, so the same seed (the track id) is the same cave and it never ends. Left alone, the autopilot follows the cave's own centre line with a slow wander; control hands back by blending, not snapping.
- **Cheap:** one `requestAnimationFrame` loop, paused when the tab is hidden, drawn at a capped resolution on weak devices; a frame budget measured on the phone audit.
- **Where it lives:** the full-screen button on the Sound deck and the corner player opens it (today's cavern), and it is also its own route, `/cavern`, with the chrome hidden and the cursor auto-hiding, to leave on a second monitor. Because it is a web page, it can also be loaded as a **web wallpaper in Wallpaper Engine** (it supports web content); that is a use, not a feature we build, and is unverified here.
- **Phone:** touch to guide, landscape is the good orientation, no audio capture (mobile browsers do not offer it), so levels 1 and 3 only.

## Build order (each ships on its own)

1. **The cave itself, and the autopilot** (S/M): the layered generated cave with rim light, mist and spores, seeded from the track id, coloured by the album art, breathing with play/pause, journey shaped by song progress. Replaces `CavernVisualizer` with no new controls yet. Unit tests for the generator (same seed, same cave; chunks join), a spec that it opens and closes.
2. **Steering** (S): arrow keys, hold-to-guide with mouse and touch, the soft wall magnet, the autopilot handover both ways. Tests for the control law (no snap; idle starts the autopilot; input stops it).
3. **Your stuff** (S/M): project mood colours, the scene headings carved in the rock, the Scenes timeline as the journey's shape.
4. **Audio reactivity** (M, opt-in): `getDisplayMedia` audio into an analyser; a plain "I can't hear anything" state; tested with a fake audio source, honestly marked as unverified against real Spotify audio until the owner tries it.
5. **`/cavern` as a wallpaper route** (S): chrome hidden, cursor auto-hide, remembered settings.

## What this does not do

- It does not play sound of its own (the music is Spotify's), and it does not claim to be beat-synced when level 2 is off or hears nothing: the cave says which level it is running at in a small corner label.
- It is not a game with enemies, levels or a fail state.
- It does not read or transmit the captured audio: analysis stays in the browser and nothing is stored.

## Decisions (owner, 2026-11-08)

1. **The audio-share prompt is acceptable** (level 2, opt-in), still to be built.
2. **A tally:** left to Claude: a quiet "N m in" reading, shown with the controls, never stored.
3. **The runner is a stick-figure ninja, like the mobile ninja games, running with a lantern in its right hand through dark caves that vary.**
4. **Side-on.** The owner's vision was first-person but worried it was too hard and too heavy for the site; a figure seen running is side-on by nature, and the layered depth gives the feel. First-person stays a possible later mode, not planned.

**Built 2026-11-08 (steps 1 and 2, with the figure):** the seeded cave (`lib/cavern/cave.ts`: four kinds of place, tunnel, chamber, crawl and teeth, blended; always room to run), the runner and autopilot (`runner.ts`), drifting specks (`spores.ts`), the cover's colour (`palette.ts`), and the renderer (`components/shell/cavernScene.ts`: three cave layers, the dark that only the lantern lifts, a lit rim, the figure with its scarf). Arrow keys or WASD, or hold the mouse or a finger; right faster, left slower, up leaps, down crouches; idle for 6 s and it runs its own route, input takes it back without a jerk; the cave is seeded by the song and a new song blends in beyond the screen edge. Level 1 sync (state, seed, cover colour, strolling when paused). **Built 2026-11-08 (steps 4 and 5):** a "Listen to the music" button (only where the browser can share audio: desktop Chrome / Edge): `getDisplayMedia` into an analyser (`lib/cavern/capture.ts`, `audio.ts`: bass, mid, treble, a beat from sudden rises of the bass); the lantern flares on a beat and breathes with the loudness, the rock rim and the specks brighten; it says when it hears nothing ("share a tab or the screen with audio"), never starts on its own, drops the video track at once, stores and sends nothing, and lets go when the cave closes or the share ends. `/cavern` is the cave as its own page (auth-gated, browser-only), with a "Cavern page" link on the deck. **Left:** the project's moods and the Scenes timeline as the journey (step 3), the song's progress shaping the journey, the runner's pace following the tempo, remembered settings on `/cavern`, and a look at it on the owner's screen and phone. **Unverified:** whether a share carries Spotify's protected in-page audio (system audio on Windows Chrome should; a tab share may be silent): the cave says so when it hears nothing.

## Questions for the owner (answered above)

1. **Is the Level 2 prompt acceptable** (the browser asks to share audio each session), given it is the only way to a real beat? Or is state-synced (levels 1 and 3) enough?
2. **A quiet "caves explored / distance flown" tally** in a corner: wanted, or nothing counted at all?
3. **The lantern spirit**: a plain glowing light, or something with a little character (a small creature, a drone, a paper boat on an underground river)?
4. **Side-on flight** (what is sketched) or a **first-person tunnel** (more immersive, harder to steer and to make look right)?


## Update (2026-11-10): the corner window, the first person, fullscreen and the pointer

Owner (2026-11-10): make first person happen, fix fullscreen and the mouse, and a small version that stays while you work; every decision left to Claude. **Decided:** (1) **First person is a second view, not a replacement**: the runner stays the default (the owner chose side-on on 2026-11-08), and **Dive** (a grey blob falling down a shaft, tiles rising towards you, bounce and steer) sits beside it behind Run / Dive, remembered on the device. It keeps the plan's promises: no fail state (a long fall sets you back on the last tile), an autopilot after 6 s, the shaft seeded by the song and tinted by the cover, the beat flash when listening. (2) **One cavern for the suite, in the corner or full screen**: it lives in the layout (`CavernProvider`, `CavernHost`) so leaving a page does not end it; Minimise (or Esc) shrinks the same cave to a window bottom right above the island (it is one component whose `variant` changes, so nothing restarts); the corner window takes no keys, so typing and shortcuts under it are untouched. The island holds the music already, so the corner window is the only new surface. (3) **Fullscreen** is the browser's, as a button (F) on top of the overlay, never automatic, and leaving it (Esc or the browser's control) leaves the cave open; before, leaving fullscreen closed the whole cavern. (4) **The mouse steers by hovering**: no click, no capture, still an ordinary pointer for the controls; it lets go on leaving the cave and after 2 s without moving (a resting pointer must not steer for ever or keep the autopilot off); a finger or pen guides while held.


## Update (2026-11-15): step 3 built, the project's journey

**Built:** with a project open, the Run cave follows the project's scenes in order while the song plays. The first script's scenes become sections (`lib/cavern/journey.ts`, pure and seeded: `journeyFromScenes` uses the Scenes timeline's own lengths from `lib/audio/timeline.ts` and each scene's mood from `lib/spotify/moods.ts`); each mood makes a kind of place (Dread, Suspense and Grief a low crawl; Action and Neon teeth; Romance, Wonder, Comedy and Dawn a chamber; Night, Dusk and Quiet a tunnel), laid along the cave by `makeCave(seed, zones)` (the rock's detail is still the song's seed; without zones the cave is exactly what it was). The light is the scene's mood colour over the cover's, eased across scene boundaries. **The song's progress decides where in the journey it is:** the journey is as long as the song at the runner's own pace; the figure's speed is scaled (0.55x to 1.7x, `journeyPace`) to keep it with the song, so steering still works but the song wins; a seek, a song change or switching back from the Dive further than 8 screens away rebuilds the journey at the figure (blended beyond the screen edge, like a new song) instead of sending it chasing. The Dive takes only the light (its shaft is not a line of x, so its shape stays the song's). With no project, no scenes or an unknown song length, nothing changes: the cave is today's. **The honest label:** a line under the controls (`describeSync`) says which levels are running and why the project's level is off, and when it is on it says which scene and that the scenes are laid along the song by their length, not by the film's cut. Hook: `lib/cavern/useJourney.ts`.

**Left:** the scene headings carved in the rock and characters as fireflies (step 3's other half); the tracks tagged to a scene colouring that scene's section; a choice of script when a project has several (today the most recently changed); the figure's pace following the tempo; the Dive's shaft shaped by the journey; and the owner flying it (the loop's wiring is covered by unit tests of the pure functions and a render test, not by a browser run; the canvas cannot be driven in jsdom).

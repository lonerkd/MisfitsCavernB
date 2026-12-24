# 2026-12-24: the first tap lands (BACKLOG 3.44)

On a phone, a field with focus makes the bottom bar step aside. Pressing a button near the foot of the screen took that focus away, the bar came back between press and release, and took the release, so the click went to nothing. The island already waited (`lib/island/after-press.ts`); the bar and the keyboard handler now do too, through `lib/os/useBarAside.ts`.

**Verified:** see the PR's Verified line.

# 2027-01-01 — a link to one character or one scene opens on that card (3.75)

Follows `2027-01-01-guidance-anchors-call-sheets.md`. `lib/os/anchors.ts` spells the addresses (`character-<name>`, `scene-<id>`) for the card and the link alike. Character cards (`CharacterBible`) carry the id, and the Scenes tab's cards already did; each list scrolls to the linked card once it has drawn, including a card inside the long cast's scrolling window. `useArriveAtAnchor` now looks for the part for up to about two seconds (lists draw after their data), opens a collapsed `<details>` around it, and focuses it.

A real link: the "In the cast, in no scene" finding of the project check (`ProjectConsistency`, on the editor) gains "Open <name> in Characters", which goes to `/studio?tab=story&section=characters#character-<name>`. Nothing links to one scene yet (the scene findings open the editor), so Continuity gets no anchor until something does.

Verified: see the pull request.

# 2026-12-25: Capture, from one press to a saved thought (3.87)

Walked the phone's Capture flow in a browser on the local stack. It saved notes and links when the person picked the project by hand, which is what `mobile.spec.ts` does. Without that step it broke:

- **Cold open** (share menu, home-screen shortcut): the sheet copied the project once, before the list had loaded, so the picker showed the newest project rather than the last-used one. It now follows the last-used project until one is picked.
- **A shared phone:** a capture waiting to send carried no owner, so the next person signed in saw it and the app tried to send it as them. It is now stamped and kept for its owner. One already queued without a stamp counts as the current person's.
- **Text lost:** a note or link was cleared even when the phone could not store it.
- **Bare address** (`example.com/x`): the field's native check refused it, so the code that adds `https://` never ran.
- **Switching project** after a save relabelled the earlier save with the new project.
- **No project yet:** the sheet was text only. It has a Start a project button (the Notes format).

**Left:** after starting that project the person presses Capture again; making one for them is the owner's call. Voice memos were not run in a browser (no microphone here).

**Verified:** see the PR's Verified line.

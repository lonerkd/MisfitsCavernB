# 2027-01-01 — a guidance link opens on the part of the page it names (3.75)

Follows `2027-01-01-guidance-links-anchor.md` (casting). A Studio `Place` can now carry its own `anchor` (an id in the view), read by `placeHref` before the view's `VIEW_ANCHORS` entry. "Issue the first call sheet" opens Schedule on the call sheets (`#call-sheets`), below a stripboard that grows with the script. The shared `useArriveAtAnchor` hook (`lib/hooks`) scrolls to the part once its data has loaded; the Casting Board now uses it too instead of its own copy.

An admin's edited milestone place may carry an anchor from a short list (`STUDIO_ANCHORS` in `lib/os/rules/check.ts`), so the Path admin cannot write an arbitrary fragment.

Views read and left without an anchor, on purpose: Crew, Money and Breakdown open on the header whose Recruit, Approve and tag actions are the working part, so jumping past it would hide it. Characters and Continuity are the lists lane's (#1975). Each future long view adds an `id`, the hook, and one line.

Verified: see the pull request.

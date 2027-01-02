# 2027-01-02: the Path stops drawing a second Next card (3.57 item 3)

`PathPanel` mounted a `NextCard` in `bare` mode. The project page hides that card whenever the guide has a step (the one Next slot, `NextPress`, carries it), so the only thing it could ever draw was the line "Every step is done." And it cost a second guide-view load and subscription on the page (the page and `PathPanel` already each hold one).

Now `PathPanel` draws that line itself from the guide view it already has (`ready && !view.next`, and not while a deadline leads: `deadlineLeads`, replacing `hideNextHeadline`). `NextCard` loses its `bare` mode and the `path-title` id it carried (the only `path-title` left is the Finishing path's own). The editor rail's `NextCard` is unchanged.

Same text, same place. `e2e/guides.spec.ts` and `e2e/phases.spec.ts` pass (6). Left: a by-eye look at the finished-guide line on a project whose every step is ticked.

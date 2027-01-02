# 2027-01-02: every hand-built Studio link is held by a test (3.75 item 3b)

Claimed 3b from the backlog lane (coordinator, noon relaunch). Reading main first: the path pages (`/studio/<section>/<tool>`) already redirect to the query address (`app/(suite)/studio/[section]/[[...tool]]/page.tsx`) and the suite's main link builders (`placeHref`) already emit the short form (#2009). What was left was about 25 files that build `/studio?tab=…` by hand. They are not wrong: the split layouts parse those strings, a search hit carries `card=`, a notification keeps the address it was sent with, and the page resolves every one.

So instead of rewriting them (pretty, risky, 50 files with specs) this adds `lib/os/studio-links.test.ts`: it reads every such literal in `app`, `components` and `lib` and holds that (1) it resolves to a real tab and keeps its production view, and (2) where it names a tool, the short path reads back to the same tab, view and section. A new hand-built link that lands nowhere, or a tool whose path does not read back, now fails a unit test.

Decision recorded in 3.75: the address bar keeps the query form after the redirect; showing the short form would need every reader of `?tab=` to take a path as well. The sign-in and access rules in `proxy.ts` are untouched.

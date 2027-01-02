# 2027-01-02: a failed read says so (pack 51 outside Studio)

Ran Home, Projects, Jobs, Lounge, Portfolio, Profile, Settings, Community, Hub, Today and Welcome at 390 px with the data slowed (6 s), failing (HTTP 500) and offline (aborted), on a production build against the local stack, and read each page's text and screenshot. Loading states are present everywhere; Lounge, Settings and Welcome keep their own fallbacks. Three real faults:

- **Home** showed "No shoot days coming up", "Nothing assigned to you", "You’re caught up" and "No updates yet" after a failed read, plus the same toast twice. Each of the four lists now says "Couldn’t load this." with a Try again that reads again; the doubled toast is gone with it (`components/community/YourDay.tsx`).
- **Projects and Jobs** showed the browser's raw "TypeError: Failed to fetch" when the connection dropped (after about ten seconds of retries). `lib/util/load-error.ts` says "The connection dropped. Check you are online, then try again."; other messages are unchanged.
- **CraftPicker** said "No craft matches “”" when the craft list failed to load; it now says loading, then that the list could not load.

Tests: `e2e/load-failures.spec.ts` (Home failed read and retry; the dropped connection on Projects and Jobs, 2 passed), `lib/util/load-error.test.ts`, and a new case in `CraftPicker.test.tsx`.

Verified: the two specs pass on the local stack against a production build; unit tests, typecheck and lint clean; looked at Home failing at 390 and 1280 px (before: empty-day copy and two toasts; after: four "Couldn’t load this. Try again" lines).
Left: Home's "Your projects" card still says "No projects yet" when the project list fails to load, because that list comes from the project provider, not from this page; the shared list hook is the front door lane's.

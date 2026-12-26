# Google inside the Cavern — 2026-12-12

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

Owner, 2026-12-12: "We also gotta do all the g suite stuff like Gmail, maps, contacts, meet maybe, etc", and, asked
whether that meant Google Workspace on the company domain or Google inside the suite: **inside the suite** (BACKLOG 3.77).
Domain mail stays where it is. Earlier decisions this builds on: "places come from Google" (2026-11-29), email through
Resend for the suite's own mail (that stays: Gmail here is a person sending as themselves).

## Decision, 2026-12-26: Meet only

The owner asked what Contacts and Gmail add and chose **Meet only**. Contacts saved a little typing and Gmail sent a call
sheet from a person's own address; both need Google's app verification before anyone but the owner can use them. The
suite's own mail (sign-up, notices, marketing) goes from misfitscavern.com through Resend, as decided earlier. The contact
picker, the Gmail send and their routes and libraries were removed; the `google_accounts` migration keeps its comments
as merged. Google's web search API (for references) is closed to new customers and ends on 2027-01-01, so it is not an
option. The text below is the plan as it stood.

**Meet, built 2026-12-26 (owner: "intergratded and the workflows designed with/into the lounge, discord should also act in a similar way, all three in unison"):** the Lounge is the hub. Start a Meet in a text channel (the link is a channel message, mirrored to the channel's Discord webhook), Join and Who joined on any message with a Meet link, Post who joined back into the channel; a Meet link on an audition day (sent to candidates when the day is issued) and on a project's Meetings, each with Post to the Lounge. No migration: the link lives in the message, the day's notes or the meeting's `meet` field. Two-way Discord through the owner's existing Discord bot (made 2026-10-13; reset its token, it was pasted in a chat) is BACKLOG 4.2.

## The shape

- **Maps / Places is the site's, not the person's.** A server key (`GOOGLE_MAPS_API_KEY`) behind a route of ours; nobody
  connects anything to search a place. Google's terms limit keeping Places data: a `place_id` may be stored, coordinates
  and details only briefly, so a saved location keeps what the person confirmed (their address text, their pin) and the
  `place_id`, and re-reads details when shown. Owner call if that ever needs more.
- **Contacts, Meet and Gmail are the person's own Google account.** One connection per person, in Settings › Google.
  Least permission, asked one feature at a time when first used (incremental authorization):
  - Contacts: `contacts.readonly` (read only).
  - Meet: `meetings.space.created` (makes a meeting they own; no calendar access).
  - Gmail: `gmail.send` (send only; cannot read, list or delete mail). Every send is previewed and confirmed in the UI.
- **Storage:** `google_accounts` (who, which scopes; owner reads, server writes) and `google_tokens` (sealed tokens;
  service role only). Tokens are sealed with AES-256-GCM under `GOOGLE_TOKEN_KEY`. Sign-in is authorization code with
  PKCE and a signed, short-lived, httpOnly state cookie bound to the signed-in person. Disconnect revokes at Google.
- **Flag:** `google` (local and preview on, admins only in production) until the owner has tried it on a real account.

## Slices

1. **Connect an account** (built, this PR): tables, `lib/google/*`, `app/api/google/{status,connect,callback,disconnect}`,
   Settings › Google.
2. **Places:** search in `PlacePicker` and Locations (address, pin, time zone from the coordinates as today); the
   nearest hospital and police for a call sheet's safety block, offered, never filled silently.
   **Search built 2026-12-19, on OpenStreetMap, not Google:** the owner would not link Google billing (a prepayment,
   and a card that could be charged) and chose OpenStreetMap data through Geoapify's free plan (no card, 3,000
   searches a day, commercial use allowed; LocationIQ was the other option: a hard daily cap, but its pages do not
   say whether sign-up asks for a card). `lib/places/search.ts` has a `PlaceProvider` interface, so Google can slot
   in later (for photos, reviews and small businesses, where OpenStreetMap is thinner). `app/api/places`, a day's cache
   per server, on Enter or the button only. The hospital and police offer is still to do (Geoapify Places or
   Overpass, both keyless or on the same key).
   **Place details built 2026-12-19 (owner: "Frankenstein our own" Google-style details, from open data):** a placed
   location offers "Photos and details nearby": photos near the spot from Wikimedia Commons (author and licence on each,
   linked to its page), opening hours, website and phone from OpenStreetMap (Geoapify place details, same key), and a
   description and lead image from Wikidata when OpenStreetMap links one (`lib/places/about.ts`, `app/api/places/about`).
   The Scouts tool gains a site checklist (parking, power, noise, light, permits). Mapillary street-level photos need a
   free account and token (owner step) and are not built yet.
   **Nearest hospital and police built 2026-12-19:** the call sheet's Emergency section offers the nearest hospital
   (one that says it has an emergency department wins over a closer unknown, unless it is more than twice as far) and
   police station to the day's pinned location, from OpenStreetMap through the public Overpass API (keyless,
   `lib/places/nearest.ts`, `app/api/places/nearest`, a week's cache per spot). It fills the fields only when picked,
   and says to confirm by phone.
3. **Contacts:** a picker (People API `connections.list`, name, email, phone) for a location contact, a casting
   candidate, a vendor. Nothing is imported in bulk; the person picks.
4. **Meet:** "Add a Meet link" on an audition day and a call sheet (Meet REST `spaces.create`); the link is stored on
   the row (migration) and shown to those who can already see it.
5. **Gmail:** send a call sheet or a notice from the person's own address to recipients they choose, previewed, with a
   confirm; the suite's own mail stays on Resend.

## What only the owner can do

These need the owner's Google account and accept Google's terms, so no agent does them.

1. **Google Cloud project:** console.cloud.google.com › new project (for example "The Cavern").
2. **Enable the APIs** (APIs & Services › Library): People API, Google Meet REST API, Gmail API, Places API (New).
   Places needs billing on the project (Google's monthly free credit covers light use); the other three are free.
3. **OAuth consent screen** (Google Auth Platform › Branding / Audience / Data access): app name The Cavern, support
   email, the home page, privacy and terms pages on misfitscavern.com; audience External; add the scopes `openid`,
   `email`, `contacts.readonly`, `meetings.space.created`, `gmail.send`; while in Testing, add the accounts that may
   try it as test users. Publishing for everyone later needs Google's verification (`gmail.send` and
   `contacts.readonly` are sensitive scopes, not restricted ones, so no paid security audit).
4. **OAuth client** (Clients › Create › Web application): authorized redirect URIs
   `https://misfitscavern.com/api/google/callback` and `http://localhost:3000/api/google/callback`. Vercel preview
   addresses change per branch, so a preview can only connect if its exact address is added here.
5. **API key for Places** (Credentials › Create API key): restrict it to Places API (New).
6. **Vercel › Project › Settings › Environment Variables** (Production, and Preview if wanted): `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_KEY` (generate with `openssl rand -base64 32`; keep it, a new one disconnects
   everyone), `GOOGLE_MAPS_API_KEY`. Redeploy.

## Sign in with Google (owner, 2026-12-12: "We need sign in too")

A second way to sign in, beside email and Discord, through Supabase Auth's Google provider. It uses the same
Google project and the same OAuth client as the connection above, but only the basic scopes (`openid`, `email`,
`profile`): signing in never grants Contacts, Meet or Gmail; those stay the separate, per-feature connection in
Settings. Built: the **Continue with Google** button on `/auth` (flag `google_signin`, on locally only),
`lib/auth/oauth.ts` (one starter for every provider; Google always asks which account, so a shared computer never
signs the next person in as the last one), and the profile a Google account starts with (its name and picture,
`buildProfileFields`). An existing account with the same verified email is linked by Supabase, not duplicated.

The owner's project (checked 2026-12-12, look only): **MisfitsCavern** (`gen-lang-client-0450805223`, made through
Google AI Studio) is fit to use: no OAuth clients yet, consent screen in Testing with no test users, no
service-account keys, no Google key anywhere in the repository or its history. One risk: "API key 2" is enabled
for 35 Maps APIs with no application restriction (restrict it, or replace it with the step-5 key above).

Owner steps, in that project:

1. **Branding:** as step 3 above; authorized domains `misfitscavern.com`, `fxsryglwpwcqkfjljbrm.supabase.co`
   (production) and `srltiosyxvvtlsitiqqy.supabase.co` (staging).
2. **Client:** the step-4 Web client, plus the redirect URIs
   `https://fxsryglwpwcqkfjljbrm.supabase.co/auth/v1/callback` and
   `https://srltiosyxvvtlsitiqqy.supabase.co/auth/v1/callback`, and the JavaScript origins
   `https://misfitscavern.com` and `http://localhost:3000`.
3. **Supabase › Authentication › Sign In / Providers › Google**, on production and on staging: turn it on and
   paste the client ID and secret (the owner types them; no agent sees the secret).
4. **Audience:** publish the app once Branding is complete; with only the basic scopes no verification is needed.
5. Then flip `google_signin` on (preview and production) in a small PR, and try it on a real account. **Done 2026-12-13:** steps 1-4 done (client "The Cavern Sign-In", consent screen in production), the flag is on.


## Status moved out of the backlog, 2026-12-25 (was BACKLOG 3.77)

Only the owner's steps are left (they are in BACKLOG section 1). The text below is the backlog item as it stood.

#### 3.77 Google inside the Cavern: Maps, Contacts, Meet and Gmail — L (owner, 2026-12-12: "all the g suite stuff like Gmail, maps, contacts, meet maybe"; inside the suite, not Workspace on the domain)
Plan: [plans/2026-12-12-google-in-the-cavern.md](plans/2026-12-12-google-in-the-cavern.md). **Built 2026-12-12 (slice 1, migration `20261212000300`: apply to production then staging, then the drift check):** a person connects their own Google account in Settings › Google (flag `google`, admins only in production), each feature asks for its own permission the first time (Contacts read only, Meet spaces they create, Gmail send only), tokens sealed at rest and reachable only by the server, Disconnect revokes at Google. **Sign in with Google built 2026-12-12** (flag `google_signin`; switched on 2026-12-13 once the owner's Google client went into Supabase Auth on production and staging; the consent screen is published). **Owner first (nothing works without it):** the Google Cloud project, consent screen, OAuth client and the four Vercel variables, step by step in the plan. **Place search built 2026-12-19, on OpenStreetMap through Geoapify's free plan** (owner: no Google billing; `lib/places/search.ts`, `app/api/places`, `PlaceSearch` in the place picker: a pick fills the pin and the address in one undoable save; needs `GEOAPIFY_API_KEY`, an owner step; Google can slot in later as another provider). **Place details built 2026-12-19** (open data: Wikimedia Commons photos near a placed location with author and licence, OpenStreetMap hours, website and phone, Wikidata description; `lib/places/about.ts`; and a site checklist on scouts: parking, power, noise, light, permits). Still open there: Mapillary street-level photos (needs the owner's free Mapillary token), scout photos as Library files rather than links. **Slices 3-5 built 2026-12-20 (code; no migration):** routes `app/api/google/contacts|meet|gmail` (each asks Google for its own permission the first time and says so), a contact picker on a location's contact, a Meet link added to the call sheet's notes (stored in the notes text; a dedicated column stays an optional later migration), and a previewed, explicitly-sent Gmail message of the call sheet. Not yet seen live on a real connected account or in a browser; the contact picker is on Locations, the casting candidate shortlist and the vendor field (checked in the code 2026-12-25); what is left is the owner's Google Cloud setup and a browser pass on a connected account. **Left, one PR each:** (2) ~~the nearest hospital and police on the call sheet~~ built 2026-12-19 (OpenStreetMap through Overpass, offered and picked, `lib/places/nearest.ts`); (3) pick a person from Google Contacts for a location contact, casting candidate or vendor; (4) a Meet link on an audition day and a call sheet (needs a column, a migration); (5) send a call sheet or notice from the person's own Gmail, previewed and confirmed. Done when each works on a real account and a browser pass has seen it.

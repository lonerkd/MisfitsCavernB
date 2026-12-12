# Google inside the Cavern — 2026-12-12

Owner, 2026-12-12: "We also gotta do all the g suite stuff like Gmail, maps, contacts, meet maybe, etc", and, asked
whether that meant Google Workspace on the company domain or Google inside the suite: **inside the suite** (BACKLOG 3.72).
Domain mail stays where it is. Earlier decisions this builds on: "places come from Google" (2026-11-29), email through
Resend for the suite's own mail (that stays: Gmail here is a person sending as themselves).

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

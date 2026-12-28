# The Lounge — Communication Architecture

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

## 1. Discord-Class Chat Infrastructure
The Lounge represents a real-time chat space integrated directly into film projects.

- **Message Threading:** Messages support deep branching threads via `parent_message_id`. Sub-replies are queried separately, preventing clutter in the main channel stream.
- **Editing & pinning (`20260929000000_lounge.sql`):** `messages` has no UPDATE policy; `edit_message(id, content)` lets the sender reword their own message while they can still post there (sets `edited_at`, shown as "(edited)"), and `pin_message(id, pinned)` lets whoever runs the channel (`can_manage_channel`) — or either side of a DM — pin (`pinned`, `pinned_at`, `pinned_by`). The channel header's **Pinned** panel lists them (`components/lounge/LoungePanels.tsx`).
- **Unread:** `lounge_reads` (per person: a channel or a DM partner → `last_read_at`), written only by `mark_lounge_read(channel | partner)`; `lounge_unread()` returns counts of others' messages since then (a never-opened channel counts its last 7 days; capped at 100). The page marks what's open as read as messages arrive, and refreshes counts on any message INSERT it can see. Badges on channels and crew (DMs); the pill shows the total.
- **Search:** `search_lounge(query, channel?)` — invoker rights (the messages policy decides), every word must match as a word start (`simple` FTS, GIN index), newest first, 40. Results jump to the message (switching project if it's another production's channel).
- **Rich Reactions:** Users can add emoji reactions. Reactions are written inside a JSONB field (`messages.reactions`) structured as `{"🔥": ["user-uuid-1", "user-uuid-2"]}`.
- **Reaction Security:** reactions are written only via the Security Definer RPC `public.toggle_message_reaction(message_id, emoji)` (migration `20261018000000_reactions_hardening`). It locks the message row (`FOR UPDATE`, so simultaneous reactions all land), checks `can_view_channel` for a channel message or sender/receiver for a direct message, and caps a message at 20 distinct emoji. `messages` has no UPDATE policy, and the INSERT policy rejects a new message that already carries reactions, a pin or an edit mark (no forged reactions).
- **Discord Webhook Bridge:** Users can link a channel to Discord via the `discord_integrations` table. To protect webhook secrecy, the table has **no select policy** for browsers; the server-side API route `/api/discord/notify` uses the Supabase Service Role key to securely fetch webhook targets and dispatch notifications when messages are posted.
- **Two-way Discord (`20261228010000`):** a channel's webhook now also tells the site which Discord channel it posts into (Discord's own answer, saved by the server only), and a Discord account links to a Cavern account: Settings › Discord (`/settings/discord`) gives a 15-minute code that names the Cavern account, and the person types `/link code:…` in Discord, so Discord says whose Discord it is (a code passed to someone else links their Discord to the sender, never the other way); a Discord sign-in links itself when the account has no link yet. A Discord channel already connected to one Lounge channel stays with it: a second webhook in it still mirrors out, but posts from Discord keep going to the first. From a connected Discord channel, `/post` posts into the Lounge as the linked person and `/meet` makes a Meet with their Google account and posts it to both sides (`app/api/discord/interactions`, `lib/discord/`). The always-on bot (`scripts/discord-bot`, hosted outside Vercel) copies what linked people type there into the Lounge through `app/api/discord/relay`. Every post from Discord meets the Lounge's own rules as that person (`discord_post`: suspension, `can_post_channel`); unlinked Discord people, bots and webhooks (the Lounge's own mirror) are never copied, so nothing loops. Edits and deletes in Discord are not copied.
- **Google Meet in the Lounge (owner, 2026-12-26: the Lounge, Meet and Discord work as one):** a text channel's header has **Start a Meet** for anyone who may post: it makes a Meet link with the poster's own Google account and posts it as a channel message, so the Discord webhook carries it too. A message holding a Meet link shows **Join the Meet**, and its sender gets **Who joined** (from the Meet API's conference records; Google answers only to the account that made the link) with **Post who joined** back into the channel (`components/google/MeetActions.tsx`, `lib/google/meet.ts`, `app/api/google/meet/attendance`). Audition days and a project's Meetings (a kind every project has, `lib/os/kinds.ts`) carry a Meet link too, with **Post to the Lounge** into one of the project's text channels. The crew's own voice rooms stay the place for up to eight.

---

## 2. Peer-to-Peer WebRTC Audio Mesh
The Lounge features decentralized peer-to-peer voice rooms, providing crew communication without incurring expensive external server signaling/routing costs.

### The call belongs to the suite, not to the Lounge page (`lib/webrtc/VoiceCall.tsx`)
`VoiceCallProvider` sits in the suite layout and owns the one call: which room, who is in it, mute, leave. The Lounge's `VoiceRoom` is only a **view** of it for the channel you are looking at (join, leave, "move here" when you are in a call in another channel), so the call **carries on while you use the rest of the suite**: the microphone, the peers and the audio live in the provider, not in a page. The island holds the call on every page (`lib/island/callActivity.ts`: the room, how many are in it and who is speaking, held about a second after they last sounded so the line does not flicker; Mute, **Room** (back to the room, `/lounge?channel=<id>`, offered anywhere but the Lounge) and Leave). One call at a time: joining another room moves it. Signing out, or another person signing in, ends it. A full room (see below) ends it and says so. A full page reload ends a call (it is a browser session); moving between pages does not.

### Peer Mesh Pipeline (`lib/webrtc/voice.ts`)
- **No SFU (Selective Forwarding Unit) Server:** The architecture is built as a **full mesh network**. Every user opens a direct WebRTC peer connection (`RTCPeerConnection`) with every other user in the channel.
- **Scalability:** Full mesh scales perfectly for typical indie film crew sizes (2 to 8 concurrent speakers) and runs entirely inside the users' browsers. The limit is enforced: `lib/webrtc/mesh.ts` seats the earliest 8 by presence `joinedAt` (the server's time: each client corrects its clock with `/api/time`, `lib/webrtc/serverClock.ts`); a 9th is turned away before any connection opens (toast + "room is full"), and a simultaneous join is settled by the same seat order on every client.
- **Signaling Channel:** Peer-to-peer connection initiation, SDP offers, answers, and ICE candidates are exchanged using Supabase Realtime broadcast events.
- **The Newcomer Initiation Rule:** To prevent race conditions during negotiation:
  > **Rule:** Only the *newcomer* who joins the room is responsible for dispatching WebRTC connection offers (`createOffer`) to all pre-existing peers (discovered via Supabase Realtime Presence). The pre-existing peers respond with answers (`createAnswer`). This ensures exactly one side of each voice pair initiates connection.

---

## 3. Lounge Permissions Matrix
A channel's **audience** (`channels.audience`) says who can see it; `post_policy`
says who can post among them; `is_private` narrows it to an invite roster.
Server: `internal.can_view_channel` → `internal.in_project_audience`,
`can_post_channel`, `can_manage_channel`. Client labels/grouping:
`lib/lounge/audience.ts`.

| Scope | Audience | Who sees it |
| :--- | :--- | :--- |
| Community (no project) | `users` | Everyone signed in |
| Community | `admins` | Admins (`profiles.is_admin`) |
| Project | `team` | The creator and all crew (project not private) |
| Project | `owners` | The creator and `lead` crew |
| Project | `above` / `below` | Owners + crew whose craft is (not) `crafts.above_the_line` |
| Project | `guests` | Owners + crew with role `viewer` |
| Project | `public` | Anyone signed in (read; default post policy: managers) |

- **Private** (any scope): roster members, plus the project creator (project)
  or admins (community).
- **Guides** (`type = 'guide'`): read-only articles; only `can_manage_channel`
  may post. Rendered as sections (first line = heading).
- **Who runs a channel**: project creator; for community channels its creator
  or any admin; roster members with `can_manage`.
- **Creating**: project channels — creator or crew; community — admins only.
- **Messages** can be deleted by their sender or whoever runs the channel.

## 4. The Lounge on a phone, with the keyboard up
`components/phone/PhoneKeyboard.tsx` (reading `usePhoneLayout`) marks `html[data-typing='true']` and publishes the keyboard's height as `--kb`; the Lounge reacts in CSS only (`app/globals.css`, the 760 px block), with no hook of its own. The room (`.mc-lounge-body`) ends where the keyboard starts, so the composer sits on it. The thread panel (`.mc-lounge-thread-panel`, fixed to the layout viewport, which iOS leaves behind the keyboard) is full width on a phone and lifted by `--kb`; its reply bar (`.mc-lounge-thread-reply`) keeps the home indicator clear with `env(safe-area-inset-bottom)` while the keyboard is down. Message actions (`.mc-lounge-action`: react, reply in thread, edit, pin) are shown on a screen with no hover (`@media (hover: none)`), and the reaction picker wraps inside the screen. The thread slide-in does not move under `prefers-reduced-motion`. Tested with the hook mocked (`components/lounge/LoungeKeyboard.test.tsx`); not yet seen on a real iPhone.

# 2026-12-26 — Google Meet in the Lounge, audition days and meetings

**Owner:** "I feel it should be intergratded and the workflows designed with/into the lounge, discord should also act in a similar way, all three in unison", after choosing Meet as the one Google connection beside sign-in and asking to add it to audition days and project meetings.

**What:** the Lounge is the hub. A text channel's header has **Start a Meet** for anyone who may post: the Meet link (made with the poster's own Google account) is posted as a channel message, so a channel linked to Discord carries it there too. Any message with a Meet link shows **Join the Meet**; its sender also gets **Who joined** (the Meet API's conference records and participants, `app/api/google/meet/attendance`, answered only for meetings the same account made) and **Post who joined** back into the channel. Audition days get **Add a Meet link for remote callbacks** (kept in the day's notes; issuing the day sends candidates the link). Every project now has a **Meeting** kind (date, time, with, Meet link, notes) beside Ideas; a meeting's card makes and keeps its Meet link. Both offer **Post to the Lounge** into one of the project's text channels. Logic in `lib/google/meet.ts` (with tests), one component for the actions (`components/google/MeetActions.tsx`).

**No migration:** the link lives in the message, the day's notes or the meeting's `meet` field.

**Not verified:** a real Meet link and its attendance on a connected Google account (the owner's Google client and three Vercel variables come first); Who joined depends on Google keeping conference records for the account's meetings.

**Next:** two-way Discord through the owner's existing bot (BACKLOG, owner's list, "Discord, the mirror and a bot").

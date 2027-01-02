# 2027-01-02 — a voice room's row shows who is in it, for people outside the call (3.28d)

The backlog said this needed a new presence rule in `realtime.messages`. It does not: `20261116000300_private_realtime_all` already lets anyone who can see a Lounge channel read and send on `voice:<channel>`. So the fix is in the client and needs no migration. `useVoiceRoster` (`lib/webrtc/useVoiceRoster.ts`) opens each voice room's private topic on the Lounge rail and only listens: it never tracks, so it takes no seat and is never counted against the room's eight. A row shows "● 2 in" in the muted tone (the in-call row keeps its green "n in"), the names are its tooltip and part of its spoken name, and the island's row zone lists them under "In the room". The voice hook now closes any watcher on its own topic before it joins, so the call owns the channel.

Not done: a count on the phone's Lounge list beyond what the same row shows; names past three read "and N more".

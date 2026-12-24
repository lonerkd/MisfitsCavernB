# 2026-12-24: each script says where its words are (BACKLOG 4.13)

The editor's script menu and the phone's project and script sheet show, under each script: Synced, Waiting to sync, Syncing…, Not synced (save failed), or Offline (saved on this device). Nothing is claimed before the device has been read. The island's "On device — syncing" read as syncing while offline; it now says "will sync". The phone sheet's rows had a fixed height that a third line overflowed.

Limits: "save failed" is forgotten on reload (the script then reads as waiting); a script created offline is not in the online list until it uploads.

**Verified:** see the PR's Verified line.

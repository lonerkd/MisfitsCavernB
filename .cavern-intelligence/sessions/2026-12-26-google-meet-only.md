# 2026-12-26 — Google: Meet only

**What:** the owner chose Meet only from the Google connections (sign-in and maps stay as they are; maps run on OpenStreetMap). Removed the Google Contacts picker (Locations contact, casting shortlist, new vendor), the "Send from Gmail" button on the call sheet, `app/api/google/contacts` and `app/api/google/gmail`, `lib/google/contacts.ts`, `lib/google/mail.ts` and their tests, and the e2e case for the contact picker. `GoogleFeature` is now `'meet'` alone, so a connection can never ask for a contacts or mail scope (test). Settings › Google says what it is for. The plan and the owner's backlog line say why.

**Owner side, same day:** the People and Meet APIs were turned on in the Google project (People is now unused and can be turned off), and a new web client "The Cavern Connect" was filled in with the callback addresses for the owner to create; the three Vercel variables are named and empty.

**Not verified:** a Meet link made on a real connected account; that needs the owner's client and keys.

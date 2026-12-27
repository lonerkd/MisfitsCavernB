# Session - 2026-12-27: story interview, promo campaigns and the scene timeline picker on the shared controls (BACKLOG 3.73)

StoryInterview (Back, Next, Review, Add scenes, Retry and the answer boxes), the Promos tab (new campaign, title, platform, audience, budget and spend fields, add, delete) and the Scene Timeline's script picker moved to `Button`, `IconButton`, `Input`, `Textarea` and `Select`. Left raw on purpose: the platform chips, the timeline's scene and block buttons (they are the drag surface), and the brief panel's chips and links. Left alone because another lane owns them: MediaDetail and FinishingPath. Public signing page left as is: it is a standalone light page, shared dark controls would not read there.

**Verified:** pending (filled in before merge).

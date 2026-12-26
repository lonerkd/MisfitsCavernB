# 2026-12-25: a short breadcrumb link is a thumb wide again (3.89)

On a phone a breadcrumb link was a thumb tall but narrow ("Shoot" about 38 px). `components/ui/breadcrumb.module.css` gives each link `min-width: var(--mc-touch, 44px)` and centres its text on touch and under 640 px.
**Verified:** production build against the local stack, 390 px, an On set page: "Shoot" is 44 by 44 px, the project crumb 123 by 44, the row reads normally (screenshot looked at). Not tried on a real phone.

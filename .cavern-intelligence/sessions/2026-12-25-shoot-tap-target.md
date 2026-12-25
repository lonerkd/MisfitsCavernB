# 2026-12-25: a short breadcrumb link is a thumb wide again (BACKLOG 3.89)

On a phone the "Shoot" crumb was 31 px wide: the shared breadcrumb (#1576) kept the 44 px height on links and dropped the minimum width the Studio's own styles had. `e2e/onset-phone.spec.ts` failed on main for it. Crumb links have both again.

**Verified:** see the PR's Verified line.

# 2026-12-26: the locations spec names the Address field exactly (#1809)

`e2e/locations.spec.ts` used `getByLabel('Address')`, which also matches the place search box (`aria-label="Search a place or address"`), so Playwright's strict mode failed the step. The spec now asks for the label exactly. The app was not at fault: two fields do carry that word, and a person can tell them apart. The other specs in #1809 are being read one at a time (phone-landscape-tool: the Production "Next up" lead now fills the first screen, see the issue).

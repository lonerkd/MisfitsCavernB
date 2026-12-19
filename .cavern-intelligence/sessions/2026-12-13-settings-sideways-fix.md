# 2026-12-13 — Settings landscape sideways fix

#1199 merged on its required checks while the (non-required) mobile audit
was red: landscape /settings scrolled sideways. Root: the House defaults
whole-card Button inherits the primitive's `white-space: nowrap`, so its
long hint could not wrap and widened the page. The card now wraps its text.
This fix was pushed to the #1199 branch a minute after it merged, so it
rides its own PR rather than being lost on the branch.

Verified: see PR (mobile audit is the check that caught it).

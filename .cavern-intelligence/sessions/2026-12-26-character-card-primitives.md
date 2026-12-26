# 2026-12-26 — CharacterCardDetail on the shared primitives (3.72)

Lane E, CANON queue row 12. `components/characters/CharacterCardDetail.tsx` had 14 raw controls (a disclosure button, the card's fields, the beat form, the relationship form). All now use `Button`, `Input`, `Select` and `Textarea`; the form fields use `size="sm"` to keep the card's width. The adoption baseline and the design census shrank (buttons 549 to 542, inputs 156 to 152, selects 48 to 46, textareas 31 to 30).

Checked: typecheck and lint clean; `CharacterCardDetail.test.tsx`, the adoption and census tests pass; `e2e/character-cards.spec.ts` passes against a production build on the local stack; the card editor and the beat and relationship forms were looked at in a browser (dark theme, desktop width): fields line up, the chevron selects and the primary Add buttons read as the rest of the suite. Other themes and the phone width are for a PC lane.

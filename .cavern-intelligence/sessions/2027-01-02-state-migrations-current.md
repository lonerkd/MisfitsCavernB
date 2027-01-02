# 2027-01-02 — STATE item 2 brought current (nightly #2075 P1/P2)

Checked both migration histories against `main`: every 2027-01-02 file through `20270102100000_item_versions_links` is in production and staging, in order, and main's production drift is green (run 53311834658). The overnight red drift runs were files merged before they were applied. `STATE.md` item 2 now says so and the doubled `20270102024000` sentence is gone. No migration, no code.

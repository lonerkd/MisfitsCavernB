# 2026-12-24: renaming a place reaches the project's other scripts (BACKLOG 3.18)

The editor's place rename rewrote the open script and the location record. Another script still said the old name, and syncing it after a scene there changed failed outright (`ON CONFLICT DO UPDATE command cannot affect row a second time`). The rename now rewrites the other scripts' headings too, with the character rename's writer.

The same failure follows a rename made on the Locations screen; that needs a database change and is recorded under 3.18.

**Verified:** see the PR's Verified line.

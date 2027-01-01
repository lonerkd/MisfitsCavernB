# Remote branches to delete

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for what is left on the remote.

**Clean 2027-01-01.** The stale remote branches were deleted from this Windows machine (124 gone; the API used to return 403 from a cloud session, local git did not). 6 remain:

| Branch | Why it stays |
|---|---|
| `main` | the trunk |
| `claude/apply-migrations-on-merge` | draft PR #1216 (CI applying migrations; waits for the owner's yes) |
| `claude/perm-script-story` | draft PR #1895 (script and story writes need "Write the script"; waits for the owner's yes before production) |
| `claude/b4-perms` | permissions redesign work kept on purpose; waits on the owner's call |
| `claude/ia-redistribute` | permissions redesign work kept on purpose; waits on the owner's call |
| `claude/scroll-fade` | edge-fade work-in-progress kept on purpose |

`cavern-offline` was deleted from the remote; its 37 commits stay as a local branch `cavern-offline` on this Windows machine (the open-source local-first cut) until the owner decides.

Method for the next check: `git ls-remote --heads origin`, compare against open PR heads and the kept list above; `git push origin --delete <names>` works from a local checkout.

#!/usr/bin/env bash
# Vercel's "Ignored Build Step" (vercel.json › ignoreCommand): exit 0 SKIPS this deployment, exit 1 builds it.
#
# The free plan allows 100 deployments a day and every push to a branch is one (RULES.md 9). A push only earns a
# deployment when it can change what the app shows:
#   - `main` (production) builds when a file that goes into the app changed since the last production deployment, or
#     when that deployment is unknown. A merge of tests or notes changes nothing a visitor sees.
#   - a branch builds when a file that goes into the app changed since its last deployment AND that file still differs
#     from main. A push that only brings main in (a "merge main into the branch" refresh, or a rebase onto main) changes
#     nothing the branch itself adds, so its preview would show nothing new: it is skipped. That was about half of the
#     preview rebuilds on 2026-12-12, the day the 100 ran out. A file the branch changed as last deployed counts as its
#     own too, so putting it back to main's version (a revert, a new file deleted) still builds.
#   - a redeploy of the commit production already runs builds: nobody pushed, so a person asked for it, usually after an
#     environment variable changed (2026-12-25: the Geoapify key sat unused because the redeploy was skipped).
#   - when it cannot tell, it builds: one deployment is the cost of never hiding a change from its preview.
# It looks at everything since the last deployment (VERCEL_GIT_PREVIOUS_SHA), not only the tip commit.
#
# Vercel's clone is shallow and holds only this branch. After a force-push (a rebase) the previous deployment's commit is
# not in it, and main never is, so both are fetched (the last 60 commits of each) from the public repository (about a
# second). Without them every rebased push used to build.
#
# Never goes into the app: docs and notes, the agent's own files, CI and hooks, tests and e2e, the database
# migrations and their snapshot (the app does not import them), the dev scripts (one, preview-env-guard, is
# required by next.config.js and does count), lint and size baselines, dependency-bot branches and the merge queue's
# temporary gh-readonly-queue/* branches (CI judges those).
set -u
export LC_ALL=C   # sort and comm must agree on order

say() { echo "vercel-ignore: $*"; }
build() { say "build: $*"; exit 1; }
skip() { say "skip: $*"; exit 0; }

ref="${VERCEL_GIT_COMMIT_REF:-}"
case "$ref" in
  dependabot/*) skip "dependency bot branch" ;;
  gh-readonly-queue/*) skip "merge queue branch (CI tests it; the PR already had its preview)" ;;
esac

# Where to fetch what the shallow clone lacks: the repository Vercel cloned (public), else `origin`.
src=""
if [ "${VERCEL_GIT_PROVIDER:-}" = "github" ] && [ -n "${VERCEL_GIT_REPO_OWNER:-}" ] && [ -n "${VERCEL_GIT_REPO_SLUG:-}" ]; then
  src="https://github.com/${VERCEL_GIT_REPO_OWNER}/${VERCEL_GIT_REPO_SLUG}.git"
else
  src="$(git remote get-url origin 2>/dev/null)" || src=""
fi
t() { if command -v timeout >/dev/null 2>&1; then timeout 45 "$@"; else "$@"; fi; }
# fetch <what> <depth> [<into ref>]: quietly; fails when there is nowhere to fetch from or the network says no.
# Only a clone that is already shallow (Vercel's) is fetched shallow: --depth would make a full clone shallow.
fetch() {
  [ -n "$src" ] || return 1
  local depth="--depth=$2"   # a plain word, not an array: bash before 4.4 calls an empty array unbound under set -u
  [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ] || depth="--no-tags"
  if [ -n "${3:-}" ]; then
    t git fetch -q --no-tags "$depth" "$src" "+$1:$3" >/dev/null 2>&1
  else
    t git fetch -q --no-tags "$depth" "$src" "$1" >/dev/null 2>&1
  fi
}
have() { git cat-file -e "${1}^{commit}" 2>/dev/null; }

# The files of a diff that go into the app (stdin: one path per line).
app_files() {
  while IFS= read -r f; do
    case "$f" in
      '') ;;
      *.md|LICENSE|CODEOWNERS|adr/*|.cavern-intelligence/*|.claude/*|.perch/*|.claudeignore) ;;
      .github/*|.githooks/*|.gitleaks*|.gitattributes|.gitignore|.nvmrc) ;;
      e2e/*|tests/*|*.test.ts|*.test.tsx|*.test.mjs|playwright.config.ts|vitest*.config.ts) ;;
      supabase/*|eslint-suppressions.json|mobile-audit-baseline.json|performance-budget.json|skills-lock.json) ;;
      scripts/preview-env-guard*) echo "$f" ;;
      scripts/vercel-ignore.sh) echo "$f" ;;   # a change to this rule builds once, so the new rule is proven on a real deployment
      scripts/*) ;;
      *) echo "$f" ;;
    esac
  done
}
# changed <from> <to>: the app files that differ between two commits, sorted; fails when git cannot tell.
changed() {
  local out
  out="$(git diff --no-renames --name-only "$1" "$2" 2>/dev/null)" || return 1
  printf '%s\n' "$out" | app_files | sort -u
}

# The commit of the last deployment of this branch (for `main`: of production), fetched if the clone lacks it.
prev="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -n "$prev" ] && ! have "$prev"; then fetch "$prev" 60 || true; fi
[ -n "$prev" ] && ! have "$prev" && prev=""

if [ "$ref" = "main" ]; then
  [ -n "$prev" ] || build "production, and the previous production deployment is unknown"
  # A redeploy of the commit that is already live: nobody pushed, so someone asked for it by hand, usually after an
  # environment variable changed (the build bakes variables in). Skipping it would leave the new value unused.
  [ "$(git rev-parse HEAD 2>/dev/null)" = "$(git rev-parse "$prev" 2>/dev/null)" ] && build "production: a redeploy of the live commit ${prev}, asked for by hand"
  since="$(changed "$prev" HEAD)" || build "production, and git cannot compare with ${prev}"
  [ -n "$since" ] || skip "production: nothing that goes into the app changed since ${prev}"
  build "production: $(echo "$since" | head -3 | tr '\n' ' ')…"
fi

# A branch. Main's tip, fresh from the repository (the clone has none), else whatever origin/main the clone has.
main=""
if fetch refs/heads/main 60 refs/vercel-ignore/main && have refs/vercel-ignore/main; then
  main="$(git rev-parse refs/vercel-ignore/main)"
elif git rev-parse -q --verify origin/main >/dev/null 2>&1; then
  main="$(git rev-parse origin/main)"
fi
# What the branch itself changes: since its fork point from main when the history reaches it, else against main's tip
# (which also lists what main changed since the fork: more builds, never fewer).
own=""
if [ -n "$main" ]; then
  fork="$(git merge-base "$main" HEAD 2>/dev/null)" || fork=""
  own="$(changed "${fork:-$main}" HEAD)" || main=""
fi

if [ -z "$prev" ]; then
  # A branch's first deployment, or a previous one that cannot be fetched.
  [ -n "$main" ] || build "the previous deployment and main are both unknown"
  [ -n "$own" ] || skip "nothing that goes into the app differs from main"
  build "first deployment of a branch that changes $(echo "$own" | head -3 | tr '\n' ' ')…"
fi

since="$(changed "$prev" HEAD)" || build "git cannot compare with ${prev}"
[ -n "$since" ] || skip "nothing that goes into the app changed since ${prev}"
[ -n "$main" ] || build "main is unknown, and the app changed since ${prev}: $(echo "$since" | head -3 | tr '\n' ' ')…"
# What the branch changed as last deployed counts too, so a file it has since put back to main's version (a revert, a new
# file deleted) still builds. That needs the deployed commit's fork point: fetch more of its history if the clone stops short.
pfork="$(git merge-base "$main" "$prev" 2>/dev/null)" || pfork=""
if [ -z "$pfork" ] && fetch "$prev" 60; then pfork="$(git merge-base "$main" "$prev" 2>/dev/null)" || pfork=""; fi
own_prev=""
if [ -n "$pfork" ]; then own_prev="$(changed "$pfork" "$prev")" || own_prev=""; fi
mine="$(printf '%s\n%s\n' "$own" "$own_prev" | grep . | sort -u || true)"
both="$(comm -12 <(printf '%s\n' "$since") <(printf '%s\n' "$mine") | grep . || true)"
[ -n "$both" ] || skip "what changed since ${prev} only came from main (a merge or a rebase); the branch's own app changes are as last deployed"
build "$(echo "$both" | head -3 | tr '\n' ' ')…"

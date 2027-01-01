-- The agent scope generator used to give a `self`-keyed table (`sandboxes`, `sandbox_changes`) a read policy of
-- `(SELECT internal.current_agent()) IS NULL OR true`, which is always true and so read like a check that checked
-- nothing (nightly #1885; deep review #1911). Their own SELECT policies already narrow an agent to the sandboxes it
-- opened, and writes go through the sandbox_* functions: the agent layer here is the three write restrictions.
-- The generator now omits the read rule for a `self`-keyed table (lib/api/agent-scope-sql.ts).
DROP POLICY IF EXISTS "agent scope read" ON public.sandboxes;
DROP POLICY IF EXISTS "agent scope read" ON public.sandbox_changes;

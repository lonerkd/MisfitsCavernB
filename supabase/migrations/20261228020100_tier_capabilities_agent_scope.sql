-- The tier templates (20261228020000) get the agent rule every public table carries (20261227020000): an agent reaches no
-- row of them. Additive: one restrictive policy, nothing dropped.
CREATE POLICY "agent scope" ON public.tier_capabilities AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

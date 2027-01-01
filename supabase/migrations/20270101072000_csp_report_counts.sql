-- CSP reports kept (BACKLOG 3.81 step 1): one row per (directive, blocked host, UTC day), counted by the report route
-- with the service role. The route strips paths and queries before it writes (host only), so a share token or search
-- never reaches the table. Admin read only (internal.caller_is_admin()); no client role writes through the API.
-- The route keeps at most 500 distinct rows a day; rows older than the window are simply not shown.
CREATE TABLE public.csp_report_counts (
  directive text NOT NULL,
  blocked_host text NOT NULL,
  day date NOT NULL,
  count bigint NOT NULL DEFAULT 1,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT csp_report_counts_pkey PRIMARY KEY (directive, blocked_host, day),
  CONSTRAINT csp_report_counts_directive_check CHECK (directive ~ '^[a-z][a-z-]*$' AND char_length(directive) <= 64),
  CONSTRAINT csp_report_counts_host_check CHECK (blocked_host ~ '^[a-z0-9][a-z0-9.-]*$' AND char_length(blocked_host) <= 253),
  CONSTRAINT csp_report_counts_count_check CHECK (count >= 1)
);
CREATE INDEX csp_report_counts_day_count_idx ON public.csp_report_counts USING btree (day, count DESC);
CREATE TRIGGER csp_report_counts_touch_updated_at BEFORE UPDATE ON public.csp_report_counts
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();
ALTER TABLE public.csp_report_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "csp counts admin read" ON public.csp_report_counts FOR SELECT TO authenticated
  USING (internal.caller_is_admin());
CREATE POLICY "agent scope" ON public.csp_report_counts AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);
REVOKE ALL ON public.csp_report_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.csp_report_counts TO authenticated;
GRANT ALL ON public.csp_report_counts TO service_role;

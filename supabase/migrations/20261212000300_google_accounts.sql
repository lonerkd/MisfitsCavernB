-- A person's own Google account, connected so the suite can use Google for them: Places on locations, their Contacts when
-- adding people, a Meet link for a call, and sending mail from their own Gmail. Each feature asks Google for its own
-- permission when it is first used, so the account carries only the permissions the person actually granted.
--
-- Two tables, so a secret can never reach a browser:
--   google_accounts  which Google account is connected and what it may do. Its owner reads it (the Settings card);
--                    nobody writes it from the browser: the server writes it after Google's sign-in, and Disconnect
--                    deletes it on the server, after revoking the permission at Google.
--   google_tokens    the refresh token (sealed by the server with AES-256-GCM before it is stored) and the current
--                    short-lived access token. No policy at all: anon and signed-in people cannot read or write a row;
--                    only the server's service role, in app/api/google, touches it.
-- Both go with the account (ON DELETE CASCADE from auth.users).

CREATE TABLE public.google_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  google_email text NOT NULL CHECK (char_length(google_email) >= 3 AND char_length(google_email) <= 320),
  scopes text[] NOT NULL DEFAULT '{}' CHECK (cardinality(scopes) <= 20),
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.google_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.google_accounts FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.google_accounts FROM authenticated;
CREATE POLICY google_accounts_owner_read ON public.google_accounts FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE TABLE public.google_tokens (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  refresh_token text NOT NULL,
  access_token text,
  access_expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.google_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.google_tokens FROM anon, authenticated;

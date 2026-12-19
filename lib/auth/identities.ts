import type { UserIdentity } from '@supabase/supabase-js';
import { OAUTH_PROVIDERS, isOAuthProvider } from './oauth';

/** The name a person reads for an identity's provider. */
export function identityLabel(provider: string): string {
  if (provider === 'email') return 'Email and password';
  return isOAuthProvider(provider) ? OAUTH_PROVIDERS[provider] : provider;
}

/**
 * Whether this identity can go without leaving the account with no way in:
 * at least one other identity must remain. (Supabase refuses to unlink the
 * last one too; this keeps the button honest before it is pressed.)
 */
export function canDisconnect(all: Pick<UserIdentity, 'identity_id'>[], identity: Pick<UserIdentity, 'identity_id'>): boolean {
  return all.length > 1 && all.some((i) => i.identity_id === identity.identity_id);
}

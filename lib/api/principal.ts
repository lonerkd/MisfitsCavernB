// Who is asking (build pack slice 2, 2.3 steps 1 and 2; slice 10b for agents). A person is the signed-in suite account
// from the session cookie; an agent is resolved from its bearer token in lib/api/session.ts (lib/api/caller.ts picks
// which). `userId` is always a person: the agent's owner for an agent.
import { ApiError } from './errors';
import type { AgentPrincipal } from './session';

export interface PersonPrincipal { kind: 'person'; userId: string }
export type Principal = PersonPrincipal | AgentPrincipal;

/** The person from the session cookie. A bearer header never reaches here (lib/api/caller.ts takes it first). */
export function principalFrom(headers: Pick<Headers, 'get'>, userId: string | null): PersonPrincipal {
  if ((headers.get('authorization') ?? '').trim()) throw new ApiError('unauthenticated', { reason: 'tokens_not_enabled' });
  if (!userId) throw new ApiError('unauthenticated', { reason: 'no_session' });
  return { kind: 'person', userId };
}

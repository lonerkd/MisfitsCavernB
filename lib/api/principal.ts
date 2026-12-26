// Who is asking (build pack slice 2, 2.3 steps 1 and 2). People only for now: the signed-in suite account from the
// session cookie. A bearer token is refused before any data is read, because agent tokens cannot exist until the
// signing key and agent grants are decided (thread-1 S9, S10).
import { ApiError } from './errors';

export interface Principal { kind: 'person'; userId: string }

export function principalFrom(headers: Pick<Headers, 'get'>, userId: string | null): Principal {
  if ((headers.get('authorization') ?? '').trim()) throw new ApiError('unauthenticated', { reason: 'tokens_not_enabled' });
  if (!userId) throw new ApiError('unauthenticated', { reason: 'no_session' });
  return { kind: 'person', userId };
}

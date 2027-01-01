'use client';

// The Sparks panel's calls (BACKLOG 3.88 P4b): list kept/dismissed sparks, promote one into the project,
// dismiss or restore it — the person-only routes of lib/api/handlers/intake.ts + promote.ts, under their
// own session cookie. Every refusal is turned into plain words here, in the shape lib/agents/client.ts set.

import type { ApiIntakeItem, ListResult } from '@/lib/api/handlers/intake';
import type { PromoteResult } from '@/lib/api/handlers/promote';
import type { ProvenanceResult } from '@/lib/api/handlers/provenance';

export type { ApiIntakeItem, ListResult, PromoteResult, ProvenanceResult };
export type PromoteAs = 'spark' | 'reference' | 'note';
export type SparkState = 'kept' | 'dismissed' | 'promoted';

/** A refusal from the API: its code and reason, never its body. */
export class IntakeApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly details: Record<string, unknown>, message: string) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init, credentials: 'same-origin', cache: 'no-store',
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new IntakeApiError(0, 'offline', {}, 'No connection. Try again when you are back online.');
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null) as { error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null;
  if (!res.ok) {
    const e = body?.error;
    throw new IntakeApiError(res.status, e?.code ?? 'internal', e?.details ?? {}, e?.message ?? 'Something went wrong on our side.');
  }
  return body as T;
}

export const listSparks = (pid: string, state: SparkState = 'kept') =>
  call<ListResult>(`/api/v1/projects/${encodeURIComponent(pid)}/intake?view=sparks&state=${state}`);
export const setIntakeState = (pid: string, id: string, state: 'kept' | 'dismissed') =>
  call<ApiIntakeItem>(`/api/v1/projects/${encodeURIComponent(pid)}/intake/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ state }) });
export const promoteIntake = (pid: string, id: string, input: { as: PromoteAs; label?: string }) =>
  call<PromoteResult>(`/api/v1/projects/${encodeURIComponent(pid)}/intake/${encodeURIComponent(id)}/promote`, { method: 'POST', body: JSON.stringify(input) });
export const getProvenance = (pid: string, eid: string, depth = 3) =>
  call<ProvenanceResult>(`/api/v1/projects/${encodeURIComponent(pid)}/provenance/${encodeURIComponent(eid)}?depth=${depth}`);

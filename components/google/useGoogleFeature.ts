'use client';
import { useCallback } from 'react';
import { useToast } from '@/components/ui/Toast';
import { connectGoogle, GoogleNeeds } from '@/lib/google/client';
import type { GoogleFeature } from '@/lib/google/scopes';

/** Turns a Google failure into words, and when Google needs permission, sends the person to grant it (back to this page). */
export function useGoogleFailure(feature: GoogleFeature) {
  const { toast } = useToast();
  return useCallback((e: unknown) => {
    if (e instanceof GoogleNeeds && (e.reason === 'needs-permission' || e.reason === 'not-connected' || e.reason === 'revoked')) {
      toast(`${e.message} Opening Google…`, 'info');
      void connectGoogle([feature]).catch((err) => toast(err instanceof Error ? err.message : 'Google sign-in could not start.', 'error'));
      return;
    }
    toast(e instanceof Error ? e.message : 'Google didn’t answer. Try again.', 'error');
  }, [feature, toast]);
}

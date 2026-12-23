import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { createQueuedFetch } from '@/lib/offline/write-queue';
import { startWriteSync } from '@/lib/offline/write-sync';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder_key';

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  console.warn('Missing Supabase environment variables. Using placeholder values for build.');
}

// The signed-in account, remembered from the last session read, so a write made offline still knows whose it is.
let lastUserId: string | null = null;
const knownUserId = async (): Promise<string | null> => {
  try { lastUserId = (await supabase.auth.getSession()).data.session?.user.id ?? lastUserId; } catch { /* keep the last one */ }
  return lastUserId;
};

export const supabase = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey, {
  // Table writes made with no connection wait on this device and are sent when it is back (lib/offline/write-queue.ts).
  global: {
    fetch: typeof window === 'undefined'
      ? undefined
      : createQueuedFetch({ base: (i, o) => fetch(i, o), restBase: `${supabaseUrl}/rest/v1`, online: () => navigator.onLine, userId: knownUserId }),
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

if (typeof window !== 'undefined') {
  startWriteSync({
    restFetch: (i, o) => fetch(i, o),
    apikey: supabaseAnonKey,
    session: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session ? { userId: data.session.user.id, token: data.session.access_token } : null;
    },
  });
}

export type { Database } from './database.types';

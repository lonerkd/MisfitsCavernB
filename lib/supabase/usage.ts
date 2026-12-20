import { supabase } from '@/lib/supabase/client';

export type PlatformUsage = {
  database_bytes: number;
  storage_bytes: number;
  storage_objects: number;
  users: number;
  largest_tables: Array<{ name: string; bytes: number }>;
};

/** Size figures only the database can give an admin (the RPC refuses anyone else). */
export async function getPlatformUsage(): Promise<PlatformUsage> {
  const { data, error } = await supabase.rpc('admin_platform_usage');
  if (error) throw new Error(error.message);
  return data as unknown as PlatformUsage;
}

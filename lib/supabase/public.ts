import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { withoutRepeats } from '@/lib/portfolio/curation';

/**
 * A session-less anon client for server code that serves public, shareable
 * surfaces (share links, media permalinks). Everything it can read is decided
 * by RLS and the SECURITY DEFINER share RPCs — never by who is signed in.
 */
export function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type PublicClient = NonNullable<ReturnType<typeof publicClient>>;

export interface PortfolioPreview {
  title: string;
  description: string | null;
  year: number | null;
  role: string | null;
  profiles: { username: string | null } | null;
  portfolio_media: { url: string; thumbnail_url: string | null; media_type: string | null }[];
  cover_url: string | null;
}

/** What a shared portfolio's link preview needs, by share token; null when there is none (or the read fails). */
export async function getPortfolioPreview(db: PublicClient | null, token: string): Promise<PortfolioPreview | null> {
  if (!db || !token) return null;
  const { data, error } = await db.rpc('get_shared_portfolio', { p_token: token });
  if (error || !data) return null;
  const d = data as { title: string; description: string | null; year: number | null; role: string | null; cover_url?: string | null; profiles?: { username: string | null } | null; portfolio_media?: PortfolioPreview['portfolio_media'] };
  return {
    title: d.title,
    description: d.description,
    year: d.year,
    role: d.role,
    profiles: d.profiles ?? null,
    portfolio_media: d.portfolio_media ?? [],
    cover_url: d.cover_url ?? null,
  };
}

export interface PortfolioPagePiece {
  title: string; year: number | null; role: string | null; category: string | null; description: string | null;
  cover_url: string | null; accent_color: string | null; share_token: string; pinned?: boolean;
  /** What the person says about this piece (festivals, awards): their own word, so the page labels it. */
  laurels: Array<{ name: string; kind: string; year: number | null }>;
}
export interface PortfolioPageCredit {
  title: string; year: number | null; project_type: string | null; accent_color: string | null; share_token: string;
  kind: string; credit: string; character_name: string | null;
}
export interface PortfolioPageData {
  page: 'unlisted' | 'public';
  profile: { username: string | null; role: string | null; location: string | null; bio: string | null; avatar_url: string | null; status: string | null };
  pieces: PortfolioPagePiece[];
  /** The public films they are credited on (the creator, confirmed crew, cast), one row per credit. */
  credits: PortfolioPageCredit[];
  /** Accepted festival submissions of public films they are credited on: recorded by the film's owner, not typed by the person. */
  verified_laurels: Array<{ film: string; share_token: string; name: string }>;
}

/** A person's page by handle (their username), for the public /u/<handle> page; null when there is none or it is off. Throws when the read fails. */
export async function getPortfolioPage(db: PublicClient | null, handle: string): Promise<PortfolioPageData | null> {
  if (!db || !handle.trim()) return null;
  const { data, error } = await db.rpc('get_portfolio_page', { p_handle: handle });
  if (error) throw new Error(error.message);
  if (!data) return null;
  const d = data as Partial<PortfolioPageData>;
  if (!d.profile || (d.page !== 'public' && d.page !== 'unlisted')) return null;
  // One copy of each piece, decided here, so the page, one-sheet, link preview and share card all count the same.
  const listed = (Array.isArray(d.pieces) ? d.pieces : []).map((p) => ({ ...p, id: p.share_token, laurels: Array.isArray(p.laurels) ? p.laurels : [] }));
  // The copy that is left out keeps its say: its festivals and awards move to the one shown.
  const pieces = withoutRepeats(listed, (kept, left) => ({ ...kept, laurels: [...new Map([...kept.laurels, ...left.laurels].map((l) => [`${l.kind}|${l.name}|${l.year}`, l])).values()] }))
    .map(({ id: _id, ...p }) => p);
  return { page: d.page, profile: d.profile, pieces, credits: Array.isArray(d.credits) ? d.credits : [], verified_laurels: Array.isArray(d.verified_laurels) ? d.verified_laurels : [] };
}

export interface PublicPortfolioCard {
  username: string; role: string | null; location: string | null; bio: string | null; avatar_url: string | null;
  status: string | null; pieces: number; cover_url: string | null;
}

/** People whose portfolio page is public, for the public directory; empty when there is no client. Throws when the read fails. */
export async function listPublicPortfolios(db: PublicClient | null, opts: { q?: string; limit: number; offset: number }): Promise<PublicPortfolioCard[]> {
  if (!db) return [];
  const { data, error } = await db.rpc('list_public_portfolios', { p_query: opts.q || undefined, p_limit: opts.limit, p_offset: opts.offset });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) return [];
  return data as PublicPortfolioCard[];
}

/** The crafts people can be found by (reference data anyone may read), in the order the suite shows them; empty on no client, null when the read failed. */
export async function listCraftNames(db: PublicClient | null): Promise<string[] | null> {
  if (!db) return [];
  const { data, error } = await db.from('crafts').select('name').order('position');
  if (error || !Array.isArray(data)) return null;
  return data.map((c) => c.name);
}

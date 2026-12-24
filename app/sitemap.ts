import type { MetadataRoute } from 'next';
import { publicClient, listPublicPortfolios } from '@/lib/supabase/public';
import { portfolioSitemap } from '@/lib/portfolio/sitemap';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = publicClient();
  const base = (process.env.NEXT_PUBLIC_APP_URL || 'https://misfitscavern.com').replace(/\/$/, '');
  // The front door and the showcase first, then the directory and every public portfolio page.
  return [{ url: `${base}/` }, { url: `${base}/showcase` }, ...(await portfolioSitemap(base, (o) => listPublicPortfolios(db, o).catch((e) => { console.error('sitemap: could not list portfolios', e); return []; })))];
}

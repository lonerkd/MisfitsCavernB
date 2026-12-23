'use client';

import { useEffect, useState } from 'react';
import { listOpenJobTitles } from '@/lib/supabase/jobs';
import { latestScriptPreview } from '@/lib/supabase/scripts';
import { listRecentMediaTitles } from '@/lib/supabase/media';
import { listRecentChannelMessages } from '@/lib/supabase/messages';
import { listRecentWork } from '@/lib/supabase/portfolio';
import { OPEN_JOBS_ASKED, tickerItems } from '@/lib/home/ticker';
import { getPlatformStats } from '@/lib/supabase/stats';
import { awaitOSUser } from '@/lib/os';

export interface LiveData {
  scriptLines: string[];
  assets: { label: string; color: string }[];
  messages: { from: string; text: string; mine: boolean }[];
  latestScriptTitle: string | null;
}

export interface PlatformStats { creators: number; scripts: number; projects: number; concepts: number }

export interface HomeWork { title: string; year: number | null; category: string | null; accent: string | null }

/**
 * The home page's data. Signed out: the public platform totals, who's hiring and what was just published. Signed in: only
 * what was just published (the portfolio module shows it); the totals and the hiring ticker belong to the landing, and a
 * signed-in person's live previews load on their own, when the module grid comes near the screen (`useLivePreview`).
 * `loggedIn` is null until the session is known, so a signed-in person never sees the signed-out page flash by.
 */
export function useHomeData() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [ticker, setTicker] = useState<string[]>([]);
  const [works, setWorks] = useState<HomeWork[]>([]);

  useEffect(() => {
    let alive = true;
    const keepWorks = (published: Awaited<ReturnType<typeof listRecentWork>>) => {
      if (alive) setWorks(published.map((w) => ({ title: w.title, year: w.year, category: w.category, accent: w.accent_color })));
    };
    awaitOSUser().then(async (user) => {
      if (!alive) return;
      setLoggedIn(!!user);
      if (user) {
        // Signed in, Home's own reads (the day, the projects) come first: the totals and the ticker are never shown here.
        keepWorks(await listRecentWork(3));
        return;
      }
      const [platformStats, jobsRes, published] = await Promise.all([
        getPlatformStats(),
        listOpenJobTitles(OPEN_JOBS_ASKED).catch(() => []),
        listRecentWork(3),
      ]);
      if (!alive) return;
      setStats({ creators: platformStats.users, scripts: platformStats.scripts, projects: platformStats.projects, concepts: platformStats.media });
      keepWorks(published);
      setTicker(tickerItems(platformStats, jobsRes, published));
    }).catch((err) => console.error('Home data load failed:', err));
    return () => { alive = false; };
  }, []);

  return { loggedIn, stats, ticker, works };
}

/** No live previews: what a signed-out visitor's grid shows (its captions say what would appear). */
export const NO_LIVE: LiveData = { scriptLines: [], assets: [], messages: [], latestScriptTitle: null };

/**
 * The signed-in module grid's live previews: the latest script's first lines, recent media and recent channel messages. Mount
 * it where the grid is about to be seen (the grid sits at the bottom of Home): the latest script's opening is read to show eleven
 * lines, and it must not compete with the page's first reads. Each part shows what loaded.
 */
export function useLivePreview(): LiveData {
  const [live, setLive] = useState<LiveData>(NO_LIVE);
  useEffect(() => {
    let alive = true;
    const palette = ['#6366f1', '#10b981', '#e8431a', '#f59e0b', '#8b5cf6', '#06b6d4'];
    awaitOSUser().then(async (user) => {
      if (!user) return;
      const [script, recentMedia, recentMessages] = await Promise.all([
        latestScriptPreview().catch(() => null),
        listRecentMediaTitles(6).catch(() => []),
        listRecentChannelMessages(4).catch(() => []),
      ]);
      if (!alive) return;
      setLive({
        scriptLines: script?.head ? script.head.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 11) : [],
        assets: recentMedia.map((a, i) => ({ label: a.title || 'Reference', color: palette[i % palette.length] })),
        messages: recentMessages.slice().reverse().map((m) => ({ from: m.username || 'Someone', text: m.content, mine: m.sender_id === user.id })),
        latestScriptTitle: script?.title || null,
      });
    }).catch((err) => console.error('Home previews load failed:', err));
    return () => { alive = false; };
  }, []);
  return live;
}

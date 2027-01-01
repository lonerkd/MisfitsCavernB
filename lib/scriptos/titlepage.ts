

import { setCacheItem, getCacheItem } from '@/lib/storage/cache-versioning';
import { supabase } from '@/lib/supabase/client';
import { awaitOSUser } from '@/lib/os';

export interface TitlePage {
  title: string;
  credit: string;
  author: string;
  source: string;
  draftDate: string;
  contact: string;
  copyright: string;
  notes: string;
  /** A running line at the top of every page of the PDF, empty (none) by default. `{title}`, `{author}` and `{date}` are filled in from this page. */
  header: string;
  /** How some elements print in the PDF: `slug=bold;character=bolditalic` (`lib/scriptos/element-styles.ts`). Empty: all as before. */
  styles: string;
  /** Set when the person clears the author on purpose, so an empty author is not filled in again. */
  noAuthor?: boolean;
}

/** The fields a person types; `noAuthor` is a flag, not a field. */
export type TitlePageField = Exclude<keyof TitlePage, 'noAuthor'>;

const TITLE_KEY = 'scriptos_title_page';

export function getDefaultTitlePage(): TitlePage {
  return {
    title: 'Untitled Screenplay',
    credit: 'Written by',
    author: '',
    source: '',
    draftDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    contact: '',
    copyright: '',
    notes: '',
    header: '',
    styles: '',
  };
}

const DEFAULT_TITLE_PAGE = getDefaultTitlePage();

const draftDateOf = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/**
 * A title page nobody has filled in says "Untitled Screenplay" over a script that has a name: use the script's own
 * title. Its draft date was today's, so it changed every time the page opened: use the day the script was last
 * saved, which stays put until the writing changes.
 */
export function withScriptTitle(tp: TitlePage, scriptTitle: string | null | undefined, savedAt?: string | null): TitlePage {
  const t = (scriptTitle ?? '').trim();
  let out = tp.title === DEFAULT_TITLE_PAGE.title && t ? { ...tp, title: t } : tp;
  const saved = savedAt ? new Date(savedAt) : null;
  if (saved && !Number.isNaN(saved.getTime()) && tp.draftDate === draftDateOf(new Date())) out = { ...out, draftDate: draftDateOf(saved) };
  return out;
}

export async function getTitlePage(scriptId: string): Promise<TitlePage> {
  if (typeof window === 'undefined') return DEFAULT_TITLE_PAGE;
  try {
    const data = await getCacheItem(`${TITLE_KEY}_${scriptId}`, 'titlepage');
    if (data) {
      return { ...DEFAULT_TITLE_PAGE, ...data };
    }
    return DEFAULT_TITLE_PAGE;
  } catch {
    return DEFAULT_TITLE_PAGE;
  }
}

/**
 * The name a script is "Written by" when nobody has typed one: the signed-in
 * person's own name from their sign-in (Google's full name, Discord's display
 * name), else their username. Empty when signed out.
 */
export async function accountAuthorName(): Promise<string> {
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return '';
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const discord = user.identities?.find((i) => i.provider === 'discord')?.identity_data as Record<string, unknown> | undefined;
    const pick = [meta.full_name, meta.name, discord?.global_name, discord?.full_name]
      .find((v): v is string => typeof v === 'string' && v.trim().length > 0);
    if (pick) return pick.trim();
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', user.id).maybeSingle();
    return (profile?.username ?? '').trim();
  } catch {
    return '';
  }
}

/** An empty author takes the person's own name, unless they cleared it on purpose (owner, 2026-12-19: "Use my name"). */
export function withAuthor(tp: TitlePage, name: string): TitlePage {
  const n = name.trim();
  return !tp.author.trim() && !tp.noAuthor && n ? { ...tp, author: n } : tp;
}

export async function loadTitlePage(scriptId: string): Promise<TitlePage> {
  const tp = await loadStoredTitlePage(scriptId);
  return withAuthor(tp, await accountAuthorName());
}

async function loadStoredTitlePage(scriptId: string): Promise<TitlePage> {
  const cached = await getTitlePage(scriptId);
  try {
    const { data } = await supabase
      .from('script_metadata')
      .select('title_page')
      .eq('script_id', scriptId)
      .maybeSingle();
    if (data?.title_page && Object.keys(data.title_page).length > 0) {
      const merged = { ...DEFAULT_TITLE_PAGE, ...(data.title_page as Partial<TitlePage>) };
      await setCacheItem(`${TITLE_KEY}_${scriptId}`, merged);
      return merged;
    }
  } catch {  }
  return cached;
}

export async function saveTitlePage(scriptId: string, updates: Partial<TitlePage>): Promise<{ success: boolean; error?: string }> {
  try {
    const current = await getTitlePage(scriptId);
    const merged = { ...current, ...updates };

    await setCacheItem(`${TITLE_KEY}_${scriptId}`, merged);

    const user = await awaitOSUser();
    await supabase.from('script_metadata').upsert(
      { script_id: scriptId, title_page: merged, updated_by: user?.id, updated_at: new Date().toISOString() },
      { onConflict: 'script_id' }
    );
    return { success: true };
  } catch {
    return { success: true };
  }
}

export function titlePageToFountain(tp: TitlePage): string {
  const lines: string[] = [];
  if (tp.title) lines.push(`Title: ${tp.title}`);
  if (tp.credit) lines.push(`Credit: ${tp.credit}`);
  if (tp.author) lines.push(`Author: ${tp.author}`);
  if (tp.source) lines.push(`Source: ${tp.source}`);
  if (tp.draftDate) lines.push(`Draft date: ${tp.draftDate}`);
  if (tp.contact) lines.push(`Contact: ${tp.contact}`);
  if (tp.copyright) lines.push(`Copyright: ${tp.copyright}`);
  if (tp.notes) lines.push(`Notes: ${tp.notes}`);
  return lines.join('\n');
}

/** The running header line for the PDF's pages: the page's own `header` with `{title}`, `{author}` and `{date}` filled in. '' means none. */
export function pageHeaderText(tp: Pick<TitlePage, 'header' | 'title' | 'author' | 'draftDate'>, scriptTitle?: string): string {
  const template = (tp.header ?? '').trim();
  if (!template) return '';
  return template
    .replace(/\{title\}/gi, (tp.title || scriptTitle || '').trim())
    .replace(/\{author\}/gi, (tp.author || '').trim())
    .replace(/\{date\}/gi, (tp.draftDate || '').trim())
    .replace(/\s+/g, ' ')
    .trim();
}

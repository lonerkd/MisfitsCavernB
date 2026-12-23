/**
 * Script branches (wishlist 4.12): a draft branched off a script, kept as a script of its own in the same place, that can
 * later take the source's changes or give its own back through a three-way merge (`merge.ts`). The rules live in the
 * database (`20261205000100_script_branches.sql`: who may branch, same project only, never repointed).
 *
 * The common ancestor of the next merge is the branch's `branch_base`. Whichever way a merge goes, the side that was read
 * in ("theirs") is what both sides now hold in common, so after a merge the base becomes that text: `markMerged`.
 */
import { supabase } from '@/lib/supabase/client';

export interface BranchRef {
  id: string;
  title: string;
  updatedAt: string;
}

export interface BranchFamily {
  /** The script this one was branched from, when it is a branch (and the source still exists and can be read). */
  source: BranchRef | null;
  /** The branches made from this script. */
  branches: BranchRef[];
}

const ref = (r: { id: string; title: string; updated_at: string | null }): BranchRef => ({ id: r.id, title: r.title, updatedAt: r.updated_at ?? '' });

/** Where a script stands: its source if it is a branch, and its own branches. */
export async function readBranchFamily(scriptId: string): Promise<BranchFamily> {
  const me = await supabase.from('scripts').select('branch_of').eq('id', scriptId).maybeSingle();
  if (me.error) throw new Error(me.error.message);
  const [source, branches] = await Promise.all([
    me.data?.branch_of
      ? supabase.from('scripts').select('id, title, updated_at').eq('id', me.data.branch_of).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from('scripts').select('id, title, updated_at').eq('branch_of', scriptId).order('updated_at', { ascending: false }),
  ]);
  if (source.error) throw new Error(source.error.message);
  if (branches.error) throw new Error(branches.error.message);
  return { source: source.data ? ref(source.data) : null, branches: (branches.data ?? []).map(ref) };
}

/**
 * Make a branch of the open script, starting from the words on screen (which are also its base). It keeps the script's
 * format and title page. Needs a connection: the database decides whether this person may branch it.
 */
export async function createBranch(
  source: { id: string; project_id?: string | null },
  content: string,
  title: string,
): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Sign in to branch a script');
  const src = await supabase.from('scripts').select('format, title_page, project_id').eq('id', source.id).single();
  if (src.error) throw new Error(src.error.message);
  const ins = await supabase.from('scripts').insert({
    title, content, branch_of: source.id, branch_base: content,
    format: src.data.format, title_page: src.data.title_page, project_id: src.data.project_id,
    created_by: uid, last_edited_by: uid,
  }).select('id').single();
  if (ins.error) throw new Error(ins.error.message);
  return ins.data.id;
}

/** The two texts a merge needs from the server: the other side's words and the branch's base. */
export async function readMergeSides(openId: string, otherId: string): Promise<{ theirs: string; base: string; branchId: string }> {
  const rows = await supabase.from('scripts').select('id, content, branch_of, branch_base').in('id', [openId, otherId]);
  if (rows.error) throw new Error(rows.error.message);
  const open = rows.data.find((r) => r.id === openId);
  const other = rows.data.find((r) => r.id === otherId);
  if (!open || !other) throw new Error('That script can no longer be read');
  // Either the other side is a branch of the open script, or the open script is a branch of it.
  const branch = other.branch_of === openId ? other : open.branch_of === otherId ? open : null;
  if (!branch) throw new Error('These two scripts are not a branch and its source');
  return { theirs: other.content ?? '', base: branch.branch_base ?? '', branchId: branch.id };
}

/** After a merge: what was read in is now common ground, so the next merge starts from it. */
export async function markMerged(branchId: string, theirs: string): Promise<void> {
  // A row the update cannot reach (detached, deleted, or out of reach) returns no error, only no rows: that is a failure.
  const { data, error } = await supabase.from('scripts').update({ branch_base: theirs }).eq('id', branchId).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('the branch is no longer linked to this script');
}

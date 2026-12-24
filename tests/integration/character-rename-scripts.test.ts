import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { renameCharacterRow } from '@/lib/film/rename-character';
import { renameCharacterInOtherScripts } from '@/lib/film/rename-in-other-scripts';
import * as Y from 'yjs';
import { applyScriptUpdate, decodeScriptTextUpdate, encodeScriptTextUpdate, seedScriptText, SCRIPT_TEXT_FIELD } from '@/lib/scriptos/cowriting';

// A project with two scripts that both have NORA: renaming her from one must not come back from the other.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Rename across scripts'));
});
afterAll(async () => { await destroyCast(cast); });

const text = (place: string) => `INT. ${place} - DAY\n\nNORA\nHello.\n`;
const sync = (id: string, script: string) => createStudioApi(cast.sam.client).syncScriptScenes(id, parseScript(script, 'screenplay').scenes);
const names = async () => ((await cast.sam.client.from('characters').select('name').eq('project_id', projectId)).data ?? []).map((r) => r.name).sort();

describe('renaming a character in a project with more than one script', () => {
  it('stays renamed after the other script is synced again', async () => {
    const open = await createScript(cast, projectId, text('KITCHEN'));
    const other = await createScript(cast, projectId, text('GARDEN'));
    await sync(open, text('KITCHEN'));
    await sync(other, text('GARDEN'));
    expect(await names()).toEqual(['NORA']);

    // A third, written as a shared document (co-writing): its document is the truth and must take the name too.
    const shared = await createScript(cast, projectId, text('ATTIC'));
    const doc = new Y.Doc();
    seedScriptText(doc, text('ATTIC'));
    expect((await cast.sam.client.from('scripts').update({ yjs_state: encodeScriptTextUpdate(doc) }).eq('id', shared)).error).toBeNull();

    // Crew renames; an outsider's attempt finds no script and changes none.
    holder.client = cast.riley.client;
    expect(await renameCharacterInOtherScripts(projectId, open, 'NORA', 'X')).toEqual({ renamed: 0, failed: [] });
    holder.client = cast.jordan.client;
    expect(await renameCharacterRow(projectId, 'NORA', 'NORA JAY')).toBeNull();
    expect(await renameCharacterInOtherScripts(projectId, open, 'NORA', 'NORA JAY')).toEqual({ renamed: 2, failed: [] });

    const held = (await cast.sam.client.from('scripts').select('content, yjs_state').eq('id', shared).single()).data!;
    const after = new Y.Doc();
    applyScriptUpdate(after, decodeScriptTextUpdate(held.yjs_state)!);
    expect(after.getText(SCRIPT_TEXT_FIELD).toString()).toBe(held.content);
    expect(held.content).toContain('NORA JAY');

    // What the Studio does when the other script is selected: read its stored text and sync the scenes from it.
    const stored = (await cast.sam.client.from('scripts').select('content').eq('id', other).single()).data!.content!;
    await sync(other, stored);
    expect(await names()).toEqual(['NORA JAY']);
  });
});

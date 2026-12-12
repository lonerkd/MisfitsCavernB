import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, createPersona, destroyCast, adminClient, anonClient, type Cast, type Persona } from './support/personas';
import { createCrewedProject, setVisibility } from './support/project';

// Reporting a shared mood board (/b/<token>) and a shared project (/shared/<token>), and an admin closing the link (BACKLOG 3.14).
// Sam owns the project and shared both; Jordan is crew; Riley is the outsider who holds the links and reports; Casey is the admin.
let cast: Cast;
let casey: Persona;
let projectId = '';
let projectToken = '';
let boardId = '';
let boardToken = '';
const reports = { board: '', project: '' };

beforeAll(async () => {
  cast = await createCast();
  casey = await createPersona('casey');
  const db = adminClient();
  await db.from('profiles').update({ is_admin: true }).eq('id', casey.id);
  const made = await createCrewedProject(cast, `report-links-${Date.now()}`);
  projectId = made.projectId;
  projectToken = made.shareToken as string;
  await setVisibility(cast, projectId, 'link');
  const board = await cast.sam.client.from('mood_boards').insert({ project_id: projectId, name: 'Night palette' }).select('id').single();
  if (board.error) throw board.error;
  boardId = board.data.id;
  const share = await cast.sam.client.from('mood_board_shares').insert({ board_id: boardId, project_id: projectId }).select('token').single();
  if (share.error) throw share.error;
  boardToken = share.data.token;
});
afterAll(async () => {
  const db = adminClient();
  const ids = Object.values(reports).filter(Boolean);
  await db.from('audit_logs').delete().in('resource_id', [...ids, boardId, projectId]);
  await db.from('notifications').delete().eq('user_id', cast.riley.id).eq('type', 'report');
  await db.from('reports').delete().in('id', ids);
  await db.from('projects').delete().eq('id', projectId);
  await db.from('profiles').update({ is_admin: false }).eq('id', casey.id);
  await destroyCast({ ...cast, casey });
});

describe('resolving a share link to what it shows', () => {
  it('a signed-in visitor gets the board id from a live link; a stranger without a session and a wrong token get nothing', async () => {
    expect((await cast.riley.client.rpc('get_shared_board_id', { p_token: boardToken })).data).toBe(boardId);
    expect((await cast.riley.client.rpc('get_shared_board_id', { p_token: 'x'.repeat(64) })).data).toBeNull();
    expect((await cast.riley.client.rpc('get_shared_board_id', { p_token: '' })).data).toBeNull();
    expect((await anonClient().rpc('get_shared_board_id', { p_token: boardToken })).data ?? null).toBeNull();
    expect((await cast.riley.client.rpc('get_shared_project_id', { p_token: projectToken })).data).toBe(projectId);
  });

  it('an expired board link resolves to nothing', async () => {
    const db = adminClient();
    await db.from('mood_board_shares').update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq('board_id', boardId);
    expect((await cast.riley.client.rpc('get_shared_board_id', { p_token: boardToken })).data).toBeNull();
    await db.from('mood_board_shares').update({ expires_at: null }).eq('board_id', boardId);
  });

  it('the crew can read the board inside the project; the outsider cannot (so the flag shows only to the outsider)', async () => {
    expect((await cast.jordan.client.from('mood_boards').select('id').eq('id', boardId)).data).toHaveLength(1);
    expect((await cast.riley.client.from('mood_boards').select('id').eq('id', boardId)).data).toHaveLength(0);
    expect((await cast.riley.client.from('projects').select('id').eq('id', projectId)).data).toHaveLength(0);
  });
});

describe('reporting a shared board and a shared project', () => {
  it('the outsider reports both, once each', async () => {
    const b = await cast.riley.client.from('reports').insert({ kind: 'board', target_id: boardId, reason: 'Someone else’s photos' }).select('id').single();
    expect(b.error).toBeNull();
    reports.board = b.data!.id;
    const p = await cast.riley.client.from('reports').insert({ kind: 'project', target_id: projectId, reason: 'Spam page' }).select('id').single();
    expect(p.error).toBeNull();
    reports.project = p.data!.id;
    expect((await cast.riley.client.from('reports').insert({ kind: 'board', target_id: boardId, reason: 'Again' })).error?.code).toBe('23505');
  });

  it('nobody but an admin reads what was reported or closes the link', async () => {
    for (const p of [cast.sam, cast.jordan, cast.riley]) {
      expect((await p.client.rpc('admin_reported_item', { p_report: reports.board })).error).not.toBeNull();
      expect((await p.client.rpc('admin_report_target', { p_report: reports.project })).error).not.toBeNull();
      expect((await p.client.rpc('admin_hide_content', { p_kind: 'board', p_target: boardId, p_hidden: true, p_reason: 'x' })).error).not.toBeNull();
      expect((await p.client.rpc('admin_moderate_report', { p_report: reports.project, p_action: 'hide', p_reason: 'x' })).error).not.toBeNull();
    }
    expect((await adminClient().from('mood_board_shares').select('board_id').eq('board_id', boardId)).data).toHaveLength(1);
    expect((await adminClient().from('projects').select('visibility').eq('id', projectId).single()).data?.visibility).toBe('link');
  });

  it('the admin reads the board, the project, who shared them and that the links are open', async () => {
    const board = (await casey.client.rpc('admin_reported_item', { p_report: reports.board })).data?.[0];
    expect(board).toMatchObject({ title: 'Night palette', share_token: boardToken });
    const project = (await casey.client.rpc('admin_reported_item', { p_report: reports.project })).data?.[0];
    expect(project).toMatchObject({ detail: 'link', share_token: projectToken });
    for (const id of [reports.board, reports.project]) {
      expect((await casey.client.rpc('admin_report_target', { p_report: id })).data?.[0]).toMatchObject({ author_id: cast.sam.id, hidden: false });
    }
  });
});

describe('an admin closes the links', () => {
  it('closing the board link stops the public page; the board stays for the crew; the reporter is told', async () => {
    expect((await casey.client.rpc('admin_moderate_report', { p_report: reports.board, p_action: 'hide', p_reason: 'Not theirs to share' })).error).toBeNull();
    expect((await anonClient().rpc('get_shared_board', { p_token: boardToken })).data).toBeNull();
    expect((await cast.riley.client.rpc('get_shared_board_id', { p_token: boardToken })).data).toBeNull();
    expect((await cast.jordan.client.from('mood_boards').select('id').eq('id', boardId)).data).toHaveLength(1);
    expect((await casey.client.rpc('admin_report_target', { p_report: reports.board })).data?.[0]).toMatchObject({ hidden: true });
    expect((await casey.client.rpc('admin_reported_item', { p_report: reports.board })).data?.[0]?.share_token).toBeNull();
    const r = (await adminClient().from('reports').select('status, outcome').eq('id', reports.board).single()).data;
    expect(r).toMatchObject({ status: 'resolved', outcome: 'hidden' });
    const told = (await cast.riley.client.from('notifications').select('body').eq('type', 'report')).data ?? [];
    expect(told.some((n) => n.body?.includes('a shared mood board'))).toBe(true);
  });

  it('closing the project link takes it back to its crew only', async () => {
    expect((await casey.client.rpc('admin_moderate_report', { p_report: reports.project, p_action: 'hide', p_reason: 'Spam' })).error).toBeNull();
    expect((await adminClient().from('projects').select('visibility').eq('id', projectId).single()).data?.visibility).toBe('team');
    expect((await cast.riley.client.rpc('get_shared_project_id', { p_token: projectToken })).data).toBeNull();
    expect((await cast.jordan.client.from('projects').select('id').eq('id', projectId)).data).toHaveLength(1);
    expect((await casey.client.rpc('admin_report_target', { p_report: reports.project })).data?.[0]).toMatchObject({ hidden: true });
  });

  it('a closed link is not reopened from the queue, and an unknown board is refused', async () => {
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'board', p_target: boardId, p_hidden: false })).error).not.toBeNull();
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'project', p_target: projectId, p_hidden: false })).error).not.toBeNull();
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'board', p_target: '00000000-0000-0000-0000-000000000000', p_hidden: true, p_reason: 'x' })).error?.code).toBe('P0002');
  });
});

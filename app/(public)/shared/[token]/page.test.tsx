// @vitest-environment jsdom
// /shared/[token]: the real page and the real Supabase client, with only `fetch` faked.
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SharedProjectPage from './page';

vi.mock('@/components/ui/GrainOverlay', () => ({ default: () => null }));
vi.mock('@/components/ui/ReportSharedLink', () => ({ default: () => null }));
vi.mock('./AskToBeCredited', () => ({ default: () => null, AskToBeCredited: () => null }));

const project = { title: 'Pier', description: null, status: 'released', accent_color: null, visibility: 'public', creator_username: 'sam' };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

function serve(failing: string | null, found = true) {
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (failing && url.includes(`/rpc/${failing}`)) return json({ message: 'down' }, 500);
    if (url.includes('/rpc/get_shared_project')) return json(found ? [project] : []);
    if (url.includes('/rpc/get_shared_lookbook')) return json({ media: [], scenes: [] });
    return json({ credits: [], laurels: [] });
  });
}
const render = async () => renderToStaticMarkup(await SharedProjectPage({ params: Promise.resolve({ token: 't' }) }));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://supabase.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('/shared/[token]', () => {
  it('shows a shared project, and says so when a link leads nowhere', async () => {
    serve(null);
    expect(await render()).toContain('Pier');
    serve(null, false);
    expect(await render()).toContain('isn’t shared');
  });

  it.each(['get_shared_project', 'get_shared_lookbook', 'get_press_kit'])(
    'a failed %s is an error, never “not shared”, “nothing published” or no credits',
    async (rpc) => {
      serve(rpc);
      await expect(render()).rejects.toThrow();
    },
  );
});

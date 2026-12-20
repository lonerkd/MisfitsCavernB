import { redirect } from 'next/navigation';
import { pathAddressQuery, resolveStudioPath } from '@/lib/os/studio-paths';

/** `/studio/<section>/<tool>` is the short form of the query address: rewritten here, at the URL boundary only (3.75 item 3b). */
export default async function StudioPathAddress({
  params,
  searchParams,
}: {
  params: Promise<{ section: string; tool?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { section, tool } = await params;
  const rest = await searchParams;
  const addr = tool && tool.length > 1 ? null : resolveStudioPath(section, tool?.[0] ?? null);
  if (!addr) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(rest)) for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, one);
    redirect(q.size ? `/studio?${q}` : '/studio');
  }
  redirect('/studio?' + pathAddressQuery(addr, rest));
}

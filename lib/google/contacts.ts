// Map Google People API search results to what the suite's pickers need. Pure.
export interface GoogleContact { name: string; email: string | null; phone: string | null }

interface PersonResult { person?: { names?: { displayName?: string }[]; emailAddresses?: { value?: string }[]; phoneNumbers?: { value?: string }[] } }

export function mapContacts(body: unknown, limit = 8): GoogleContact[] {
  const results = (body as { results?: PersonResult[] } | null)?.results;
  if (!Array.isArray(results)) return [];
  const out: GoogleContact[] = [];
  for (const r of results) {
    const p = r?.person;
    const name = p?.names?.[0]?.displayName?.trim();
    const email = p?.emailAddresses?.[0]?.value?.trim() || null;
    const phone = p?.phoneNumbers?.[0]?.value?.trim() || null;
    if (!name && !email) continue;
    out.push({ name: name || (email as string), email, phone });
    if (out.length >= limit) break;
  }
  return out;
}

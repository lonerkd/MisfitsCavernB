

export interface ReferenceResult {
  id: string;
  title: string;
  thumbnail: string;
  url: string;
  source: string;
  sourceUrl: string;
  creator?: string;
}

export interface ReferenceSearchResponse {
  results: ReferenceResult[];
  totalPages: number;
  page: number;
  /** Which source answered, so paging stays with it and the UI can credit it. */
  provider?: 'openverse' | 'commons';
  /** The search could not be run — not the same as finding nothing. */
  unavailable?: boolean;
}

export async function searchReferences(query: string, page = 1, from?: ReferenceSearchResponse['provider']): Promise<ReferenceSearchResponse> {
  const q = query.trim();
  if (!q) return { results: [], totalPages: 0, page: 1 };

  try {
    const res = await fetch(`/api/references/search?q=${encodeURIComponent(q)}&page=${page}${from ? `&from=${from}` : ''}`);
    if (!res.ok) return { results: [], totalPages: 0, page, unavailable: true };
    return res.json();
  } catch {
    return { results: [], totalPages: 0, page, unavailable: true };
  }
}

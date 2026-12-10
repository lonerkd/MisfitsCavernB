// The public showcase feed (design upgrade Wave 3): published media from
// projects their owners made Public, as gallery cards. Pure mapping so the
// page's loading / error / empty states stay honest and testable.

import { videoEmbed } from '@/lib/studio/media-kind';

export interface ShowcaseRow {
  media_id: string;
  kind: string;
  title: string;
  project_title: string;
  share_token: string;
  storage_path: string;
  external_url: string;
}

export interface ShowcasePhoto {
  id: string;
  imageUrl: string;
  title: string;
  caption: string;
  href: string;
}

/** Rows with no still to show (a video with no thumbnail, a link with no image) get no card. */
export function showcasePhotos(rows: ShowcaseRow[] | null | undefined): ShowcasePhoto[] {
  return (rows ?? []).flatMap((m) => {
    const imageUrl = m.kind === 'image'
      ? (m.storage_path ? `/m/${m.media_id}` : m.external_url)
      : videoEmbed(m.external_url)?.thumbnail ?? null;
    return imageUrl
      ? [{ id: m.media_id, imageUrl, title: m.title || m.project_title, caption: m.project_title, href: `/shared/${m.share_token}` }]
      : [];
  });
}

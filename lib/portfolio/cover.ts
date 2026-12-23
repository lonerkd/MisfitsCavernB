// Which Library images may become a portfolio cover, and the address that
// keeps working on a public page. Pure, so the picker and the tests read the
// same rules the /m/<id> route enforces (app/(suite)/m/[id]/route.ts): an
// upload serves only while it is published (`shared`), not hidden, and its
// project is link- or public-shared. A linked image needs none of that — it
// already lives at a public https address, so it is used as-is (the pitch
// board's precedent). Anything else is refused with the reason in plain
// words, so the picker can say what to fix instead of just greying out.
import { isCoverUrl } from './header';

/** The parts of a Library item the cover rules read. */
export interface CoverCandidate {
  id: string;
  kind: string;
  storagePath: string | null;
  externalUrl: string | null;
  shared: boolean;
  lifecycle?: string | null;
  hiddenAt?: string | null;
  /** The visibility of the project the item lives in: private, team, link or public. */
  projectVisibility?: string | null;
}

export type CoverRefusal =
  | 'not-image'
  | 'archived'
  | 'hidden'
  | 'unpublished'
  | 'private-project'
  | 'not-https'
  | 'no-image';

export type CoverChoice =
  | { url: string; reason: null; note: null }
  | { url: null; reason: CoverRefusal; note: string };

const refuse = (reason: CoverRefusal, note: string): CoverChoice => ({ url: null, reason, note });

/**
 * The cover address for a Library item, or why it cannot be one yet.
 * `origin` is the site's own address (window.location.origin in the picker),
 * so an upload's stable /m/<id> link is stored whole, like the pitch board's.
 */
export function coverUrlFor(media: CoverCandidate, origin: string): CoverChoice {
  if (media.kind !== 'image') {
    return refuse('not-image', 'Only an image can be a cover.');
  }
  if (media.lifecycle === 'archived') {
    return refuse('archived', 'This image is archived. Bring it back in the Library first.');
  }
  if (media.hiddenAt) {
    return refuse('hidden', 'This image was hidden after a report, so it cannot be a cover.');
  }
  if (media.storagePath) {
    // An upload: /m/<id> serves it only while published from a shared project.
    if (!media.shared) {
      return refuse('unpublished', 'Not published yet. Turn on “Include in share link” for it in the Library and it can be a cover.');
    }
    if (media.projectVisibility !== 'link' && media.projectVisibility !== 'public') {
      return refuse('private-project', 'Its project is not shared. Make the project link-only or public and this image can be a cover.');
    }
    return { url: `${origin.replace(/\/+$/, '')}/m/${media.id}`, reason: null, note: null };
  }
  if (media.externalUrl) {
    if (!isCoverUrl(media.externalUrl)) {
      return refuse('not-https', 'This image is linked over http, not https, so browsers would block it as a cover. Re-add it to the Library with an https link.');
    }
    return { url: media.externalUrl.trim(), reason: null, note: null };
  }
  return refuse('no-image', 'This Library item has no image file or link to show.');
}

// Highland import (wishlist 4.9). A .highland file is, by its maker's own description
// (quoteunquoteapps.com/highland-2/highland-format), a Zip of a TextBundle: a folder holding `text.fountain` (or
// `text.markdown` / `text.txt`), the plain text of the document as it stands, beside `info.json` and `assets/`. The script
// is that text file; everything else (binned items, highlighting, sprints, revisions) is Highland's own and is not read.
// The Zip is read by ./zip.

import { bytesOf, entriesOf } from './zip';

const TEXT_FILE = /(^|\/)text\.(fountain|markdown|md|txt)$/i;
const RANK: Record<string, number> = { fountain: 0, markdown: 1, md: 1, txt: 2 };

/** The script inside a .highland file, as Fountain text. Throws with a reason a person can read. */
export async function highlandText(buf: Uint8Array): Promise<string> {
  const candidates = entriesOf(buf, 'Highland')
    .filter((e) => TEXT_FILE.test(e.name) && !/(^|\/)(__MACOSX|assets)\//.test(e.name))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length
      || RANK[a.name.split('.').pop()!.toLowerCase()] - RANK[b.name.split('.').pop()!.toLowerCase()]);
  if (!candidates.length) throw new Error('there is no script text inside it');
  const text = new TextDecoder('utf-8').decode(await bytesOf(buf, candidates[0]));
  return text.replace(/^﻿/, '');
}

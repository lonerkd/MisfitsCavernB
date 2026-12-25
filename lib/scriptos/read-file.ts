// Reading a script file the person picked (Fountain, Final Draft, Highland, Celtx, PDF, text) into script text.
// One reader for Import and for Compare, so both take the same files and say the same thing when one cannot be read.

export interface ReadScript {
  /** The file name without its extension. */
  title: string;
  text: string;
  /** More to tell the person about what was read ('' when there is nothing). */
  note: string;
}

const failure = (message: string, cause: unknown) => {
  console.error(cause);
  return new Error(message);
};

function asText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/** Rejects with an Error whose message is meant for the person. */
export async function readScriptFile(file: File): Promise<ReadScript> {
  const title = file.name.replace(/\.(fountain|txt|fdx|pdf|highland|celtx)$/i, '');
  const read = (text: string, note = ''): ReadScript => ({ title, text, note });

  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    const raw = await import('@/lib/scriptos/pdfImport')
      .then(({ extractTextFromPdf }) => extractTextFromPdf(file))
      .catch((e) => { throw failure('Could not read that PDF.', e); });
    // A scan or a picture of a page has no text to read: say so, don't hand back an empty script.
    if (!raw.trim()) throw new Error('That PDF has no text to read — it looks like a scan. Export the script as a text PDF, or import a Fountain or Final Draft file.');
    return read(raw);
  }

  if (/\.highland$/i.test(file.name)) {
    // A Zip of a TextBundle: its text.fountain is the script (lib/scriptos/highland.ts).
    try {
      const [buf, { highlandText }, { importToContent }] = await Promise.all([file.arrayBuffer(), import('@/lib/scriptos/highland'), import('@/lib/scriptos/import')]);
      return read(importToContent(await highlandText(new Uint8Array(buf)), `${title}.fountain`).content);
    } catch (e) {
      throw failure(`Could not read that Highland file: ${(e as Error).message}.`, e);
    }
  }

  if (/\.celtx$/i.test(file.name)) {
    // A Zip holding the script as HTML (lib/scriptos/celtx.ts).
    try {
      const [buf, { celtxScript }] = await Promise.all([file.arrayBuffer(), import('@/lib/scriptos/celtx')]);
      const { text, others } = await celtxScript(new Uint8Array(buf));
      // One script is read: say so when the project held more, so none is thought to be taken.
      return read(text, others ? ` The file holds ${others + 1} scripts; only the longest was imported.` : '');
    } catch (e) {
      throw failure(`Could not read that Celtx file: ${(e as Error).message}.`, e);
    }
  }

  if (/\.(fdx|fountain)$/i.test(file.name)) {
    try {
      const [raw, { importToContent }] = await Promise.all([asText(file), import('@/lib/scriptos/import')]);
      return read(importToContent(raw, file.name).content);
    } catch (e) {
      throw failure(`Could not read that ${file.name.split('.').pop()} file.`, e);
    }
  }

  try {
    return read(await asText(file));
  } catch (e) {
    throw failure('Could not read that file.', e);
  }
}

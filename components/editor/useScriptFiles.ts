'use client';

// Getting a script in and out of the editor: import (Fountain, FDX, Highland, PDF, text)
// and export (text, Fountain, FDX, PDF, RTF, a web page). Extracted from the editor page so the
// page only wires them to its state.

import { useCallback } from 'react';
import { importScriptFromText, type StoredScript } from '@/lib/scriptos/storage';
import { importDoubts, importMessage } from '@/lib/scriptos/import-report';
import { exportScriptAsText, exportScriptAsFdx, exportScriptAsPdf } from '@/lib/scriptos/export';
import type { TitlePage } from '@/lib/scriptos/titlepage';

type Toast = (message: string, kind?: 'success' | 'error' | 'info') => void;

export function useScriptImport({ setScripts, setCurrentScript, setContent, toast }: {
  setScripts: (update: (prev: StoredScript[]) => StoredScript[]) => void;
  setCurrentScript: (script: StoredScript) => void;
  setContent: (text: string) => void;
  toast: Toast;
}) {
  return useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const title = file.name.replace(/\.(fountain|txt|fdx|pdf|highland|celtx)$/i, '');

    const finish = async (text: string, also = '') => {
      const imported = await importScriptFromText(text, title);
      if (imported) {
        setScripts((prev) => [...prev, imported]);
        setCurrentScript(imported);
        setContent(text);
        toast(importMessage(title, importDoubts(text)) + also, 'success');
      }
    };

    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      toast('Extracting PDF…', 'success');
      import('@/lib/scriptos/pdfImport')
        .then(({ extractTextFromPdf }) => extractTextFromPdf(file))
        .then((raw) => {
          // A scan or a picture of a page has no text to read: say so, don't import an empty script.
          if (!raw.trim()) { toast('That PDF has no text to read — it looks like a scan. Export the script as a text PDF, or import a Fountain or Final Draft file.', 'error'); return; }
          finish(raw);
        })
        .catch((err) => {
          console.error(err);
          toast('Could not read that PDF.', 'error');
        });
      return;
    }

    if (/\.highland$/i.test(file.name)) {
      // A Zip of a TextBundle: its text.fountain is the script (lib/scriptos/highland.ts).
      Promise.all([file.arrayBuffer(), import('@/lib/scriptos/highland'), import('@/lib/scriptos/import')])
        .then(async ([buf, { highlandText }, { importToContent }]) => importToContent(await highlandText(new Uint8Array(buf)), `${title}.fountain`))
        .then(({ content }) => finish(content))
        .catch((err: Error) => {
          console.error(err);
          toast(`Could not read that Highland file: ${err.message}.`, 'error');
        });
      return;
    }

    if (/\.celtx$/i.test(file.name)) {
      // A Zip holding the script as HTML (lib/scriptos/celtx.ts).
      Promise.all([file.arrayBuffer(), import('@/lib/scriptos/celtx')])
        .then(([buf, { celtxScript }]) => celtxScript(new Uint8Array(buf)))
        // One script is opened here: say so when the project held more, so none is thought to be imported.
        .then(({ text, others }) => finish(text, others ? ` The file holds ${others + 1} scripts; only the longest was imported.` : ''))
        .catch((err: Error) => {
          console.error(err);
          toast(`Could not read that Celtx file: ${err.message}.`, 'error');
        });
      return;
    }

    if (/\.(fdx|fountain)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const raw = ev.target?.result as string;
        import('@/lib/scriptos/import')
          .then(({ importToContent }) => importToContent(raw, file.name))
          .then(({ content }) => finish(content))
          .catch((err) => {
            console.error(err);
            toast(`Could not read that ${file.name.split('.').pop()} file.`, 'error');
          });
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => { finish(ev.target?.result as string); };
    reader.readAsText(file);
  }, [setScripts, setCurrentScript, setContent, toast]);
}

export function useScriptExport({ currentScript, content, titlePage, toast, onDone }: {
  currentScript: StoredScript | null;
  content: string;
  titlePage: TitlePage;
  toast: Toast;
  onDone: () => void;
}) {
  return useCallback((format: string) => {
    if (!currentScript) return;
    if (format === 'txt' || format === 'fountain') {
      exportScriptAsText({ ...currentScript, content }, format as 'txt' | 'fountain');
      toast(`Exported as .${format}`, 'success');
    } else if (format === 'fdx') {
      exportScriptAsFdx({ ...currentScript, content })
        .then(() => toast('Exported as .fdx (Final Draft)', 'success'))
        .catch(() => toast('Could not make the .fdx — check your connection and try again.', 'error'));
    } else if (format === 'pdf') {
      toast('Generating PDF...', 'info');
      exportScriptAsPdf({ ...currentScript, content }, titlePage).catch(() => toast('Could not make the PDF — check your connection and try again.', 'error'));
    } else if (format === 'rtf' || format === 'webpage') {
      void (async () => {
        try {
          const files = await import('@/lib/scriptos/screenplay-files');
          const { downloadText } = await import('@/lib/print/download');
          const base = currentScript.title.replace(/[^a-z0-9]/gi, '_');
          const page = { ...titlePage, title: titlePage?.title || currentScript.title || 'Untitled' };
          const ext = format === 'rtf' ? 'rtf' : 'html';
          const ok = format === 'rtf'
            ? downloadText(`${base}.${ext}`, files.screenplayRtf(content, page), 'application/rtf')
            : downloadText(`${base}.${ext}`, files.screenplayHtml(content, page), 'text/html');
          toast(ok ? `Exported as .${ext}` : 'Could not save the file here.', ok ? 'success' : 'error');
        } catch {
          toast('Could not make that file. Check your connection and try again.', 'error');
        }
      })();
    } else if (format === 'srt' || format === 'vtt') {
      // Subtitles from the dialogue. A script has no timecode: the file's name and the message say the times are estimates.
      void (async () => {
        try {
          const subs = await import('@/lib/scriptos/subtitles');
          const { downloadText } = await import('@/lib/print/download');
          const cues = subs.subtitleCues(content);
          if (!cues.length) { toast('There is no dialogue to make subtitles from.', 'info'); return; }
          const name = `${currentScript.title.replace(/[^a-z0-9]/gi, '_')}-estimated-times.${format}`;
          const ok = format === 'srt' ? downloadText(name, subs.toSrt(cues), 'application/x-subrip') : downloadText(name, subs.toVtt(cues), 'text/vtt');
          toast(ok ? 'Subtitles saved. Their times are estimates: re-time them against the cut.' : 'Could not save the file here.', ok ? 'success' : 'error');
        } catch {
          toast('Could not make the subtitles. Check your connection and try again.', 'error');
        }
      })();
    } else if (format === 'publish' || format === 'build' || format === 'md' || format === 'html') {
      // The publish step (BACKLOG 3.51): a video script's publish package, a game script's build sheet,
      // or an article's publish-ready file.
      void (async () => {
        try {
          const fe = await import('@/lib/scriptos/format-export');
          const { downloadText } = await import('@/lib/print/download');
          const s = { ...currentScript, content };
          const base = currentScript.title.replace(/[^a-z0-9]/gi, '_');
          const generated = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
          const ok = format === 'publish'
            ? downloadText(`${base}-publish.md`, fe.videoPublishPackage(s, generated), 'text/markdown')
            : format === 'build'
              ? downloadText(`${base}-build.md`, fe.gameBuildSheet(s, generated), 'text/markdown')
              : format === 'md'
                ? downloadText(`${base}.md`, fe.proseMarkdown(s, titlePage?.title), 'text/markdown')
                : downloadText(`${base}.html`, fe.proseHtml(s, generated, titlePage?.title), 'text/html');
          toast(ok ? (format === 'publish' ? 'Publish package saved as .md' : format === 'build' ? 'Build sheet saved as .md' : `Exported as .${format}`) : 'Could not save the file here.', ok ? 'success' : 'error');
        } catch {
          toast('Could not make that file — check your connection and try again.', 'error');
        }
      })();
    } else {
      exportScriptAsText({ ...currentScript, content }, 'txt');
      toast('Exported as .txt', 'success');
    }
    onDone();
  }, [currentScript, content, titlePage, toast, onDone]);
}

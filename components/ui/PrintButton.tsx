'use client';

import React, { useState } from 'react';
import { Download, Printer, Sheet } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { PrintSuiteDialog } from '@/components/ui/PrintSuiteDialog';
import { printDocument } from '@/lib/print/print';
import { downloadBytes, downloadCsv, downloadText } from '@/lib/print/download';
import { hasTable } from '@/lib/print/csv';
import type { PrintDoc } from '@/lib/print/kit';
import s from '@/components/studio/studio.module.css';

/**
 * Print, the MIX way (owner, 2026-12-13): everywhere, one Print suite
 * button routes into the suite — this document's Print / PDF and CSV
 * (Excel where it has one) plus the hub of every document. ScriptOS and
 * the call sheet keep their local pair (`local`), because printing there
 * is part of the act itself. The document is built when a button is
 * pressed, so the page is what is on screen now.
 */
export function PrintButton({ build, label, csv = true, excel, local = false, sheet }: {
  build: () => PrintDoc;
  label: string;
  csv?: boolean;
  excel?: () => { fileName: string; xml: string } | { fileName: string; bytes: Uint8Array; type: string };
  /** Keep the Print / PDF + CSV pair in place (ScriptOS, call sheet). */
  local?: boolean;
  /** Said on the button where one view prints two documents, so the two can be told apart. */
  sheet?: string;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const make = (): PrintDoc | null => {
    try { return build(); } catch (e) { toast(e instanceof Error ? e.message : 'Could not prepare the page to print.', 'error'); return null; }
  };
  const print = () => {
    const doc = make();
    if (doc && !printDocument(doc)) toast('Could not open the print dialog.', 'error');
  };
  const save = () => {
    const doc = make();
    if (!doc) return;
    if (!hasTable(doc)) { toast('There is nothing in a table to save yet.', 'info'); return; }
    if (!downloadCsv(doc)) toast('Could not save the file.', 'error');
  };
  const saveExcel = () => {
    try {
      const f = excel!();
      const saved = 'bytes' in f ? downloadBytes(f.fileName, f.bytes, f.type) : downloadText(f.fileName, f.xml, 'application/xml');
      if (!saved) toast('Could not save the file.', 'error');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not prepare the spreadsheet.', 'error'); }
  };
  if (!local) {
    return (
      <>
        <button type="button" className={`${s.btn} ${s.small}`} onClick={() => setOpen(true)} aria-label={`Print suite: ${sheet ?? label}`}>
          <Printer size={12} aria-hidden /> {sheet ? `Print suite: ${sheet}` : 'Print suite'}
        </button>
        {open && (
          <PrintSuiteDialog
            label={label}
            onPrint={print}
            onCsv={csv ? save : undefined}
            onExcel={excel ? saveExcel : undefined}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  }
  return (
    <span style={{ display: 'inline-flex', gap: 6 }}>
      <button type="button" className={`${s.btn} ${s.small}`} onClick={print} aria-label={`Print / PDF: ${label}`}>
        <Printer size={12} aria-hidden /> Print / PDF
      </button>
      {csv && (
        <button type="button" className={`${s.btn} ${s.small}`} onClick={save} aria-label={`CSV: ${label}`}>
          <Download size={12} aria-hidden /> CSV
        </button>
      )}
      {excel && (
        <button type="button" className={`${s.btn} ${s.small}`} onClick={saveExcel} aria-label={`Excel: ${label}`}>
          <Sheet size={12} aria-hidden /> Excel
        </button>
      )}
    </span>
  );
}

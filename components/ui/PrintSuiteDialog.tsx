'use client';

import React from 'react';
import Link from 'next/link';
import { Download, Printer, Sheet } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { PRINT_SUITE_HREF } from '@/lib/print/suite';
import s from '@/components/studio/studio.module.css';

/**
 * The print suite, entered from a tool: this document's Print / PDF and
 * CSV (and Excel where it has one), and the way to the hub that lists
 * every document the project can put on paper. The document is built by
 * its tool when a button is pressed, so the page is what is on screen
 * now. ScriptOS and the call sheet keep their local pair and never
 * open this.
 */
export function PrintSuiteDialog({ label, busy, onPrint, onCsv, onExcel, onClose }: {
  label: string;
  busy?: boolean;
  onPrint: () => void;
  onCsv?: () => void;
  onExcel?: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title="Print suite" eyebrow={label} onClose={onClose}>
      <p className={s.hint} style={{ marginBottom: 12 }}>
        Print {label}, or save its tables. Every document the project can put on paper lives in the print suite hub.
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <Button variant="quiet" size="sm" onClick={onPrint} disabled={busy} aria-label={`Print / PDF: ${label}`}>
          <Printer aria-hidden /> Print / PDF
        </Button>
        {onCsv && (
          <Button variant="quiet" size="sm" onClick={onCsv} disabled={busy} aria-label={`CSV: ${label}`}>
            <Download aria-hidden /> CSV
          </Button>
        )}
        {onExcel && (
          <Button variant="quiet" size="sm" onClick={onExcel} disabled={busy} aria-label={`Excel: ${label}`}>
            <Sheet aria-hidden /> Excel
          </Button>
        )}
      </div>
      <Link href={PRINT_SUITE_HREF} className={s.hint} onClick={onClose}>
        Open the print suite — every document, grouped by where the work lives
      </Link>
    </Modal>
  );
}

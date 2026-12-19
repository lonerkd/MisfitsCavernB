'use client';

import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { PrintSuiteDialog } from '@/components/ui/PrintSuiteDialog';
import { useToast } from '@/components/ui/Toast';
import { listRecords, type RecordKind } from '@/lib/supabase/productionRecords';
import { recordsDoc, RECORD_PRINT } from '@/lib/studio/records-print';
import { characterName, sceneChip } from '@/lib/studio/record-links';
import { printDocument } from '@/lib/print/print';
import { downloadCsv } from '@/lib/print/download';
import type { PrintDoc } from '@/lib/print/kit';
import { useStudio } from '../StudioContext';
import { useRecordTargets } from './RecordLinks';
import { cx } from '../ui';
import s from '../studio.module.css';

/** One role tool's records, through the print suite: the scattered pair routes into the suite (MIX design); the list is read fresh when pressed, so the page is what is saved, not what was loaded. */
export function PrintRecordsButton({ kind }: { kind: RecordKind }) {
  const { project, media } = useStudio();
  const { toast } = useToast();
  const t = useRecordTargets();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const run = async (act: (doc: PrintDoc) => boolean, failed: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const rows = await listRecords(project.id, kind);
      const doc = recordsDoc({
        kind, project: project.title, accent: project.accent_color, logo: project.logo_url,
        rows,
        sceneOf: (r) => sceneChip(r as never, t.sceneById),
        characterOf: (r) => characterName(r as never, t.characterById),
        mediaTitle: (id) => media.rows.find((m) => m.id === id)?.title || null,
        generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
      });
      if (!act(doc)) toast(failed, 'error');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read the list to print it.', 'error');
    } finally { setBusy(false); }
  };

  const label = RECORD_PRINT[kind].title.charAt(0).toLowerCase() + RECORD_PRINT[kind].title.slice(1);
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginBottom: 8 }}>
      <button type="button" className={cx(s.btn, s.small)} onClick={() => setOpen(true)} aria-label={`Print suite: ${label}`}>
        <Printer size={12} aria-hidden /> Print suite
      </button>
      {open && (
        <PrintSuiteDialog
          label={label}
          busy={busy}
          onPrint={() => void run(printDocument, 'Could not open the print dialog.')}
          onCsv={() => void run(downloadCsv, 'Could not save the file.')}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

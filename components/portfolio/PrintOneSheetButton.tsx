'use client';

import React from 'react';
import { Printer } from 'lucide-react';
import { oneSheet } from '@/lib/portfolio/one-sheet';
import { printDocument } from '@/lib/print/print';
import { pagePath } from '@/lib/portfolio/page-setting';
import type { PortfolioPageData } from '@/lib/supabase/public';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';

/** Prints the person's one-sheet, or saves it as a PDF (the print dialog's "Save as PDF"). */
export function PrintOneSheetButton({ data }: { data: PortfolioPageData }) {
  const { toast } = useToast();
  const go = () => {
    const url = `${window.location.origin}${pagePath(data.profile.username ?? '')}`;
    const generated = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    if (!printDocument(oneSheet(data, url, generated))) toast('Could not open the print dialog.', 'error');
  };
  return (
    <Button variant="quiet" size="sm" onClick={go} leftIcon={<Printer size={14} aria-hidden />}>One-sheet (print or PDF)</Button>
  );
}

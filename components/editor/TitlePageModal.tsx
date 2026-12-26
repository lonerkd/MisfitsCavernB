import { Button } from '@/components/ui/Button';
import { DUR, EASE_EXPO } from '@/lib/ui/motion';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import type { TitlePage, TitlePageField } from '@/lib/scriptos/titlepage';

const FIELDS: Array<[TitlePageField, string]> = [
  ['title', 'Title'], ['credit', 'Credit'], ['author', 'Author'], ['source', 'Source'],
  ['draftDate', 'Draft date'], ['contact', 'Contact'], ['copyright', 'Copyright'], ['notes', 'Notes'],
  ['header', 'Page header on every PDF page (optional: {title}, {author}, {date})'],
];

// The Title Page editor (S5 preview-first): the page it produces, live,
// above the fields that feed it — the same rendering Preview shows, on the
// page tokens, so what you type is what the draft opens with.
export function TitlePageModal({ open, onClose, titlePage, onChange }: {
  open: boolean;
  onClose: () => void;
  titlePage: TitlePage;
  onChange: (field: TitlePageField, value: string) => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, background: 'var(--scrim-flat)', zIndex: 'var(--z-modal)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(16px + var(--mc-safe-top)) calc(16px + var(--mc-safe-right)) calc(16px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(16px + var(--mc-safe-left))' }} onClick={onClose}>
          <motion.div initial={{ scale: 0.94, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.94, opacity: 0, y: 12 }} transition={{ duration: DUR.slow, ease: EASE_EXPO }} onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', backdropFilter: 'var(--blur-island)', border: '1px solid rgba(var(--ink-rgb), 0.09)', borderRadius: 20, padding: 32, width: 560, maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', boxShadow: '0 32px 80px rgba(var(--scrim-rgb), 0.7)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg-strong)', margin: 0 }}>Title Page</h2>
              <Button aria-label="Close" onClick={onClose} variant="ghost" size="sm"><X size={16} /></Button>
            </div>
            <div data-testid="title-page-preview" style={{
              background: 'var(--page-bg)', color: 'var(--page-ink)', borderRadius: 8,
              padding: '40px 32px 32px', marginBottom: 24, textAlign: 'center',
              fontFamily: 'var(--script)',
            }}>
              <div style={{ fontSize: 20, fontWeight: 700, textTransform: 'uppercase', marginBottom: 24, minHeight: 24 }}>
                {titlePage.title || <span style={{ color: 'var(--page-dim)', fontWeight: 400, textTransform: 'none', fontSize: 13 }}>Your title, as the draft opens</span>}
              </div>
              {titlePage.credit && <div style={{ fontSize: 12, marginBottom: 4 }}>{titlePage.credit}</div>}
              {titlePage.author && <div style={{ fontSize: 12, marginBottom: 16 }}>{titlePage.author}</div>}
              {titlePage.source && <div style={{ fontSize: 11, color: 'var(--page-dim)', marginBottom: 4 }}>{titlePage.source}</div>}
              {titlePage.draftDate && <div style={{ fontSize: 11, color: 'var(--page-dim)' }}>{titlePage.draftDate}</div>}
              {(titlePage.contact || titlePage.copyright) && (
                <div style={{ marginTop: 32, textAlign: 'left', fontSize: 11, color: 'var(--page-dim)', whiteSpace: 'pre-wrap' }}>
                  {[titlePage.contact, titlePage.copyright].filter(Boolean).join('\n')}
                </div>
              )}
            </div>
            {FIELDS.map(([field, label]) => (
              <Input
                key={field}
                label={label}
                value={titlePage[field]}
                onChange={e => onChange(field, e.target.value)}
              />
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

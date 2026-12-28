'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

// The matrix rows that need state: cards that act, a segmented control, and the dialog in both shapes (modal, and the phone's sheet).
const LONG = 'A very long label that has to wrap or clip with grace on a phone';
const cell = { display: 'flex', flexWrap: 'wrap' as const, gap: 12, alignItems: 'center' };
const sect = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 };
const head = { fontSize: 12, color: 'var(--fg-muted)', textTransform: 'uppercase' as const, letterSpacing: 0.4 };

export function InteractiveMatrix() {
  const [seg, setSeg] = useState<'one' | 'two' | 'three'>('one');
  const [picked, setPicked] = useState(false);
  const [open, setOpen] = useState<null | 'modal' | 'sheet'>(null);
  return (
    <>
      <section aria-labelledby="m-cards" style={sect}>
        <h2 id="m-cards" style={head}>Card</h2>
        <div style={cell}>
          <Card size="sm">Plain surface, small</Card>
          <Card>Plain surface, medium</Card>
          <Card size="lg">Plain surface, large</Card>
          <Card onClick={() => setPicked((v) => !v)} selected={picked} aria-pressed={picked}>Acts as a button: {picked ? 'selected' : 'not selected'}</Card>
          <Card onClick={() => undefined} disabled>Disabled card</Card>
          <Card>{LONG} {LONG} {LONG}</Card>
        </div>
      </section>

      <section aria-labelledby="m-segments" style={sect}>
        <h2 id="m-segments" style={head}>Segmented control</h2>
        <div style={cell}>
          {(['sm', 'md', 'lg'] as const).map((s) => (
            <SegmentedControl key={s} size={s} label={`Segments ${s}`} layoutId={`m-seg-${s}`} value={seg} onChange={setSeg}
              options={[{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }, { value: 'three', label: 'Three' }]} />
          ))}
          <SegmentedControl label="Long segments" layoutId="m-seg-long" value={seg} onChange={setSeg}
            options={[{ value: 'one', label: LONG }, { value: 'two', label: 'Two' }, { value: 'three', label: 'Three' }]} />
        </div>
      </section>

      <section aria-labelledby="m-dialogs" style={sect}>
        <h2 id="m-dialogs" style={head}>Modal and sheet</h2>
        <div style={cell}>
          <Button variant="quiet" onClick={() => setOpen('modal')}>Open modal</Button>
          <Button variant="quiet" onClick={() => setOpen('sheet')}>Open sheet</Button>
        </div>
        {open && (
          <Modal
            title="A dialog with a long title that has to wrap on a phone without clipping"
            eyebrow="State matrix"
            variant={open}
            onClose={() => setOpen(null)}
            actions={<><Button variant="ghost" onClick={() => setOpen(null)}>Cancel</Button><Button onClick={() => setOpen(null)}>Done</Button></>}
          >
            <p>{LONG} {LONG}</p>
          </Modal>
        )}
      </section>
    </>
  );
}

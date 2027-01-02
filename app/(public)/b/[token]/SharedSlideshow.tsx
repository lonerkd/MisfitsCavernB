'use client';

// The shared board's "Slideshow" button. The presenter is loaded only when it is opened, so the page stays small.

import React, { useState } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Presentation } from 'lucide-react';
import type { Slide } from '@/lib/studio/board-slides';
import s from './board.module.css';
import { Button } from '@/components/ui/Button';

const BoardSlideshow = lazyPanel(() => import('@/components/boards/BoardSlideshow').then((m) => m.default), { dialog: true });

export default function SharedSlideshow({ name, slides }: { name: string; slides: Slide[] }) {
  const [open, setOpen] = useState(false);
  if (!slides.length) return null;
  return (
    <>
      <Button variant="bare" type="button" className={s.present} onClick={() => setOpen(true)}><Presentation size={16} aria-hidden /> Slideshow</Button>
      {open && <BoardSlideshow name={name} slides={slides} onClose={() => setOpen(false)} />}
    </>
  );
}

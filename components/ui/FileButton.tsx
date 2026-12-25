'use client';

import React, { useRef } from 'react';
import { Button } from './Button';

/** A button that opens the device's file picker and hands over the one file chosen. The same file can be picked twice. */
export function FileButton({ label, accept, onFile, children, disabled }: {
  /** Names the file input, for readers and tests. */
  label: string;
  accept: string;
  onFile: (file: File) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" variant="quiet" size="sm" disabled={disabled} onClick={() => input.current?.click()}>{children}</Button>
      <input
        ref={input} type="file" aria-label={label} accept={accept} style={{ display: 'none' }}
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onFile(file); }}
      />
    </>
  );
}

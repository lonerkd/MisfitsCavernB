'use client';

import React from 'react';

/**
 * A button that keeps its own look. The suite's custom controls (their own colours, spacing,
 * size and hover) stay exactly as drawn; this is the one place they become a button, so the
 * behaviour and accessibility of a plain button can be improved for all of them at once.
 *
 * It adds no class, no style and no default `type`: a button inside a form that relied on
 * submitting still submits, and every prop goes through as written (owner ruling 2027-01-02:
 * keep the custom look, swap only what is underneath).
 */
export type PlainButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> };

export function PlainButton({ ref, ...props }: PlainButtonProps) {
  return <button ref={ref} {...props} />;
}

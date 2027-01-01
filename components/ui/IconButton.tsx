'use client';

import React from 'react';
import b from './iconButton.module.css';

/**
 * A button that is only a glyph. `label` is required, so no icon ships without
 * an accessible name. Unlike Button's icon variant it never resizes the glyph,
 * and it has the round and filled shapes the players use.
 * Sizes: sm 32, md 40, lg 44 (the touch floor), xl 52 (the main transport).
 */
export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** muted: quiet chrome. ink: full-strength glyph. filled: tinted. outline: hairline. solid: the one primary action.
      danger: quiet until the pointer is on it, then the danger colour (a delete or remove in a row). */
  tone?: 'muted' | 'ink' | 'filled' | 'outline' | 'solid' | 'danger';
  round?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

export function IconButton({ label, size = 'md', tone = 'muted', round, className, title = label, type = 'button', ...props }: IconButtonProps) {
  const classes = [b.btn, b[size], b[tone], round ? b.round : '', className].filter(Boolean).join(' ');
  return <button type={type} className={classes} aria-label={label} title={title} {...props} />;
}

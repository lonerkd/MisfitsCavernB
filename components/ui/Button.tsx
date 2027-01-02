'use client';

import React from 'react';
import Link from 'next/link';
import p from './primitives.module.css';

/**
 * The suite's button (design upgrade Wave 2). Token-driven CSS module, the
 * regime the rest of the suite styles in — no Tailwind defaults, no ripple,
 * no tracked capitals: sentence case, accent primary, danger from --danger.
 * Heights are the control scale: sm 32, md 40, lg 44.
 * Legacy variant names stay as aliases (solid → primary, outline → quiet)
 * so existing callers keep working while they migrate.
 *
 * `type` defaults to "button", like the raw buttons this replaces were written: a Button
 * inside a form must say `type="submit"` to submit it, so a Back or Cancel never saves.
 */
export type ButtonVariant = 'primary' | 'quiet' | 'ghost' | 'line' | 'danger' | 'icon' | 'solid' | 'outline' | 'bare';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: string;
  external?: boolean;
  fullWidth?: boolean;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Focus return for popovers (the island Map); button form only. */
  ref?: React.Ref<HTMLButtonElement>;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: p.btnPrimary,
  solid: p.btnPrimary,
  quiet: p.btnQuiet,
  outline: p.btnQuiet,
  ghost: p.btnGhost,
  line: p.btnLine,
  danger: p.btnDanger,
  icon: p.btnGhost,
  bare: p.btnBare,
};

const SIZE_CLASS: Record<ButtonSize, string> = { xs: p.btnXs, sm: p.btnSm, md: p.btnMd, lg: p.btnLg };
const ICON_SIZE_CLASS: Record<ButtonSize, string> = { xs: p.btnIconSm, sm: p.btnIconSm, md: p.btnIconMd, lg: p.btnIconLg };

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  href,
  external,
  fullWidth,
  isLoading,
  leftIcon,
  rightIcon,
  ref,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  // `bare` leaves colours, spacing and size to the caller (a control that keeps its own look):
  // it gets only what every button gets, the safe type, the keyboard focus ring, disabled and busy.
  const bare = variant === 'bare';
  const classes = [
    bare ? '' : p.btn,
    bare ? '' : variant === 'icon' ? ICON_SIZE_CLASS[size] : SIZE_CLASS[size],
    VARIANT_CLASS[variant],
    fullWidth ? p.btnFull : '',
    className,
  ].filter(Boolean).join(' ');

  const content = isLoading && !bare ? (
    <svg className={p.spin} width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" opacity="0.25" />
      <path fill="currentColor" opacity="0.75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  ) : (
    <>
      {leftIcon}
      {children}
      {rightIcon}
    </>
  );

  if (href) {
    const anchorProps = props as React.AnchorHTMLAttributes<HTMLAnchorElement>;
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={classes} aria-disabled={disabled || undefined} {...anchorProps}>
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} aria-disabled={disabled || undefined} {...anchorProps}>
        {content}
      </Link>
    );
  }

  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || isLoading} aria-busy={isLoading || undefined} {...props}>
      {content}
    </button>
  );
}

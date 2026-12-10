'use client';

import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import p from './primitives.module.css';

/**
 * The suite's select (design upgrade Wave 2) — the primitive that did not
 * exist, which is why 134 raw <select> sites each styled their own. Native
 * element underneath (works in a plain GET form, on a phone it is the OS
 * picker), suite chrome on top: sunken field, hairline, chevron.
 * Heights are the control scale: sm 32, md 40, lg 44.
 */
interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  error?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASS = { sm: p.inputSm, md: p.inputMd, lg: p.inputLg } as const;

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, size = 'md', className = '', style, id, children, ...props }, ref) => {
    const autoId = useId();
    const selectId = id ?? `sel-${autoId}`;
    const errorId = `${selectId}-error`;
    return (
      <div className={`${p.field} ${label ? p.fieldLabelled : ''} ${className}`} style={style} data-error={error ? 'true' : undefined}>
        <div className={p.selectWrap}>
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`${p.control} ${p.select} ${SIZE_CLASS[size]}`}
            {...props}
          >
            {children}
          </select>
          <span className={p.chevron} aria-hidden><ChevronDown size={14} /></span>
        </div>
        {label && (
          <label htmlFor={selectId} className={p.floatLabel} style={{ transform: 'translate(-2px, calc(-50% - 27px))', fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
            {label}
          </label>
        )}
        {error && (
          <p id={errorId} role="alert" className={p.fieldError}>{error}</p>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';

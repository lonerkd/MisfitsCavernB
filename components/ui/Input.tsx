'use client';

import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import p from './primitives.module.css';

/**
 * The suite's text field (design upgrade Wave 2). With a `label` it floats
 * the label above the field once focused or filled (the auth-form look);
 * without one it is a plain field for toolbars and inline forms, named by
 * `aria-label` — that second shape is what most raw <input> sites need.
 * Heights are the control scale: sm 32, md 40, lg 44.
 */
interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASS = { sm: p.inputSm, md: p.inputMd, lg: p.inputLg } as const;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon, size = 'md', onFocus, onBlur, onChange, className = '', style, id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? `in-${autoId}`;
    const errorId = `${inputId}-error`;
    const [isFocused, setIsFocused] = useState(false);
    const [hasValue, setHasValue] = useState(Boolean(props.value || props.defaultValue));
    const [showPw, setShowPw] = useState(false);

    // A controlled value (typed, or set by the page: a prefilled search) is the truth; the typed-state is only for uncontrolled fields.
    const controlled = props.value !== undefined;
    const filled = controlled ? String(props.value ?? '').length > 0 : hasValue;
    const isActive = isFocused || filled;
    const isPassword = props.type === 'password';

    return (
      <div
        className={`${p.field} ${label ? p.fieldLabelled : ''} ${className}`} style={style}
        data-active={label && isActive ? 'true' : undefined}
        data-error={error ? 'true' : undefined}
      >
        {icon && <span className={p.fieldIcon} aria-hidden>{icon}</span>}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete={props.autoComplete ?? (props.type === 'email' ? 'email' : isPassword ? 'current-password' : undefined)}
          onFocus={(e) => { setIsFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setIsFocused(false); setHasValue(Boolean(e.target.value)); onBlur?.(e); }}
          onChange={(e) => { setHasValue(Boolean(e.target.value)); onChange?.(e); }}
          className={`${p.control} ${SIZE_CLASS[size]} ${icon ? p.hasIcon : ''} ${isPassword ? p.hasPw : ''}`}
          {...props}
          type={isPassword && showPw ? 'text' : props.type}
          placeholder={label && !isActive ? undefined : props.placeholder}
        />
        {label && (
          <label htmlFor={inputId} className={p.floatLabel} style={icon ? { left: 36 } : undefined}>
            {label}
          </label>
        )}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPw(!showPw)}
            aria-label={showPw ? 'Hide password' : 'Show password'}
            aria-pressed={showPw}
            className={p.pwToggle}
          >
            {showPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
          </button>
        )}
        {error && (
          <p id={errorId} role="alert" className={p.fieldError}>{error}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';

'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import p from './primitives.module.css';

/**
 * The suite's long-text field (design upgrade Wave 2). Floating label when
 * given one (the form look), plain when not (inline editors). Auto-resizes
 * to its content unless told not to; the counter warns near the limit and
 * turns the limit red past it.
 */
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  autoResize?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, maxLength, autoResize = true, onFocus, onBlur, onChange, className = '', style, id, ...props }, forwardedRef) => {
    const autoId = useId();
    const textareaId = id || `ta-${autoId}`;
    const errorId = `${textareaId}-error`;
    const [isFocused, setIsFocused] = useState(false);
    const [hasValue, setHasValue] = useState(Boolean(props.value || props.defaultValue));
    const [charCount, setCharCount] = useState(String(props.value || props.defaultValue || '').length);

    const internalRef = useRef<HTMLTextAreaElement>(null);
    const ref = (forwardedRef as React.RefObject<HTMLTextAreaElement | null>) || internalRef;

    const fit = () => {
      if (autoResize && ref.current) {
        ref.current.style.height = 'auto';
        ref.current.style.height = `${ref.current.scrollHeight}px`;
      }
    };

    useEffect(fit, [autoResize, props.value, props.defaultValue]); // eslint-disable-line react-hooks/exhaustive-deps

    // A controlled value is the truth for the count and the float, as in Input.
    const controlled = props.value !== undefined;
    const count = controlled ? String(props.value ?? '').length : charCount;
    const filled = controlled ? count > 0 : hasValue;
    const isActive = isFocused || filled;
    const isNearLimit = maxLength ? count > maxLength * 0.9 : false;
    const isOverLimit = maxLength ? count > maxLength : false;
    const shownError = error || (isOverLimit ? 'Over the limit' : undefined);

    return (
      <div
        className={`${p.field} ${label ? p.fieldLabelled : ''} ${className}`} style={style}
        data-active={label && isActive ? 'true' : undefined}
        data-error={shownError ? 'true' : undefined}
      >
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onFocus={(e) => { setIsFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setIsFocused(false); setHasValue(Boolean(e.target.value)); onBlur?.(e); }}
          onChange={(e) => { setHasValue(Boolean(e.target.value)); setCharCount(e.target.value.length); fit(); onChange?.(e); }}
          maxLength={maxLength}
          className={`${p.control} ${p.textarea}`}
          {...props}
          placeholder={label && !isActive ? undefined : props.placeholder}
        />
        {label && (
          <label htmlFor={textareaId} className={`${p.floatLabel} ${p.textareaLabel}`}>
            {label}
          </label>
        )}
        {error && (
          <p id={errorId} role="alert" className={p.fieldError}>{error}</p>
        )}
        {maxLength != null && (
          <div className={`${p.fieldMeta} ${isOverLimit ? p.fieldMetaOver : isNearLimit ? p.fieldMetaWarn : ''}`} aria-hidden>
            {count} / {maxLength}
          </div>
        )}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';

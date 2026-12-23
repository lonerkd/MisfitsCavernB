// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Input } from './Input';

afterEach(cleanup);
const field = () => screen.getByLabelText('Search').closest('[data-active], div') as HTMLElement;
const floated = () => (screen.getByLabelText('Search').parentElement as HTMLElement).dataset.active === 'true';

describe('Input floating label', () => {
  it('floats when a controlled value is present at mount (a prefilled search)', () => {
    render(<Input label="Search" value="Horror dark ambient" onChange={() => {}} />);
    expect(floated()).toBe(true);
    expect(field()).toBeTruthy();
  });
  it('floats when the page sets the value later, and drops when it is cleared', () => {
    const { rerender } = render(<Input label="Search" value="" onChange={() => {}} />);
    expect(floated()).toBe(false);
    rerender(<Input label="Search" value="eerie" onChange={() => {}} />);
    expect(floated()).toBe(true);
    rerender(<Input label="Search" value="" onChange={() => {}} />);
    expect(floated()).toBe(false);
  });
  it('floats for an uncontrolled defaultValue', () => {
    render(<Input label="Search" defaultValue="x" />);
    expect(floated()).toBe(true);
  });
  it('without a label it is a plain field named by aria-label (toolbar shape)', () => {
    render(<Input aria-label="Filter scenes" placeholder="Filter" />);
    const input = screen.getByLabelText('Filter scenes') as HTMLInputElement;
    expect(input.placeholder).toBe('Filter');
    expect(input.className).toContain('inputMd');
  });
  it('an error is announced and tied to the field', () => {
    render(<Input label="Email" error="That email is taken" />);
    const input = screen.getByLabelText('Email');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('That email is taken');
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  });
});

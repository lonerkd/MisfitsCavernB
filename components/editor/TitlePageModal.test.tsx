// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TitlePageModal } from './TitlePageModal';
import type { TitlePage } from '@/lib/scriptos/titlepage';

afterEach(cleanup);

const page: TitlePage = {
  title: 'Femme Fatale', credit: 'Written by', author: 'Peter Olowude', source: '',
  draftDate: 'December 12, 2026', contact: '', copyright: '', notes: '',
};

describe('TitlePageModal (S5 preview-first)', () => {
  it('shows the page it produces, live, above the fields', () => {
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={() => {}} />);
    const preview = screen.getByTestId('title-page-preview');
    expect(preview.textContent).toContain('Femme Fatale');
    expect(preview.textContent).toContain('Peter Olowude');
    expect(preview.textContent).toContain('December 12, 2026');
  });

  it('labels are words, not camelCase split apart', () => {
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={() => {}} />);
    expect(screen.getByLabelText('Draft date')).toBeTruthy();
    expect(screen.getByLabelText('Title')).toBeTruthy();
  });

  it('typing reports the field', () => {
    const onChange = vi.fn();
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Author'), { target: { value: 'P. Olowude' } });
    expect(onChange).toHaveBeenCalledWith('author', 'P. Olowude');
  });
});

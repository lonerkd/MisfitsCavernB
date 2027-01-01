// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TitlePageModal } from './TitlePageModal';
import type { TitlePage } from '@/lib/scriptos/titlepage';

afterEach(cleanup);

const page: TitlePage = {
  title: 'The Pier', credit: 'Written by', author: 'Alex Writer', source: '',
  draftDate: 'December 12, 2026', contact: '', copyright: '', notes: '', header: '', styles: '',
};

describe('TitlePageModal (S5 preview-first)', () => {
  it('shows the page it produces, live, above the fields', () => {
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={() => {}} />);
    const preview = screen.getByTestId('title-page-preview');
    expect(preview.textContent).toContain('The Pier');
    expect(preview.textContent).toContain('Alex Writer');
    expect(preview.textContent).toContain('December 12, 2026');
  });

  it('labels are words, not camelCase split apart', () => {
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={() => {}} />);
    expect(screen.getByLabelText('Draft date')).toBeTruthy();
    expect(screen.getByLabelText('Title')).toBeTruthy();
  });

  it('choosing how an element prints reports the whole styles line', () => {
    const onChange = vi.fn();
    const { rerender } = render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Scene heading'), { target: { value: 'bold' } });
    expect(onChange).toHaveBeenLastCalledWith('styles', 'slug=bold');
    rerender(<TitlePageModal open onClose={() => {}} titlePage={{ ...page, styles: 'slug=bold' }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Transition'), { target: { value: 'italic' } });
    expect(onChange).toHaveBeenLastCalledWith('styles', 'slug=bold;transition=italic');
    expect((screen.getByLabelText('Scene heading') as HTMLSelectElement).value).toBe('bold');
  });

  it('typing reports the field', () => {
    const onChange = vi.fn();
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Author'), { target: { value: 'A. Writer' } });
    expect(onChange).toHaveBeenCalledWith('author', 'A. Writer');
  });
});

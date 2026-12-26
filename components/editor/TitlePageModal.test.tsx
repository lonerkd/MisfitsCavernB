// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TitlePageModal } from './TitlePageModal';
import type { TitlePage } from '@/lib/scriptos/titlepage';

afterEach(cleanup);

const page: TitlePage = {
  title: 'The Pier', credit: 'Written by', author: 'Alex Writer', source: '',
  draftDate: 'December 12, 2026', contact: '', copyright: '', notes: '', header: '',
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

  it('typing reports the field', () => {
    const onChange = vi.fn();
    render(<TitlePageModal open onClose={() => {}} titlePage={page} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Author'), { target: { value: 'A. Writer' } });
    expect(onChange).toHaveBeenCalledWith('author', 'A. Writer');
  });
});

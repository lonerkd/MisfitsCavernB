// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { SearchField } from './SearchField';

afterEach(cleanup);

describe('SearchField', () => {
  it('is a labelled search box that reports typing', () => {
    const onChange = vi.fn();
    render(<SearchField value="" onChange={onChange} label="Search crew" />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search crew' }), { target: { value: 'gaf' } });
    expect(onChange).toHaveBeenCalledWith('gaf');
    expect(screen.queryByRole('button', { name: /Clear/ })).toBeNull();
  });

  it('clears from its button and with Escape once it holds something', () => {
    const onChange = vi.fn();
    render(<SearchField value="gaf" onChange={onChange} label="Search crew" />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search crew' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    onChange.mockClear();
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
    expect(onChange).toHaveBeenCalledWith('');
  });
});

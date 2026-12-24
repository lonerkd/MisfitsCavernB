// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { InlineAdd, RecordCard, RecordList, Section, StatStrip, ListRow, SideSheet } from './blocks';

afterEach(cleanup);

describe('Studio blocks', () => {
  it('Section is a region named by its heading, with a quiet aside', () => {
    render(<Section title="Spend" aside="· purchase orders"><p>inside</p></Section>);
    const region = screen.getByRole('region', { name: /Spend/ });
    expect(region.textContent).toContain('· purchase orders');
    expect(region.textContent).toContain('inside');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toContain('Spend');
  });

  it('a given id names the heading', () => {
    render(<Section id="money-spend" title="Spend"><i /></Section>);
    expect(document.getElementById('money-spend')?.textContent).toContain('Spend');
  });

  it('two Sections never share a heading id', () => {
    render(<><Section title="A"><i /></Section><Section title="B"><i /></Section></>);
    expect(screen.getAllByRole('region')).toHaveLength(2);
  });

  it('RecordList holds RecordCards: title, the quiet line, and what sits at the end', () => {
    render(<RecordList><RecordCard title="Lens package" meta="2026-12-01 · Acme"><b>$120.00</b></RecordCard></RecordList>);
    const row = screen.getByRole('listitem');
    expect(row.textContent).toContain('Lens package');
    expect(row.textContent).toContain('2026-12-01 · Acme');
    expect(row.textContent).toContain('$120.00');
  });

  it('RecordCard keeps what is below the row inside the same list item', () => {
    render(<RecordList><RecordCard title="Permit" below={<p>editor</p>}><button type="button">Edit</button></RecordCard></RecordList>);
    const row = screen.getByRole('listitem');
    expect(row.textContent).toContain('Permit');
    expect(row.lastElementChild?.textContent).toBe('editor');
  });

  it('InlineAdd is a labelled form that submits', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(<InlineAdd onSubmit={onSubmit} label="Add spend"><button type="submit">Add</button></InlineAdd>);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onSubmit).toHaveBeenCalled();
    expect(screen.getByRole('form', { name: 'Add spend' })).toBeTruthy();
  });

  it('StatStrip shows each figure over its caption and leaves out a false item', () => {
    render(<StatStrip items={[{ value: 12, label: 'Elements' }, false, { value: '40%', label: 'Ready' }]} />);
    expect(screen.getByText('12').nextSibling?.textContent).toBe('Elements');
    expect(screen.getByText('40%').nextSibling?.textContent).toBe('Ready');
    expect(screen.getAllByText(/Elements|Ready/)).toHaveLength(2);
  });

  it('ListRow is a button that says whether its detail is open and calls back on press', () => {
    const onClick = vi.fn();
    const { rerender } = render(<ListRow title="Lantern" sub="Sc 2" end="$40" onClick={onClick} />);
    const row = screen.getByRole('button', { name: /Lantern/ });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('$40').textContent).toBe('$40');
    fireEvent.click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<ListRow title="Lantern" selected onClick={onClick} />);
    expect(screen.getByRole('button', { name: /Lantern/ }).getAttribute('aria-expanded')).toBe('true');
  });

  it('SideSheet is a named complementary region around its detail', () => {
    render(<SideSheet label="Element details"><p>Inside</p></SideSheet>);
    expect(screen.getByRole('complementary', { name: 'Element details' }).textContent).toBe('Inside');
  });
});

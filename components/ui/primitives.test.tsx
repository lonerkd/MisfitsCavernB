// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Select } from './Select';
import { Chip } from './Chip';
import { Card } from './Card';
import { Modal, Sheet } from './Modal';
import { Textarea } from './Textarea';

afterEach(cleanup);

// Modal asks the phone layout (keyboard fit); jsdom has no matchMedia, so give it the desktop answer.
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;

describe('Select', () => {
  it('is a native select with a label, so a plain form still submits it', () => {
    const onChange = vi.fn();
    render(
      <Select label="Craft" name="q" defaultValue="editor" onChange={onChange}>
        <option value="">All crafts</option>
        <option value="editor">Editor</option>
      </Select>,
    );
    const select = screen.getByLabelText('Craft') as HTMLSelectElement;
    expect(select.name).toBe('q');
    expect(select.value).toBe('editor');
    fireEvent.change(select, { target: { value: '' } });
    expect(onChange).toHaveBeenCalled();
  });
});

describe('Chip', () => {
  it('with onClick it is a toggle that says whether it is pressed', () => {
    const onClick = vi.fn();
    render(<Chip selected onClick={onClick}>Editor</Chip>);
    const chip = screen.getByRole('button', { name: 'Editor' });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('with href it is a link that can say it is current; bare, it is a tag', () => {
    render(<><Chip href="/portfolios" selected>All</Chip><Chip>Gaffer</Chip></>);
    expect(screen.getByRole('link', { name: 'All' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByText('Gaffer').tagName).toBe('SPAN');
  });
});

describe('Card', () => {
  it('the whole card is the button when it acts', () => {
    const onClick = vi.fn();
    render(<Card onClick={onClick}><span>Breakdown</span><span>12 elements</span></Card>);
    fireEvent.click(screen.getByText('12 elements'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toBeTruthy();
  });
  it('with href the whole card is the link; bare, it is a surface', () => {
    render(<><Card href="/studio">Open studio</Card><Card>Just holding things</Card></>);
    expect(screen.getByRole('link', { name: 'Open studio' })).toBeTruthy();
    expect(screen.getByText('Just holding things').tagName).toBe('DIV');
  });
});

describe('Modal and Sheet (one chrome)', () => {
  it('is a labelled dialog that closes on Escape and on its close button', () => {
    const onClose = vi.fn();
    render(<Modal title="New channel" eyebrow="Lounge" onClose={onClose}><p>Body</p></Modal>);
    const dialog = screen.getByRole('dialog', { name: 'New channel' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close New channel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  it('leaves Escape to a confirm box that is up over it', () => {
    const onClose = vi.fn();
    render(<><Modal title="Edit" onClose={onClose}><p>Body</p></Modal><div role="alertdialog" aria-modal="true" aria-label="Confirm" /></>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
  it('Sheet is the same dialog anchored as a sheet', () => {
    render(<Sheet title="Share" onClose={() => {}}><p>Body</p></Sheet>);
    const dialog = screen.getByRole('dialog', { name: 'Share' });
    expect(dialog.className).toContain('panelSheet');
  });
});

describe('Textarea', () => {
  it('counts toward its limit and marks the field invalid past it', () => {
    render(<Textarea label="Logline" maxLength={5} value="123456" onChange={() => {}} />);
    const area = screen.getByLabelText('Logline');
    expect(area.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('6 / 5')).toBeTruthy();
  });
  it('without a label it is a plain editor named by aria-label', () => {
    render(<Textarea aria-label="Beat notes" placeholder="What happens?" />);
    expect((screen.getByLabelText('Beat notes') as HTMLTextAreaElement).placeholder).toBe('What happens?');
  });
});

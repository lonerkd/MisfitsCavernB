// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false, landscape: false, keyboard: 0, typing: false, height: 800, offset: 0 }) }));
vi.mock('@/lib/supabase/reports', () => ({ REASON_MAX: 500, KIND_NOUN: { media: 'media item' }, reportItem: vi.fn() }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { Modal } from './Modal';
import { ReportButton } from '@/components/ui/ReportButton';

afterEach(cleanup);

const open = () => {
  const onClose = vi.fn();
  render(<Modal title="Item" onClose={onClose}><ReportButton kind="media" targetId="m1" /></Modal>);
  const flag = screen.getByRole('button', { name: 'Report this media item' });
  flag.focus();
  fireEvent.click(flag);
  return { onClose, flag };
};

describe('a report opened inside a Modal', () => {
  it('Escape closes only the report; a second Escape closes the Modal', () => {
    const { onClose, flag } = open();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Report this media item' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(flag);
    fireEvent.keyDown(flag, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Tab stays inside the report', () => {
    open();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'x' } });
    const send = screen.getByRole('button', { name: 'Send report' });
    send.focus();
    fireEvent.keyDown(send, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(send);
  });
});

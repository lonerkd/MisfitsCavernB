// @vitest-environment jsdom
// The confirm box tells a screen reader a question opened: an alert dialog, named by its title and described by its message.
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfirmProvider, useConfirm } from './Confirm';

function Ask({ options, onAnswer }: { options: Parameters<ReturnType<typeof useConfirm>>[0]; onAnswer: (ok: boolean) => void }) {
  const confirm = useConfirm();
  return <button onClick={async () => onAnswer(await confirm(options))}>ask</button>;
}
const open = (options: Parameters<ReturnType<typeof useConfirm>>[0], onAnswer: (ok: boolean) => void = () => {}) => {
  render(<ConfirmProvider><Ask options={options} onAnswer={onAnswer} /></ConfirmProvider>);
  fireEvent.click(screen.getByText('ask'));
};

afterEach(cleanup);

describe('the confirm box', () => {
  it('is an alert dialog, named by its title and described by its message', async () => {
    open({ title: 'Delete the scene?', message: 'This cannot be undone.' });
    const box = await screen.findByRole('alertdialog');
    expect(box.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('alertdialog', { name: 'Delete the scene?' })).toBe(box);
    expect(box.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(box.getAttribute('aria-describedby')!)?.textContent).toBe('This cannot be undone.');
  });

  it('still has a name when no title is given', async () => {
    open('Remove this?');
    expect(await screen.findByRole('alertdialog', { name: 'Confirm' })).toBeTruthy();
  });

  it('answers through its buttons', async () => {
    let answer: boolean | null = null;
    open({ message: 'Go on?' }, (ok) => { answer = ok; });
    await screen.findByRole('alertdialog');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'CONFIRM' })); });
    expect(answer).toBe(true);
  });

  it('answers no on Escape and gives focus back to what opened it', async () => {
    let answer: boolean | null = null;
    render(<ConfirmProvider><Ask options={{ message: 'Go on?' }} onAnswer={(ok) => { answer = ok; }} /></ConfirmProvider>);
    const opener = screen.getByText('ask');
    opener.focus();
    fireEvent.click(opener);
    await screen.findByRole('alertdialog');
    await act(async () => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
    expect(answer).toBe(false);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });

  it('keeps Tab and Shift+Tab inside the box', async () => {
    open({ message: 'Go on?' });
    await screen.findByRole('alertdialog');
    const cancel = screen.getByRole('button', { name: 'CANCEL' });
    const ok = screen.getByRole('button', { name: 'CONFIRM' });
    expect(document.activeElement).toBe(ok);
    fireEvent.keyDown(ok, { key: 'Tab' });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(ok);
    (document.body as HTMLElement).focus();
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(document.activeElement).toBe(cancel);
  });
});

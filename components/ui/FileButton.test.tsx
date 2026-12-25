// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FileButton } from './FileButton';

afterEach(cleanup);

describe('FileButton', () => {
  it('opens the picker from the button and hands over the file chosen', () => {
    const onFile = vi.fn();
    render(<FileButton label="File to read" accept=".txt" onFile={onFile}>Open a file</FileButton>);
    const input = screen.getByLabelText('File to read') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Open a file' }));
    expect(click).toHaveBeenCalledTimes(1);
    const file = new File(['x'], 'a.txt');
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file);
  });

  it('does nothing when the picker is closed without a file', () => {
    const onFile = vi.fn();
    render(<FileButton label="File to read" accept=".txt" onFile={onFile}>Open a file</FileButton>);
    fireEvent.change(screen.getByLabelText('File to read'), { target: { files: [] } });
    expect(onFile).not.toHaveBeenCalled();
  });
});

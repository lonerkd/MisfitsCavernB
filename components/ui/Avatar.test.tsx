// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import Avatar from './Avatar';

afterEach(cleanup);

describe('Avatar', () => {
  it('shows an https address as a picture', () => {
    const { container } = render(<Avatar src="https://example.com/a.png" name="Mara" />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://example.com/a.png');
  });

  it('shows a same-origin path and an image data address', () => {
    expect(render(<Avatar src="/avatars/a.png" name="Mara" />).container.querySelector('img')).not.toBeNull();
    cleanup();
    expect(render(<Avatar src="data:image/png;base64,AAAA" name="Mara" />).container.querySelector('img')).not.toBeNull();
  });

  it.each(['javascript:alert(1)', 'file:///etc/passwd', '//evil.example/x.png', 'data:text/html;base64,AAAA'])('falls back to the initial for %s', (src) => {
    const { container } = render(<Avatar src={src} name="Mara" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('M');
  });
});

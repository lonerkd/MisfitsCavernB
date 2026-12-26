// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmptyAction } from './EmptyAction';

afterEach(cleanup);

describe('EmptyAction', () => {
  it('is a button that calls its handler when it does something here', () => {
    const onClick = vi.fn();
    render(<EmptyAction onClick={onClick}>Show every role</EmptyAction>);
    fireEvent.click(screen.getByRole('button', { name: 'Show every role' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('is a link when it takes you somewhere', () => {
    render(<EmptyAction href="/jobs/new">Post the first one</EmptyAction>);
    expect(screen.getByRole('link', { name: 'Post the first one' }).getAttribute('href')).toBe('/jobs/new');
  });
});

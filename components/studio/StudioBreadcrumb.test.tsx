// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PackShapeContext, StudioBreadcrumb } from './StudioSections';
import { toPackShape } from '@/lib/os/studio-sections';

afterEach(cleanup);

// The walkthrough of 2026-12-19: outside Home nothing in the Studio said which project was open.
describe('StudioBreadcrumb', () => {
  it('names the open project in every section, linked to its page', () => {
    const onSection = vi.fn();
    render(<StudioBreadcrumb section="prep" tool={{ key: 'production:schedule', label: 'Schedule', tab: 'production', view: 'schedule' }} onSection={onSection} project={{ id: 'p1', title: 'Night Market' }} />);
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav.textContent).toBe('StudioNight MarketPrepSchedule');
    expect(screen.getByRole('link', { name: 'Night Market' }).getAttribute('href')).toBe('/projects/p1');
    fireEvent.click(screen.getByRole('button', { name: 'Prep' }));
    expect(onSection).toHaveBeenCalledWith('prep');
  });

  it('says the pack’s word for the section, and names an untitled project', () => {
    render(
      <PackShapeContext.Provider value={toPackShape({ layers: ['core'], words: { sections: { post: 'Edit' } } })}>
        <StudioBreadcrumb section="post" tool={null} onSection={() => {}} project={{ id: 'p2', title: '  ' }} />
      </PackShapeContext.Provider>,
    );
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toBe('StudioUntitled projectEdit');
  });
});

// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { SectionRail, SectionToolStrip, StudioBreadcrumb } from './StudioSections';
import { sectionTools } from '@/lib/os/studio-sections';

vi.mock('@/components/island/PillZone', () => ({ PillZone: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

afterEach(cleanup);

describe('the Studio rail items are real links (3.75 item 3b)', () => {
  const tools = sectionTools('prep');
  const base = {
    sections: ['home', 'write', 'prep'] as const,
    current: 'prep' as const,
    lockOf: () => null,
    tools,
    openTool: null,
    toolLockOf: () => null,
    projectId: 'p 1',
  };

  it('names the path address and the project, and a plain click still moves in place', () => {
    const onSection = vi.fn();
    const onTool = vi.fn();
    render(<SectionRail {...base} onSection={onSection} onTool={onTool} />);
    const write = screen.getByRole('tab', { name: /Write/ });
    expect(write.getAttribute('href')).toBe('/studio/write?project=p%201');
    const first = tools[0];
    const tool = screen.getByRole('tab', { name: new RegExp(first.label) });
    expect(tool.getAttribute('href')).toMatch(/^\/studio\/prep\/[\w-]+\?project=p%201$/);
    fireEvent.click(tool);
    expect(onTool).toHaveBeenCalledWith(first);
    fireEvent.click(write, { ctrlKey: true });
    expect(onSection).not.toHaveBeenCalled();
    fireEvent.click(write);
    expect(onSection).toHaveBeenCalledWith('write');
  });
});

describe('the narrow tool strip and the breadcrumb are links too', () => {
  const tools = sectionTools('prep');
  it('the strip names each tool\'s address and moves in place on a plain click', () => {
    const onTool = vi.fn();
    render(<SectionToolStrip section="prep" tools={tools} openTool={null} onTool={onTool} projectId="p 1" />);
    const tab = screen.getAllByRole('tab')[1];
    expect(tab.getAttribute('href')).toMatch(/^\/studio\/prep\/[\w-]+\?project=p%201$/);
    fireEvent.click(tab, { metaKey: true });
    expect(onTool).not.toHaveBeenCalled();
    fireEvent.click(tab);
    expect(onTool).toHaveBeenCalledWith(tools[1]);
  });
  it('the breadcrumb\'s section is a link back to the section', () => {
    const onSection = vi.fn();
    render(<StudioBreadcrumb section="prep" tool={tools[0]} onSection={onSection} project={{ id: 'p1', title: 'T' }} />);
    const link = screen.getByRole('link', { name: 'Prep' });
    expect(link.getAttribute('href')).toBe('/studio/prep?project=p1');
    fireEvent.click(link, { ctrlKey: true });
    expect(onSection).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(onSection).toHaveBeenCalledWith('prep');
  });
});

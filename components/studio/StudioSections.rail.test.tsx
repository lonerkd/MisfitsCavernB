// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SectionRail } from './StudioSections';
import { sectionTools } from '@/lib/os/studio-sections';

vi.mock('@/components/island/PillZone', () => ({ PillZone: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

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

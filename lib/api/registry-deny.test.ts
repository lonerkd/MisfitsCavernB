import { describe, expect, it } from 'vitest';
import { mayRegister, mayRegisterTable } from './registry-deny';

describe('the sandbox registry’s deny list', () => {
  it('never lets a sandbox publish, assign, spend or renumber', () => {
    for (const c of ['shared', 'access', 'person_id', 'assigned_to', 'cost', 'scene_number', 'heading', 'storage_path', 'project_id']) {
      expect(mayRegister('media', c), c).toBe(false);
    }
    expect(mayRegister('scenes', 'title')).toBe(false);
    expect(mayRegister('media', 'title')).toBe(true);
    expect(mayRegister('scenes', 'note')).toBe(true);
  });
  it('never registers people, publishing or money tables', () => {
    for (const t of ['profiles', 'projects', 'agents', 'budget_items', 'portfolio_items', 'review_links']) expect(mayRegisterTable(t), t).toBe(false);
    expect(mayRegisterTable('mood_boards')).toBe(true);
  });
});

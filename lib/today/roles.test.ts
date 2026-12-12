import { describe, expect, it } from 'vitest';
import { orderRoleCards, roleCardLabels } from './roles';

const ME = 'u-me';
const projects = [
  { id: 'mine', title: 'Night Ferry', creator_id: ME },
  { id: 'copy', title: '  night   ferry ', creator_id: 'u-other' },
  { id: 'theirs', title: 'Glass Harbour', creator_id: 'u-other' },
  { id: 'nameless', title: 'Paper Moon', creator_id: 'u-gone' },
];
const names = new Map([['u-other', 'otheraccount']]);

describe('the role card labels', () => {
  it('names who runs each project, and flags a copy that shares a name with one of yours', () => {
    const l = roleCardLabels(['copy', 'theirs', 'nameless'], projects, ME, names);
    expect(l.get('copy')).toEqual({ runBy: '@otheraccount', sameNameAsYours: true });
    expect(l.get('theirs')).toEqual({ runBy: '@otheraccount', sameNameAsYours: false });
    expect(l.get('nameless')).toEqual({ runBy: null, sameNameAsYours: false });
  });

  it('skips a project it cannot see', () => {
    expect(roleCardLabels(['missing'], projects, ME, names).size).toBe(0);
  });

  it('lists the same-named copies after the rest, keeping the order otherwise', () => {
    const l = roleCardLabels(['copy', 'theirs', 'nameless'], projects, ME, names);
    const ordered = orderRoleCards([{ project_id: 'copy' }, { project_id: 'theirs' }, { project_id: 'nameless' }], l);
    expect(ordered.map((r) => r.project_id)).toEqual(['theirs', 'nameless', 'copy']);
  });
});

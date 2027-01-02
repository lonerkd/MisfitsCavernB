// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AddChange, recipesFor } from './AddChange';
import type { RegistryTable } from '@/lib/drafts/api';

const col = (name: string, insertable = true, updatable = true) => ({ name, label: name, insertable, updatable, allowed: null });
const tables: RegistryTable[] = [
  { table: 'shoot_days', tool: 'schedule', label: 'shoot day', ops: ['insert', 'update'], always_review: true, row_scoped: false, columns: [col('day_number', true, false), col('shoot_date')] },
  { table: 'breakdown_elements', tool: 'breakdown', label: 'breakdown element', ops: ['insert', 'update', 'delete'], always_review: false, row_scoped: false,
    columns: [col('name'), col('category_id'), col('status'), col('notes')] },
];

type Reply = { status: number; body: unknown };
let routes: Array<{ m: (u: string, i?: RequestInit) => boolean; r: Reply }> = [];
const calls: Array<{ url: string; init?: RequestInit }> = [];
const route = (m: (u: string, i?: RequestInit) => boolean, r: Reply) => { routes.push({ m, r }); };
const method = (i?: RequestInit) => i?.method ?? 'GET';
const staged = () => JSON.parse(String(calls.find((c) => method(c.init) === 'PUT')!.init!.body)).changes[0];
beforeEach(() => {
  routes = []; calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const hit = routes.find((x) => x.m(url, init));
    const r = hit ? hit.r : { status: 404, body: { error: { code: 'not_found', details: {} } } };
    return { ok: r.status < 300, status: r.status, text: async () => JSON.stringify(r.body) };
  }));
  route((u) => u.endsWith('/schedule/days'), { status: 200, body: { items: [{ id: 'd1', day_number: 1, shoot_date: '2027-02-01' }, { id: 'd2', day_number: 2, shoot_date: null }] } });
  route((u) => u.endsWith('/breakdown'), { status: 200, body: { categories: [{ id: 'c1', label: 'Props' }], elements: [{ id: 'e1', name: 'Lantern', status: 'needed' }] } });
  route((u) => u.endsWith('/versions'), { status: 200, body: { items: [{ table: 'x', id: 'x', version: 21 }] } });
  route((u, i) => u.endsWith('/changes') && method(i) === 'PUT', { status: 200, body: { items: [] } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const mount = () => render(<AddChange projectId="p1" sandboxId="s1" tables={tables} onStaged={() => {}} onError={() => {}} />);
const pick = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('more changes to add', () => {
  it('offers shoot days and breakdown elements only where the registry has them', () => {
    expect(recipesFor(tables).map((r) => r.id)).toEqual(['day.add', 'day.move', 'element.add', 'element.status']);
    expect(recipesFor([]).length).toBe(0);
  });

  it('adds a shoot day with the next number', async () => {
    mount();
    pick('Add a change', 'day.add');
    const date = await screen.findByLabelText('Date of day 3');
    fireEvent.change(date, { target: { value: '2027-02-05' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    expect(staged()).toMatchObject({ table: 'shoot_days', op: 'insert', patch: { day_number: 3, shoot_date: '2027-02-05' } });
  });

  it('numbers a second new day after the one this draft already adds', async () => {
    render(<AddChange projectId="p1" sandboxId="s1" tables={tables} stagedDays={[3]} onStaged={() => {}} onError={() => {}} />);
    pick('Add a change', 'day.add');
    expect(await screen.findByLabelText('Date of day 4')).toBeTruthy();
  });

  it('needs a category for a new element, and says so when the project has none', async () => {
    routes = routes.filter((r) => !r.m('/api/v1/projects/p1/breakdown'));
    route((u) => u.endsWith('/breakdown'), { status: 200, body: { categories: [], elements: [] } });
    mount();
    pick('Add a change', 'element.add');
    await screen.findByText(/no breakdown categories yet/);
    pick('Name', 'Oil lamp');
    expect((screen.getByRole('button', { name: 'Add to draft' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('moves a day’s date on its own read', async () => {
    mount();
    pick('Add a change', 'day.move');
    await screen.findByRole('option', { name: 'Day 1, 2027-02-01' });
    pick('Shoot day', 'd1');
    pick('New date', '2027-02-03');
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    expect(staged()).toMatchObject({ table: 'shoot_days', op: 'update', row_id: 'd1', base_event: 21, base: { shoot_date: '2027-02-01' }, patch: { shoot_date: '2027-02-03' } });
  });

  it('adds a breakdown element in a category and changes an element’s status', async () => {
    mount();
    pick('Add a change', 'element.add');
    await screen.findByRole('option', { name: 'Props' });
    pick('Name', 'Oil lamp');
    pick('Category', 'c1');
    pick('Status', 'sourcing');
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    expect(staged()).toMatchObject({ table: 'breakdown_elements', op: 'insert', patch: { name: 'Oil lamp', category_id: 'c1', status: 'sourcing' } });
    cleanup(); calls.length = 0;
    mount();
    pick('Add a change', 'element.status');
    await screen.findByRole('option', { name: 'Lantern' });
    pick('Element', 'e1');
    pick('Status', 'ready');
    fireEvent.click(screen.getByRole('button', { name: 'Add to draft' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    expect(staged()).toMatchObject({ table: 'breakdown_elements', op: 'update', row_id: 'e1', base: { status: 'needed' }, patch: { status: 'ready' } });
  });
});

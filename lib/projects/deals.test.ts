import { describe, it, expect } from 'vitest';
import { dealList, dealWatch, deliverySummary, financingTotal } from './deals';
import type { ProjectSettings } from '@/lib/types/settings';

const today = new Date(2026, 11, 6);
const settings = (deals: unknown) => ({ modules: {}, deals } as unknown as ProjectSettings);

describe('dealList', () => {
  it('keeps valid rows and skips malformed ones', () => {
    const s = settings({ financing: [
      { id: 'a', party: 'Telefilm', status: 'committed', amount: 40000, date: '2027-01-15', notes: 'Second tranche' },
      { id: 'b', party: 'Bad status', status: 'maybe' }, null, 'x', { id: 3, party: 'No id', status: 'received' },
      { id: 'c', party: 'Odd amount', status: 'pursuing', amount: -1, date: '' },
    ] });
    expect(dealList(s, 'financing')).toEqual([
      { id: 'a', party: 'Telefilm', status: 'committed', amount: 40000, date: '2027-01-15', notes: 'Second tranche' },
      { id: 'c', party: 'Odd amount', status: 'pursuing' },
    ]);
  });
  it('is empty when the list is missing or not a list', () => {
    expect(dealList(null, 'insurance')).toEqual([]);
    expect(dealList(settings({ insurance: 'x' }), 'insurance')).toEqual([]);
  });
  it('checks a status against its own list', () => {
    expect(dealList(settings({ insurance: [{ id: 'a', party: 'P', status: 'signed' }] }), 'insurance')).toEqual([]);
  });
});

describe('financingTotal', () => {
  it('counts committed and received as secured, received as in', () => {
    expect(financingTotal([
      { id: '1', party: 'a', status: 'committed', amount: 100 }, { id: '2', party: 'b', status: 'received', amount: 50 },
      { id: '3', party: 'c', status: 'pursuing', amount: 900 }, { id: '4', party: 'd', status: 'received' },
    ])).toEqual({ secured: 150, received: 50 });
  });
});

describe('dealWatch', () => {
  it('warns when a bound policy runs out soon or already has', () => {
    expect(dealWatch('insurance', { status: 'bound', date: '2026-12-26' }, today)).toEqual({ text: 'expires in 20 days', warn: true });
    expect(dealWatch('insurance', { status: 'bound', date: '2027-06-01' }, today)?.warn).toBe(false);
    expect(dealWatch('insurance', { status: 'bound', date: '2026-12-05' }, today)).toEqual({ text: 'expires 1 day ago', warn: true });
  });
  it('watches an offer and a committed payment, and nothing else', () => {
    expect(dealWatch('distribution', { status: 'offer', date: '2026-12-06' }, today)?.text).toBe('answer due today');
    expect(dealWatch('financing', { status: 'committed', date: '2026-12-08' }, today)?.text).toBe('due in 2 days');
    expect(dealWatch('distribution', { status: 'signed', date: '2026-12-08' }, today)).toBeNull();
    expect(dealWatch('insurance', { status: 'bound' }, today)).toBeNull();
    expect(dealWatch('insurance', { status: 'bound', date: 'later' }, today)).toBeNull();
  });
});

describe('delivery schedule', () => {
  it('is read only for a distribution deal, skipping malformed items', () => {
    const rows = [{ id: 'd', party: 'Mongrel', status: 'signed', deliveries: [{ id: '1', item: 'DCP', due: '2026-12-20', done: false }, { id: '2', item: '  ' }, { id: '3', item: 'Subtitles', done: true }] }];
    expect(dealList(settings({ distribution: rows }), 'distribution')[0].deliveries).toEqual([{ id: '1', item: 'DCP', due: '2026-12-20', done: false }, { id: '3', item: 'Subtitles', done: true }]);
    expect(dealList(settings({ financing: [{ ...rows[0], status: 'committed' }] }), 'financing')[0].deliveries).toBeUndefined();
  });
  it('says what has gone and what is next or late', () => {
    expect(deliverySummary(undefined, today)).toBeNull();
    expect(deliverySummary([{ id: '1', item: 'DCP', done: true }], today)?.text).toBe('all 1 delivered');
    expect(deliverySummary([{ id: '1', item: 'DCP', due: '2026-12-10', done: false }, { id: '2', item: 'Stems', done: true }], today)).toEqual({ text: '1 of 2 delivered · DCP in 4 days', warn: true });
    expect(deliverySummary([{ id: '1', item: 'DCP', due: '2026-12-01', done: false }], today)).toEqual({ text: '0 of 1 delivered · DCP 5 days late', warn: true });
    expect(deliverySummary([{ id: '1', item: 'DCP', due: '2027-03-01', done: false }], today)?.warn).toBe(false);
  });
});

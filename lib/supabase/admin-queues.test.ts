import { describe, it, expect } from 'vitest';
import { summarizeQueues, errorTrend } from './admin-queues';
import type { ReportRow } from './reports';
import type { ClientErrorRow } from './client-errors';
import type { SupportCase } from '@/lib/hub/support';
import type { HubPost } from '@/lib/hub/posts';

const NOW = Date.parse('2026-12-04T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const iso = (ms: number) => new Date(ms).toISOString();

const report = (status: string, created: number) => ({ status, created_at: iso(created) }) as ReportRow;
const kase = (status: string, created = NOW) => ({ status, created_at: iso(created) }) as SupportCase;
const err = (created: number) => ({ created_at: iso(created) }) as unknown as ClientErrorRow;
const post = (published: number | null) => ({ published_at: published === null ? null : iso(published) }) as HubPost;

describe('summarizeQueues', () => {
  it('counts what is waiting, per queue', () => {
    const q = summarizeQueues({
      reports: [report('open', NOW - 3 * DAY), report('open', NOW - DAY), report('resolved', NOW - 9 * DAY)],
      cases: [kase('open', NOW - 5 * DAY), kase('open'), kase('waiting'), kase('resolved')],
      errors: [err(NOW - 60_000), err(NOW - 25 * 60 * 60 * 1000), err(NOW - 30 * 60 * 60 * 1000), err(NOW - 49 * 60 * 60 * 1000)],
      posts: [post(NOW - DAY), post(null), post(NOW + DAY)],
      userCreatedAts: [iso(NOW - 2 * DAY), iso(NOW - 8 * DAY), iso(NOW - 60_000)],
    }, NOW);
    expect(q.openReports).toBe(2);
    expect(q.oldestReportDays).toBe(3);
    expect(q.supportWaiting).toBe(2);
    expect(q.errors24h).toBe(1); // the 25-hour-old error is outside the day
    expect(q.errorsPrev24h).toBe(2); // the day before; the 49-hour-old one is outside both
    expect(q.oldestSupportDays).toBe(5);
    expect(q.hubDrafts).toBe(2); // unpublished + scheduled-for-later both read as drafts
    expect(q.signups7d).toBe(2);
  });

  it('an empty platform reads as zeros, with no oldest report', () => {
    const q = summarizeQueues({ reports: [], cases: [], errors: [], posts: [], userCreatedAts: [] }, NOW);
    expect(q).toEqual({ openReports: 0, oldestReportDays: null, supportWaiting: 0, oldestSupportDays: null, errors24h: 0, errorsPrev24h: 0, hubDrafts: 0, signups7d: 0 });
  });
});

describe('errorTrend', () => {
  it('says whether errors are rising against the day before', () => {
    expect(errorTrend(9, 3)).toBe('up from 3 the day before');
    expect(errorTrend(1, 4)).toBe('down from 4 the day before');
    expect(errorTrend(2, 2)).toBe('same as the day before (2)');
  });
  it('falls back to the plain line when either count failed to load', () => {
    expect(errorTrend(null, 2)).toBe('crashes the app reported');
    expect(errorTrend(2, null)).toBe('crashes the app reported');
  });
});

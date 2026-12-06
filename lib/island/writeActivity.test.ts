import { describe, expect, it } from 'vitest';
import { writeActivity, writeNotices } from './writeActivity';

describe('writeActivity', () => {
  it('says nothing when nothing waits', () => expect(writeActivity(0, true, () => {})).toBeNull());
  it('says the changes are saved on this device while offline', () => {
    expect(writeActivity(1, false, () => {})).toMatchObject({ title: '1 change saved on this device', tone: 'warn' });
    expect(writeActivity(3, false, () => {})?.controls).toBeUndefined();
  });
  it('offers Send now when online with changes waiting', () => {
    expect(writeActivity(2, true, () => {})).toMatchObject({ title: '2 changes waiting to send' });
    expect(writeActivity(2, true, () => {})?.controls?.[0].label).toBe('Send now');
  });
});

describe('writeNotices', () => {
  it('says what was saved and names each refused change, folding a long list', () => {
    const n = writeNotices({ sent: 2, refused: [{ table: 'shoot_days', message: 'locked' }] });
    expect(n).toEqual([
      { text: '2 changes made offline were saved.', tone: 'success' },
      { text: 'A change made offline to shoot days couldn’t be saved: locked', tone: 'error' },
    ]);
    const many = writeNotices({ sent: 0, refused: Array.from({ length: 5 }, () => ({ table: 't', message: 'm' })) });
    expect(many).toHaveLength(4);
    expect(many[3].text).toBe('2 more changes made offline couldn’t be saved.');
  });
});

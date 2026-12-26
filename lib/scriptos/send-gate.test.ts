import { describe, expect, it } from 'vitest';
import { BroadcastGate, isPermanentSaveFailure, saveRetryDelay } from './send-gate';

describe('BroadcastGate (BACKLOG 3.33 leftover (i): sends follow connection health)', () => {
  it('holds every send until the channel has subscribed', () => {
    const gate = new BroadcastGate();
    expect(gate.healthy).toBe(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.setSubscribed(true)).toBe(true);
    expect(gate.allowSend()).toBe(true);
  });

  it('holds sends while the browser reports offline, and owes a resync when it returns', () => {
    const gate = new BroadcastGate();
    gate.setSubscribed(true);
    expect(gate.setOnline(false)).toBe(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.setOnline(true)).toBe(true);
    expect(gate.consumeResync()).toBe(true);
    expect(gate.consumeResync()).toBe(false);
  });

  it('a failed save marks the connection unhealthy until a save lands again', () => {
    const gate = new BroadcastGate();
    gate.setSubscribed(true);
    expect(gate.recordSave(false)).toBe(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.recordSave(true)).toBe(true);
    expect(gate.consumeResync()).toBe(true);
    expect(gate.allowSend()).toBe(true);
  });

  it('losing the subscription holds sends again', () => {
    const gate = new BroadcastGate();
    gate.setSubscribed(true);
    expect(gate.allowSend()).toBe(true);
    gate.setSubscribed(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.setSubscribed(true)).toBe(true);
    expect(gate.consumeResync()).toBe(true);
  });

  it('owes no resync when nothing was held', () => {
    const gate = new BroadcastGate();
    gate.setSubscribed(true);
    expect(gate.allowSend()).toBe(true);
    gate.setOnline(false);
    expect(gate.setOnline(true)).toBe(true);
    expect(gate.consumeResync()).toBe(false);
  });

  it('starts unhealthy when the browser is already offline', () => {
    const gate = new BroadcastGate(false);
    gate.setSubscribed(true);
    expect(gate.healthy).toBe(false);
    expect(gate.allowSend()).toBe(false);
  });

  it('does not spend the owed resync while still unhealthy', () => {
    const gate = new BroadcastGate();
    gate.setSubscribed(true);
    gate.setOnline(false);
    expect(gate.allowSend()).toBe(false);
    expect(gate.consumeResync()).toBe(false);
    gate.setOnline(true);
    expect(gate.consumeResync()).toBe(true);
  });
});

describe('saveRetryDelay (BACKLOG 3.55: a failing save keeps being retried)', () => {
  it('retries quickly at first, then backs off to half a minute and stays there', () => {
    expect(saveRetryDelay(1)).toBe(1200);
    expect(saveRetryDelay(3)).toBe(1200);
    expect(saveRetryDelay(4)).toBe(2400);
    expect(saveRetryDelay(8)).toBe(30_000);
    expect(saveRetryDelay(50)).toBe(30_000);
  });
});

describe('isPermanentSaveFailure (a save that cannot land stops being retried)', () => {
  it('stops for an unreadable stored document and a refused write', () => {
    expect(isPermanentSaveFailure({ permanent: true, error: {} })).toBe(true);
    expect(isPermanentSaveFailure({ error: { code: '42501' } })).toBe(true);
  });
  it('keeps retrying the network and a lost race', () => {
    expect(isPermanentSaveFailure({ error: {} })).toBe(false);
    expect(isPermanentSaveFailure({ error: { code: 'PGRST301' } })).toBe(false);
  });
});

describe('BroadcastGate: a refused send', () => {
  it('owes a resync even though nothing held the send, and spends it once while healthy', () => {
    const gate = new BroadcastGate(true);
    gate.setSubscribed(true);
    expect(gate.allowSend()).toBe(true);
    expect(gate.owesResync).toBe(false);
    gate.noteDropped();
    expect(gate.owesResync).toBe(true);
    expect(gate.consumeResync()).toBe(true);
    expect(gate.consumeResync()).toBe(false);
  });

  it('keeps the debt while the connection is unhealthy', () => {
    const gate = new BroadcastGate(true);
    gate.setSubscribed(true);
    gate.noteDropped();
    gate.setOnline(false);
    expect(gate.consumeResync()).toBe(false);
    expect(gate.setOnline(true)).toBe(true);
    expect(gate.consumeResync()).toBe(true);
  });
});

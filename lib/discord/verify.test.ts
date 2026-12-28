import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyDiscordRequest } from './verify';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicHex = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer).subarray(12).toString('hex');
const signed = (timestamp: string, body: string) => sign(null, Buffer.from(timestamp + body), privateKey).toString('hex');

describe('verifyDiscordRequest', () => {
  it('accepts what the application key signed', () => {
    expect(verifyDiscordRequest(publicHex, signed('1700000000', '{"type":1}'), '1700000000', '{"type":1}')).toBe(true);
  });

  it('refuses a changed body, a changed timestamp, another key and anything malformed', () => {
    const sig = signed('1700000000', '{"type":1}');
    expect(verifyDiscordRequest(publicHex, sig, '1700000000', '{"type":2}')).toBe(false);
    expect(verifyDiscordRequest(publicHex, sig, '1700000001', '{"type":1}')).toBe(false);
    const other = (generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' }) as Buffer).subarray(12).toString('hex');
    expect(verifyDiscordRequest(other, sig, '1700000000', '{"type":1}')).toBe(false);
    expect(verifyDiscordRequest(undefined, sig, '1700000000', '{}')).toBe(false);
    expect(verifyDiscordRequest(publicHex, null, '1700000000', '{}')).toBe(false);
    expect(verifyDiscordRequest(publicHex, 'zz', '1700000000', '{}')).toBe(false);
    expect(verifyDiscordRequest('ab', sig, '1700000000', '{}')).toBe(false);
  });
});

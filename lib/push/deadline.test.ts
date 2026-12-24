// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { createECDH, randomBytes } from 'node:crypto';
import { createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import { guardedSend } from './endpoint';

// A real socket and the real web-push, no idle timeout: a service that accepts the connection and dribbles bytes for ever.
const open: { server: Server; sockets: Socket[]; timers: NodeJS.Timeout[] }[] = [];
afterEach(() => {
  for (const s of open.splice(0)) { s.timers.forEach(clearInterval); s.sockets.forEach((c) => c.destroy()); s.server.close(); }
});

async function tricklingService() {
  const held = { server: createServer(), sockets: [] as Socket[], timers: [] as NodeJS.Timeout[], closed: 0 };
  held.server.on('connection', (socket) => {
    held.sockets.push(socket);
    socket.on('error', () => {});
    socket.on('close', () => { held.closed++; });
    socket.resume();
    // The head of a 16 KB TLS record, then one byte of it at a time.
    socket.write(Buffer.from([0x16, 0x03, 0x03, 0x40, 0x00]));
    held.timers.push(setInterval(() => socket.write(Buffer.from([0])), 20));
  });
  await new Promise<void>((r) => held.server.listen(0, '127.0.0.1', r));
  open.push(held);
  return { held, endpoint: `https://127.0.0.1:${(held.server.address() as AddressInfo).port}/push` };
}

const keys = () => {
  const ecdh = createECDH('prime256v1');
  return { p256dh: ecdh.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') };
};

describe('a push send has a total deadline', () => {
  it('abandons a service that trickles, and closes the connection', async () => {
    const { held, endpoint } = await tricklingService();
    const started = Date.now();
    await expect(guardedSend({ endpoint, keys: keys() }, 'x', {}, true, undefined, 600)).rejects.toThrow('Push send took too long');
    expect(Date.now() - started).toBeGreaterThanOrEqual(550);
    await expect.poll(() => held.closed).toBe(1);
  });

  // Once an answer has started, web-push settles only on its end: closing the socket alone would leave the send hanging.
  it('rejects even when web-push never settles', async () => {
    vi.spyOn(webpush, 'sendNotification').mockReturnValue(new Promise(() => {}));
    await expect(guardedSend({ endpoint: 'https://127.0.0.1:1/push', keys: keys() }, 'x', {}, true, undefined, 50)).rejects.toThrow('Push send took too long');
    vi.restoreAllMocks();
  });
});

// A small Discord Gateway client (https://discord.com/developers/docs/events/gateway):
// connect, heartbeat, identify, resume after a drop, and hand each message to
// onMessage. No dependencies: Node 22's built-in WebSocket.

const API = 'https://discord.com/api/v10';
export const INTENTS = (1 << 9) | (1 << 15); // GUILD_MESSAGES, MESSAGE_CONTENT
const DEFAULT_GATEWAY = 'wss://gateway.discord.gg';

/** A gateway address Discord gave, kept only when it is Discord's own (wss, on discord.gg); otherwise the default. */
export function gatewayUrl(given) {
  try {
    const u = new URL(String(given ?? ''));
    if (u.protocol === 'wss:' && (u.hostname === 'gateway.discord.gg' || u.hostname.endsWith('.discord.gg'))) return `wss://${u.hostname}`;
  } catch { /* fall through */ }
  return DEFAULT_GATEWAY;
}

/** The heartbeat interval Discord asked for, held to a sane range (1 s to 2 min). */
export function heartbeatMs(given) {
  const n = Number(given);
  return Number.isFinite(n) ? Math.min(Math.max(Math.floor(n), 1_000), 120_000) : 41_250;
}

// Close codes after which reconnecting cannot help (bad token, intents not allowed, and so on).
const FATAL = new Set([4004, 4010, 4011, 4012, 4013, 4014]);

export function connectGateway({ token, onMessage, onReady, log = console }) {
  let ws = null;
  let seq = null;
  let sessionId = null;
  let resumeUrl = null;
  let beat = null;
  let acked = true;
  let stopped = false;
  let backoff = 1_000;

  const send = (op, d) => ws?.readyState === 1 && ws.send(JSON.stringify({ op, d }));
  const identify = () => send(2, { token, intents: INTENTS, properties: { os: 'linux', browser: 'the-cavern', device: 'the-cavern' } });
  const stopBeat = () => { if (beat) clearInterval(beat); beat = null; };

  async function open(resume) {
    let url = resume && resumeUrl ? gatewayUrl(resumeUrl) : null;
    if (!url) {
      const res = await fetch(`${API}/gateway/bot`, { headers: { Authorization: `Bot ${token}` } });
      if (res.status === 401) throw Object.assign(new Error('Discord refused the bot token (401). Reset it in the developer portal and set DISCORD_BOT_TOKEN again.'), { fatal: true });
      if (!res.ok) throw new Error(`Discord did not give a gateway address (${res.status}); trying again.`);
      url = gatewayUrl((await res.json()).url);
    }
    ws = new WebSocket(`${url}/?v=10&encoding=json`);
    ws.onmessage = (ev) => {
      const { op, d, s, t } = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (s != null) seq = s;
      if (op === 10) {
        stopBeat();
        acked = true;
        const interval = heartbeatMs(d?.heartbeat_interval);
        setTimeout(() => send(1, seq), Math.floor(interval * Math.random()));
        beat = setInterval(() => {
          if (!acked) { log.warn('No heartbeat answer; reconnecting.'); ws.close(4000); return; }
          acked = false;
          send(1, seq);
        }, interval);
        if (resume && sessionId) send(6, { token, session_id: sessionId, seq });
        else identify();
      } else if (op === 11) {
        acked = true;
      } else if (op === 1) {
        send(1, seq);
      } else if (op === 7) {
        ws.close(4000);
      } else if (op === 9) {
        if (!d) { sessionId = null; seq = null; }
        setTimeout(() => (d ? ws.close(4000) : identify()), 1_000 + Math.random() * 4_000);
      } else if (op === 0) {
        if (t === 'READY') {
          sessionId = d.session_id;
          resumeUrl = d.resume_gateway_url;
          backoff = 1_000;
          onReady?.(d.user);
        } else if (t === 'RESUMED') {
          backoff = 1_000;
        } else if (t === 'MESSAGE_CREATE') {
          Promise.resolve(onMessage(d)).catch((e) => log.error('Message handling failed:', e?.message ?? e));
        }
      }
    };
    ws.onclose = (ev) => {
      stopBeat();
      if (stopped) return;
      if (FATAL.has(ev.code)) {
        log.error(ev.code === 4014
          ? 'Discord refused the Message Content intent (4014). Turn on "Message Content Intent" under Bot in the developer portal.'
          : `Discord closed the connection for good (${ev.code} ${ev.reason}). Check the bot token and its settings.`);
        // Exit, so the host shows the bot as stopped (and can restart it once the setting is fixed) rather than idling.
        process.exit(1);
      }
      retry();
    };
    ws.onerror = () => { /* onclose follows and reconnects */ };
  }

  // Any failure to connect, the first one included, waits and tries again, longer each time (at most a minute).
  function retry() {
    if (stopped) return;
    const wait = backoff;
    backoff = Math.min(backoff * 2, 60_000);
    setTimeout(() => open(!!sessionId).catch(fail), wait);
  }
  function fail(e) {
    log.error(e?.message ?? e);
    if (e?.fatal) process.exit(1);
    retry();
  }

  open(false).catch(fail);
  return { stop: () => { stopped = true; stopBeat(); ws?.close(1000); } };
}

/** Put the slash commands on the application (a bulk overwrite: running it twice is harmless). */
export async function registerCommands({ token, applicationId, commands }) {
  const res = await fetch(`${API}/applications/${applicationId}/commands`, {
    method: 'PUT',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Discord refused the commands (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).length;
}

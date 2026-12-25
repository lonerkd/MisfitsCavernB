import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A one-day certificate for 127.0.0.1, so the push spec's stand-in device can
// speak TLS (`web-push` refuses plain HTTP). The app under test must trust it:
// playwright.config.ts calls trustPushStandIn() before it starts the server,
// which adds the certificate to NODE_EXTRA_CA_CERTS (keeping what was there).
// The spec reads the same files from the environment variables set here.
export function pushStandInCert(): { cert: string; key: string } {
  if (process.env.PUSH_E2E_CERT && process.env.PUSH_E2E_KEY) {
    return { cert: readFileSync(process.env.PUSH_E2E_CERT, 'utf8'), key: readFileSync(process.env.PUSH_E2E_KEY, 'utf8') };
  }
  const dir = mkdtempSync(join(tmpdir(), 'push-tls-'));
  const certPath = join(dir, 'cert.pem');
  const keyPath = join(dir, 'key.pem');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-keyout', keyPath, '-out', certPath,
    '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1',
  ], { stdio: 'ignore' });
  process.env.PUSH_E2E_CERT = certPath;
  process.env.PUSH_E2E_KEY = keyPath;
  return { cert: readFileSync(certPath, 'utf8'), key: readFileSync(keyPath, 'utf8') };
}

// Only when the push keys are set; otherwise the spec skips and nothing is made.
export function trustPushStandIn(): void {
  if (!(process.env.PUSH_DISPATCH_SECRET && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)) return;
  pushStandInCert();
  const ours = process.env.PUSH_E2E_CERT as string;
  const existing = process.env.NODE_EXTRA_CA_CERTS;
  if (!existing) process.env.NODE_EXTRA_CA_CERTS = ours;
  else if (!existing.split(process.platform === 'win32' ? ';' : ':').includes(ours)) {
    // NODE_EXTRA_CA_CERTS takes one file: keep the old bundle's roots and ours in a new file.
    const dir = mkdtempSync(join(tmpdir(), 'push-ca-'));
    const merged = join(dir, 'ca.pem');
    writeFileSync(merged, `${readFileSync(existing, 'utf8')}\n${readFileSync(ours, 'utf8')}`);
    process.env.NODE_EXTRA_CA_CERTS = merged;
  }
}

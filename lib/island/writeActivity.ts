// What the island says about changes made offline for any table (lib/offline/write-queue.ts): how many wait on this
// device. Pure: the count and the connection in, an activity out.
import type { Activity } from './activityStore';

export function writeActivity(waiting: number, online: boolean, sync: () => void): Activity | null {
  if (waiting <= 0) return null;
  const what = `${waiting} ${waiting === 1 ? 'change' : 'changes'}`;
  if (!online) return { id: 'writes', kind: 'sync', tone: 'warn', title: `${what} saved on this device`, detail: 'Will be sent when you reconnect' };
  return { id: 'writes', kind: 'sync', tone: 'warn', title: `${what} waiting to send`, controls: [{ id: 'send-now', label: 'Send now', run: sync }] };
}

/** What to tell the person after the queue was sent: what went, and each change the server refused. */
export function writeNotices(r: { sent: number; refused: { table: string; message: string }[] }): { text: string; tone: 'success' | 'error' }[] {
  const out: { text: string; tone: 'success' | 'error' }[] = [];
  if (r.sent) out.push({ text: `${r.sent} ${r.sent === 1 ? 'change' : 'changes'} made offline ${r.sent === 1 ? 'was' : 'were'} saved.`, tone: 'success' });
  for (const f of r.refused.slice(0, 3)) out.push({ text: `A change made offline to ${f.table.replace(/^rpc\//, '').replace(/_/g, ' ')} couldn’t be saved: ${f.message}`, tone: 'error' });
  if (r.refused.length > 3) out.push({ text: `${r.refused.length - 3} more changes made offline couldn’t be saved.`, tone: 'error' });
  return out;
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import {
  listTapeRequests, createTapeRequest, revokeTapeRequest, listTapeSubmissions, dismissTapeSubmission, acceptTapeSubmission, tapeRequestUrl,
  type TapeRequest, type TapeSubmission,
} from '@/lib/supabase/casting';

const btn = { padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'none', color: 'var(--fg)', cursor: 'pointer', fontSize: 12 } as const;
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

/** A role's self-tape requests: make a link a performer opens (they sign in and paste a link to their tape), and the tapes that came
 *  back, which the team adds to the shortlist or dismisses. Only people who decide casting see this. */
export function TapeRequests({ projectId, character, characterId, onShortlisted }: { projectId: string; character: string; characterId?: string | null; onShortlisted?: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [links, setLinks] = useState<TapeRequest[]>([]);
  const [tapes, setTapes] = useState<TapeSubmission[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => Promise.all([listTapeRequests(projectId, character, characterId), listTapeSubmissions(projectId, character, characterId)]).then(
    ([l, t]) => { setLinks(l.filter((x) => !x.revoked_at && new Date(x.expires_at).getTime() > Date.now())); setTapes(t); },
    (e) => { toast(e instanceof Error ? e.message : 'Could not load the self-tape requests', 'error'); },
  ), [projectId, character, characterId, toast]);
  useEffect(() => { void load(); }, [load]);

  const copy = async (token: string) => {
    const url = tapeRequestUrl(token, window.location.origin);
    try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to the performers you want tapes from.', 'success'); }
    catch { toast('Could not copy: select the link and copy it by hand.', 'error'); }
  };
  const make = async () => {
    if (busy) return;
    setBusy(true);
    try { const r = await createTapeRequest(projectId, character); await load(); await copy(r.token); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not make the link', 'error'); }
    finally { setBusy(false); }
  };
  const close = async (r: TapeRequest) => {
    if (!await confirm('Close this link? Anyone who opens it afterwards is told it is not open any more. Tapes already sent stay here.')) return;
    try { await revokeTapeRequest(r.id); setLinks((p) => p.filter((x) => x.id !== r.id)); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not close the link', 'error'); }
  };
  const accept = async (t: TapeSubmission) => {
    try { await acceptTapeSubmission(t.id); setTapes((p) => p.map((x) => (x.id === t.id ? { ...x, status: 'accepted' } : x))); onShortlisted?.(); toast(`${t.name} is on the shortlist with their tape.`, 'success'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not add the performer', 'error'); }
  };
  const dismiss = async (t: TapeSubmission) => {
    try { await dismissTapeSubmission(t.id); setTapes((p) => p.filter((x) => x.id !== t.id)); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not dismiss the tape', 'error'); }
  };

  return (
    <div data-testid="tape-requests" style={{ display: 'grid', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 12 }}>Self-tapes sent to you</strong>
        <button type="button" onClick={() => void make()} disabled={busy} style={btn}>Ask for self-tapes</button>
      </div>
      {links.map((r) => (
        <div key={r.id} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
          <input readOnly value={tapeRequestUrl(r.token, typeof window === 'undefined' ? '' : window.location.origin)} aria-label={`Self-tape link for ${character}`} onFocus={(e) => e.currentTarget.select()}
            style={{ flex: '1 1 220px', background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 8px', fontSize: 12 }} />
          <span style={{ color: 'var(--fg-muted)' }}>{daysLeft(r.expires_at)} days left</span>
          <button type="button" onClick={() => void copy(r.token)} style={btn}>Copy</button>
          <button type="button" onClick={() => void close(r)} style={btn}>Close</button>
        </div>
      ))}
      {tapes.length === 0 && links.length > 0 && <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>No tapes yet. A performer opens the link, signs in and pastes a link to their tape.</div>}
      {tapes.map((t) => (
        <div key={t.id} data-testid="tape-submission" style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontSize: 12 }}>
          <strong>{t.name}</strong>
          <a href={t.url} target="_blank" rel="noopener noreferrer nofollow">Watch tape ({host(t.url)})</a>
          {t.note && <span style={{ color: 'var(--fg-muted)' }}>{t.note}</span>}
          {t.status === 'accepted'
            ? <span style={{ color: 'var(--fg-muted)' }}>On the shortlist</span>
            : (<>
                <button type="button" onClick={() => void accept(t)} style={btn} aria-label={`Add ${t.name} to the shortlist`}>Add to shortlist</button>
                <button type="button" onClick={() => void dismiss(t)} style={btn} aria-label={`Dismiss ${t.name}'s tape`}>Dismiss</button>
              </>)}
        </div>
      ))}
    </div>
  );
}

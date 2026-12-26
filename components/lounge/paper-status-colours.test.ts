// BACKLOG 3.35: status colours are theme tokens, so they stay readable on Paper.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const paper = /\[data-theme="paper"\] \{[^}]*\}/.exec(readFileSync('app/globals.css', 'utf8'))![0];
const hex = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(paper)![1];
const lum = (h: string) => [1, 3, 5]
  .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('Paper: status colours', () => {
  it.each(['ui/Toast', 'lounge/VoiceRoom', 'lounge/MessageParts', 'lounge/ChatHeader', 'lounge/CrewList'])('%s names no fixed orange or green', (file) => {
    expect(readFileSync(`components/${file}.tsx`, 'utf8')).not.toMatch(/#(ff7a4d|00cc66|031a12)/i);
  });
  it.each(['accent', 'ok'])('--%s reads as text on the page', (token) => {
    expect(ratio(hex(token), hex('bg'))).toBeGreaterThanOrEqual(4.5);
  });
  it('the voice join label reads on its fill', () => {
    expect(ratio(hex('bg'), hex('ok'))).toBeGreaterThanOrEqual(4.5);
  });
  // Accent text on an accent tint falls under 4.5:1, so selected states write in the strong ink.
  it('MessageParts writes its reacted state in --fg-strong', () => {
    expect(readFileSync('components/lounge/MessageParts.tsx', 'utf8')).toContain("color: reacted ? 'var(--fg-strong)'");
  });
  // The voice room's states are the shared Button's (quiet when joined, primary when not), whose tokens are checked with the primitive.
  it('VoiceRoom draws no colours of its own for joining and muting', () => {
    const src = readFileSync('components/lounge/VoiceRoom.tsx', 'utf8');
    expect(src).toContain('<Button');
    expect(src).not.toMatch(/<button\b/);
  });
  it('the crew profile names no fixed green', () => {
    expect(readFileSync('app/(suite)/crew/[id]/page.tsx', 'utf8')).not.toMatch(/#00c850/i);
  });
});

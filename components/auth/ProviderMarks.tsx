import type { OAuthProvider } from '@/lib/auth/oauth';
import { GoogleMark } from './GoogleMark';

// Each provider's own mark, in its own colour as its brand guidance asks (the
// colours stay in the marks, out of the theme). GitHub's mark is one colour and
// follows the text, so it reads on every theme.

const size = { width: 'var(--icon-sm)', height: 'var(--icon-sm)', flexShrink: 0 } as const;

function DiscordMark() {
  return (
    <svg viewBox="0 0 71 55" style={size} aria-hidden focusable="false">
      <path fill="#5865f2" d="M60.1 4.9A58.5 58.5 0 0045.6 0a40 40 0 00-1.8 3.7 54.1 54.1 0 00-16.2 0A38.5 38.5 0 0025.9 0 58.3 58.3 0 0011.3 5C1.6 19.6-1 33.8.3 47.9a58.8 58.8 0 0017.9 9 44 44 0 003.8-6.2 38.3 38.3 0 01-6-2.9l1.5-1.2a41.9 41.9 0 0036.2 0l1.5 1.2a38.3 38.3 0 01-6 2.9 44 44 0 003.8 6.2 58.6 58.6 0 0017.9-9C72 31.6 68.3 17.5 60.1 4.9zM23.7 39.4c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.2 6.4 7.2c0 4-2.8 7.2-6.4 7.2zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.2 6.4 7.2c0 4-2.9 7.2-6.4 7.2z" />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" style={size} aria-hidden focusable="false">
      <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function SpotifyMark() {
  return (
    <svg viewBox="0 0 24 24" style={size} aria-hidden focusable="false">
      <circle cx="12" cy="12" r="12" fill="#1ed760" />
      <g fill="none" stroke="#000" strokeLinecap="round">
        <path d="M5.8 9.2c4-1.2 8.7-.8 12.3 1.2" strokeWidth="1.9" />
        <path d="M6.6 12.4c3.3-.9 7.2-.6 10.1 1.1" strokeWidth="1.6" />
        <path d="M7.3 15.4c2.7-.7 5.6-.4 7.9.9" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

export function ProviderMark({ provider }: { provider: OAuthProvider }) {
  if (provider === 'google') return <GoogleMark />;
  if (provider === 'github') return <GitHubMark />;
  if (provider === 'discord') return <DiscordMark />;
  return <SpotifyMark />;
}

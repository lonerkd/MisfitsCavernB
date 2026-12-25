'use client';

import React, { useState } from 'react';
import { textOn } from '@/lib/util/color';
import { useOnChange } from '@/lib/hooks/useOnChange';

/** Only an http(s), blob or image data address may reach an <img>; anything else (javascript:, file:) falls back to the initial. */
const SAFE_SRC = /^(https?:\/\/|blob:|\/(?!\/)|data:image\/(png|jpe?g|gif|webp|avif);)/i;

/**
 * The address as the <img> gets it: characters a URL cannot hold are percent-encoded, while escapes it
 * already carries (and IPv6 brackets) stay as written. Null for text that is no address at all.
 */
function encodedSrc(src: string): string | null {
  try {
    return encodeURI(src).replace(/%(25[0-9a-f]{2}|5B|5D)/gi, (_, code: string) => (code.length > 2 ? `%${code.slice(2)}` : code.toUpperCase() === '5B' ? '[' : ']'));
  } catch {
    return null; // half of a surrogate pair
  }
}

export default function Avatar({ src, name, size = 40, radius, accent = 'var(--accent)', style }: {
  src?: string | null;
  name?: string | null;
  size?: number;
  radius?: number | string;
  accent?: string;
  style?: React.CSSProperties;
}) {
  const [broken, setBroken] = useState(false);
  useOnChange(src, () => setBroken(false));
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  const br = radius ?? '50%';

  const safe = src && SAFE_SRC.test(src) ? encodedSrc(src) : null;

  if (safe && !broken) {
    return (
      // Avatars can be any URL a person pastes in; next/image only serves listed
      // hosts, so a plain img (with an initial as the fallback) is the honest choice.
      // eslint-disable-next-line @next/next/no-img-element -- any URL a person pastes in (next/image serves only listed hosts)
      <img
        src={safe}
        alt={name || ''}
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        style={{ width: size, height: size, borderRadius: br, objectFit: 'cover', flexShrink: 0, ...style }}
      />
    );
  }
  return (
    <div style={{ width: size, height: size, borderRadius: br, background: accent, color: accent.startsWith('#') ? textOn(accent) : 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontSize: size * 0.42, flexShrink: 0, ...style }}>
      {initial}
    </div>
  );
}

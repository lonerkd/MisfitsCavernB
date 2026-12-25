/** A page title's size: the big display size for a short one, smaller as it grows, so a long title never fills a phone screen. */
export function titleSize(title: string): string {
  if (title.length > 80) return 'clamp(1.5rem, 4.5vw, 2.6rem)';
  if (title.length > 40) return 'clamp(2rem, 5.5vw, 3.4rem)';
  return 'clamp(2.6rem, 7vw, 4.4rem)';
}

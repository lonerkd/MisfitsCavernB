/**
 * Google's "G", in Google's own colours as its sign-in branding asks. The
 * colours live in the SVG file so the brand mark stays out of the theme.
 */
export function GoogleMark() {
  // eslint-disable-next-line @next/next/no-img-element -- a tiny static mark; next/image adds nothing here
  return <img src="/brand/google-g.svg" alt="" aria-hidden style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)', flexShrink: 0 }} />;
}

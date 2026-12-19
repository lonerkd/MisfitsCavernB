import type { MetadataRoute } from 'next';
import { publicRobots } from '@/lib/security/robots';

// robots.txt: search engines and AI assistants are welcome on the public pages (the front door, the showcase, the
// portfolio directory and people's public pages, all in the sitemap). Everything behind a sign-in, every share link and
// every API is asked to stay out. This only steers well-behaved crawlers: nothing private relies on it, the proxy and the
// database rules do that.
export default function robots(): MetadataRoute.Robots {
  return publicRobots(process.env.NEXT_PUBLIC_APP_URL || 'https://misfits-cavern-b.vercel.app');
}

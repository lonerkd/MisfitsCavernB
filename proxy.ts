import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { flagEnv, routeGate } from '@/lib/flags';
import { legacyRouteTarget } from '@/lib/os/legacy-routes';
import { isProbe } from '@/lib/security/probes';

// A flagged route that is off here doesn't exist: the app's 404, never a redirect.
function flagOff(request: NextRequest, path: string) {
  if (path.startsWith('/api/')) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.rewrite(new URL('/__flag-off', request.url), { status: 404 });
}

/** Old address → the part of the home page it is now. */
const OLD_HOME_ADDRESSES: Record<string, string> = { '/community': '', '/today': '', '/hub': 'updates' };

/** A redirect must still carry any session cookies the auth check just refreshed, or the person is signed out. */
function keepCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  return to;
}

/** API routes that act for a signed-in person only; a signed-out caller gets 401, never a sign-in page. */
const SIGNED_IN_APIS = ['/api/links', '/api/references'];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (isProbe(path)) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=3600' } });

  // ── FEATURE FLAGS (lib/flags.ts, ADR 0007) ──────────────────────────
  const gate = routeGate(path, flagEnv());
  if (gate === 'not-found') return flagOff(request, path);
  const flagNeedsAdmin = gate === 'admin-check';

  // ── PUBLIC ROUTES (no auth required) ──────────────────────────────
  const publicPaths = [
    '/',
    '/auth',
    '/api/discord',
    '/api/public',
    '/sign',
    '/api/calendar',
    '/_next',
    '/favicon.ico',
    '/opengraph-image',
  ];
  if (!flagNeedsAdmin && (publicPaths.some((p) => path === p || path.startsWith(p + '/')) || path.startsWith('/opengraph-image'))) {
    return NextResponse.next();
  }

  const protectedPaths = [
    '/editor',
    '/lounge',
    '/studio',
    '/projects',
    '/crew',
    '/jobs',
    '/portfolio',
    '/profile',
    '/settings',
    '/soundtrack', // no page of its own any more: signed in, it redirects to Library § Sound below; signed out, sign-in first
    '/cavern',
    '/split',
    '/welcome',
    '/today',
    '/hub',
    '/help',
    '/community',
    '/call',
    '/direct',
    '/cast',
  ];
  const isAdminPath = path.startsWith('/admin');
  const isSignedInApi = SIGNED_IN_APIS.some((p) => path === p || path.startsWith(p + '/'));
  const isProtectedPath = protectedPaths.some((p) => path === p || path.startsWith(p + '/'));

  if (!isAdminPath && !isProtectedPath && !isSignedInApi && !flagNeedsAdmin) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    // createServerClient throws on missing URL/key with no fallback (unlike
    // lib/supabase/client.ts's browser client) — every protected-path
    // request would crash the middleware instead of failing safe. Redirect
    // to /auth, matching the no-session outcome, rather than 500ing.
    console.error('Middleware: missing Supabase env vars, redirecting to /auth');
    if (isSignedInApi) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
    const redirectUrl = new URL('/auth', request.url);
    redirectUrl.searchParams.set('redirect', path + request.nextUrl.search);
    return NextResponse.redirect(redirectUrl);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    if (isSignedInApi) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
    if (flagNeedsAdmin && !isAdminPath && !isProtectedPath) return flagOff(request, path);
    const redirectUrl = new URL('/auth', request.url);
    // The whole address, query included — the suite's deep links live in the
    // query (/studio?tab=…&view=…), and the in-app gate (useOSGate) already
    // saves pathname + search. Saving only the pathname landed people on the
    // right page's default view instead of where they were actually headed.
    redirectUrl.searchParams.set('redirect', path + request.nextUrl.search);
    return NextResponse.redirect(redirectUrl);
  }

  if (isAdminPath || flagNeedsAdmin) {
    // is_admin is private; get_my_account returns it to its owner only.
    const { data: account } = await supabase.rpc('get_my_account');
    const admin = !!account?.[0]?.is_admin;
    if (flagNeedsAdmin && !admin) return flagOff(request, path);
    if (isAdminPath && !admin) {
      return keepCookies(response, NextResponse.redirect(new URL('/', request.url)));
    }
  }

  // Routes that folded into the Studio (Sound and the pitch board into the
  // Library, the bare world page into Story) answer with a real redirect here too, for the same reason:
  // bookmarks, notifications and old split layouts land in one step.
  const legacy = legacyRouteTarget(path, request.nextUrl.searchParams);
  if (legacy) return keepCookies(response, NextResponse.redirect(new URL(legacy, request.url)));

  // The old addresses of the home page answer with a real redirect, here. Their pages also redirect, but the app streams
  // (app/loading.tsx), so a redirect() there reaches the browser as a second full page load that interrupts whatever
  // the person (or a spec) did next.
  const home = OLD_HOME_ADDRESSES[path];
  if (home !== undefined) {
    const to = new URL('/', request.url);
    to.search = request.nextUrl.search; // the phone's share sheet arrives with ?title=&text=&url=
    to.hash = home;
    return keepCookies(response, NextResponse.redirect(to));
  }

  return response;
}

export const config = {
  matcher: [

    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|woff2?|ttf|eot)$).*)',
  ],
};

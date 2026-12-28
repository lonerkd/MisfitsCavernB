'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { DUR } from '@/lib/ui/motion';
import GrainOverlay from '@/components/ui/GrainOverlay';
import Navigation from '@/components/shell/Navigation';
import { useProject } from '@/lib/os';
import { STAGES, PipelineStage, PipelineConnector } from '@/components/landing/Pipeline';
import { StatsTicker } from '@/components/landing/StatsTicker';
import { Hero } from '@/components/landing/Hero';
import { StatsSection } from '@/components/landing/StatsSection';
import { ModuleGrid } from '@/components/landing/ModuleGrid';
import { HomeHead } from '@/components/home/HomeHead';
import { NO_LIVE, useHomeData, useLivePreview, type HomeWork } from '@/components/home/useHomeData';
import { WhenNear } from '@/components/community/WhenNear';
import { lazyPanel } from '@/components/ui/lazyPanel';
// Your day and the rest of the signed-in home load only for a signed-in person (a guest never downloads them).
const SignedInHome = lazyPanel(() => import('@/components/home/SignedInHome').then((m) => m.SignedInHome));
// The jump-back-in offer sits first for a signed-in person (owner, Nov 26 2026: it should be higher) —
// resuming work is the first thing on the page, not a scroll past the pitch.
const ContinueOffer = lazyPanel(() => import('@/components/mobile/Continue').then((m) => m.ContinueOffer), { silent: true });
import { usePhoneLayout } from '@/lib/os/usePhone';
import { NAME_AND_TAGLINE } from '@/components/landing/words';

/* ─── Main page ─────────────────────────────────────────────────────────────
   One address, two surfaces (design upgrade Wave 3): signed out, `/` is the
   landing — hero, pipeline, live totals, the parts of the suite. Signed in,
   `/` is Home — resume first, a product head, your day, jump back in. The
   marketing story never renders for a signed-in person, and while the
   session is still resolving neither surface flashes. */

export default function Home() {
  const { loggedIn, stats, ticker, works } = useHomeData();
  const { activeProject } = useProject();
  const { phone } = usePhoneLayout();

  const { scrollY } = useScroll();
  const springY = useSpring(scrollY, { stiffness: 50, damping: 18 });
  const heroOpacity = useTransform(springY, [0, 500], [1, 0]);
  const heroY = useTransform(springY, [0, 500], [0, 100]);

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--fg)', overflowX: 'hidden' }}>
      <GrainOverlay />
      <Navigation />

      {loggedIn === true && (<>
        {/* Clearance for the fixed top bar lives on this wrapper, not the slot:
            an empty slot is display:none (.mc-continue-slot:empty), which ate
            the clearance and put HomeHead's button under the bar (mobile
            audit underBar 1 on portrait /). */}
        <div style={{ paddingTop: 'calc(48px + 40px)' }}>
          <div className="mc-continue-slot" style={{ maxWidth: 1100, margin: '0 auto', padding: '0 16px' }}>
            <ContinueOffer inline />
          </div>
          <HomeHead activeProjectTitle={activeProject?.title ?? null} />
        </div>
        <SignedInHome />
        {/* The grid's live previews (the latest script among them) load as it comes near, after the day above. */}
        <WhenNear minHeight={480}><SignedInModules phone={phone} works={works} /></WhenNear>
      </>)}

      {loggedIn === false && (<>
        <Hero heroOpacity={heroOpacity} heroY={heroY} />

        {/* ══════════════════════════════════════════════
            WORKFLOW PIPELINE
        ══════════════════════════════════════════════ */}
        <section style={{ padding: '48px clamp(16px, 5vw, 40px)', maxWidth: 900, margin: '0 auto' }}>
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: DUR.slower }}
            style={{ display: 'flex', alignItems: 'center', gap: 0 }}
          >
            {STAGES.map((stage, i) => (
              <React.Fragment key={stage.id}>
                <PipelineStage stage={stage} index={i} />
                {i < STAGES.length - 1 && <PipelineConnector index={i} />}
              </React.Fragment>
            ))}
          </motion.div>
        </section>

        {/* ══════════════════════════════════════════════
            LIVE STATS — real platform numbers
        ══════════════════════════════════════════════ */}
        <StatsSection stats={stats} />

        <StatsTicker items={ticker} />

        <ModuleGrid loggedIn={false} phone={phone} live={NO_LIVE} works={works} />
      </>)}

      {/* Resolving: padded clear of the fixed top bar, sr-only heading included. */}
      {loggedIn === null && (
        <div style={{ minHeight: '100svh', padding: 'calc(48px + 48px) 16px 0' }}>
          <h1 className="sr-only">{NAME_AND_TAGLINE}</h1>
        </div>
      )}

      <footer style={{
        textAlign: 'center',
        // Clear of the dock (it reports its own height; 0 where it's hidden).
        padding: '20px 16px calc(var(--taskbar-height, 0px) + 44px)',
        fontSize: 11,
        letterSpacing: 'var(--caps-track)',
        textTransform: 'var(--caps)',
        fontFamily: 'var(--mono)', color: 'var(--fg-dim)' }}>
        The Cavern · by Misfits Cavern · © 2026 Peter Olowude
        <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center', gap: 16 }}>
          <Link href="/privacy" style={{ color: 'inherit' }}>Privacy</Link>
          <Link href="/terms" style={{ color: 'inherit' }}>Terms</Link>
          <Link href="/help" style={{ color: 'inherit' }}>Help</Link>
        </div>
      </footer>
    </div>
  );
}

/** The signed-in module grid with its live previews, read when it mounts (inside WhenNear, so when it is about to be seen). */
function SignedInModules({ phone, works }: { phone: boolean; works: HomeWork[] }) {
  const live = useLivePreview();
  return <ModuleGrid loggedIn phone={phone} live={live} works={works} />;
}

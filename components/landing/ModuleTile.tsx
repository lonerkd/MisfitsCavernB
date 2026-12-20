'use client';

import { DUR } from '@/lib/ui/motion';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import AnimatedSection from '@/components/ui/AnimatedSection';
import { readableText } from '@/lib/util/color';

interface ModuleTileProps {
  title: string;
  tag: string;
  color: string;
  href: string;
  preview: React.ReactNode;
  style?: React.CSSProperties;
  index?: number;
}

export function ModuleTile({ title, tag, color, href, preview, style, index = 0 }: ModuleTileProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <AnimatedSection delay={index * 0.08}>
      {/* The link's name is what it shows (its tag and title), so speech and voice control match the words on screen
          (WCAG 2.5.3); the preview above them is a picture of the part, hidden from the name. */}
      <Link href={href} style={{ textDecoration: 'none', display: 'block', height: '100%' }}>
        <motion.div
          onHoverStart={() => setHovered(true)}
          onHoverEnd={() => setHovered(false)}
          style={{
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            background: 'var(--bg-2)',
            border: `1px solid ${hovered ? `color-mix(in srgb, ${color} 19%, transparent)` : 'rgba(var(--ink-rgb), 0.05)'}`,
            borderRadius: 14,
            transition: 'border-color var(--dur-slower) var(--ease-expo), box-shadow var(--dur-slower) var(--ease-expo)',
            boxShadow: hovered ? `0 24px 60px rgba(var(--scrim-rgb), 0.6), 0 0 0 1px color-mix(in srgb, ${color} 9%, transparent)` : '0 0 0 1px transparent',
            display: 'flex',
            flexDirection: 'column',
            ...style,
          }}
        >
          <div style={{
            position: 'absolute',
            top: -60, right: -60,
            width: 180, height: 180,
            borderRadius: '50%',
            background: `radial-gradient(circle, color-mix(in srgb, ${color} 8%, transparent) 0%, transparent 65%)`,
            pointerEvents: 'none',
            transition: 'opacity var(--dur-slower)',
            opacity: hovered ? 1 : 0.4,
          }} />

          <div style={{
            flex: 1,
            overflow: 'hidden',
            borderBottom: `1px solid ${hovered ? `color-mix(in srgb, ${color} 13%, transparent)` : 'rgba(var(--ink-rgb), 0.04)'}`,
            transition: 'border-color var(--dur-slow)',
          }} aria-hidden>
            {preview}
          </div>

          <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                textTransform: 'var(--caps)',
                color: readableText(color),
                marginBottom: 4,
              }}>
                {tag}
              </div>
              <div style={{
                fontFamily: 'var(--display)',
                fontSize: 'var(--display-4)', fontWeight: 800,
                letterSpacing: '-0.02em',
                color: 'var(--fg)',
                lineHeight: 1,
              }}>
                {title}
              </div>
            </div>
            <motion.div
              animate={{ x: hovered ? 0 : -4, opacity: hovered ? 1 : 0 }}
              transition={{ duration: DUR.slow }}
              style={{ color: readableText(color) }}
            >
              <ChevronRight size={16} />
            </motion.div>
          </div>
        </motion.div>
      </Link>
    </AnimatedSection>
  );
}

'use client';

import { EASE_EXPO } from '@/lib/ui/motion';

import React from 'react';
import { motion } from 'framer-motion';

interface AnimatedSectionProps {
  children: React.ReactNode;
  delay?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'fade';
  duration?: number;
  /** Placement on the wrapper, for a grid item (the portfolio's spans). */
  style?: React.CSSProperties;
}

export default function AnimatedSection({
  children,
  delay = 0,
  direction = 'up',
  duration = 0.8,
  style,
}: AnimatedSectionProps) {
  const variants = {
    hidden: {
      opacity: 0,
      y: direction === 'up' ? 40 : direction === 'down' ? -40 : 0,
      x: direction === 'left' ? 40 : direction === 'right' ? -40 : 0,
    },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
    },
  };

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration, delay, ease: EASE_EXPO }}
      variants={variants}
      style={style}
    >
      {children}
    </motion.div>
  );
}

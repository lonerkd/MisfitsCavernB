'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import { motion } from 'framer-motion';

interface SectionLabelProps {
  text: string;
  center?: boolean;
}

export default function SectionLabel({ text, center = false }: SectionLabelProps) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: 40,
      justifyContent: center ? 'center' : 'flex-start',
    }}>
      <motion.div
        initial={{ width: 0 }}
        whileInView={{ width: 32 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: EASE_EXPO }}
        style={{ height: 1, background: 'var(--accent)', flexShrink: 0 }}
      />
      <motion.span
        initial={{ opacity: 0, x: -8 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: DUR.slower, delay: 0.2 }}
        style={{
          fontSize: 11,
          letterSpacing: 'var(--caps-track)',
          textTransform: 'var(--caps)',
          color: 'var(--accent)',
          fontFamily: 'var(--mono)',
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </motion.span>
      {center && (
        <motion.div
          initial={{ width: 0 }}
          whileInView={{ width: 32 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: EASE_EXPO }}
          style={{ height: 1, background: 'var(--accent)', flexShrink: 0 }}
        />
      )}
    </div>
  );
}

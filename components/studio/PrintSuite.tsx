'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Printer, Search } from 'lucide-react';
import { printSuiteByGroup, PRINT_SUITE } from '@/lib/print/suite';
import { Input } from '@/components/ui/Input';
import { TabHeader } from './TabHeader';
import s from './studio.module.css';

/**
 * The print suite hub (Office › Print suite): every document the project
 * can put on paper, grouped by where the work lives, each card the whole
 * button into the tool that builds it from the data on screen there.
 * ScriptOS and the call sheet print in place and say so; everything else
 * routes here from its tool's Print suite button.
 */
export function PrintSuite() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const groups = printSuiteByGroup(needle
    ? PRINT_SUITE.filter((e) => e.label.toLowerCase().includes(needle) || e.group.toLowerCase().includes(needle))
    : PRINT_SUITE);
  return (
    <section aria-labelledby="print-suite-title">
      <TabHeader
        id="print-suite-title"
        title="Print suite"
        tool={{ icon: <Printer />, eyebrow: 'Office', purpose: 'Every document this project can put on paper, grouped by where the work lives. Each opens in its tool, built from the data on screen there. ScriptOS and the call sheet print in place.' }}
      />
      <div className={s.row} style={{ margin: '12px 0 16px', flexWrap: 'wrap' }}>
        <Input
          size="sm"
          aria-label="Search documents"
          icon={<Search />}
          placeholder="A document: budget, call sheet, cue sheet…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ flex: '1 1 260px' }}
        />
      </div>
      {groups.length === 0 && <p className={s.hint}>No document matches “{q}”. Try the tool’s name — budget, continuity, cue sheet.</p>}
      {groups.map(({ group, entries }) => (
        <div key={group} style={{ marginBottom: 24 }}>
          <h3 className={s.hint} style={{ marginBottom: 8, textTransform: 'var(--caps)' as React.CSSProperties['textTransform'], letterSpacing: 'var(--caps-track)' }}>{group}</h3>
          <div className={s.grid}>
            {entries.map((e) => (
              <Link key={e.id} href={e.href} className={s.card} style={{ textDecoration: 'none', color: 'inherit' }} aria-label={`Open ${e.label}`}>
                <div className={s.cardBody}>
                  <div className={s.cardTitle} style={{ textTransform: 'capitalize' }}>{e.label}</div>
                  <div className={s.hint}>{e.formats}{e.local ? ' · prints in place' : ''}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

'use client';

import React from 'react';
import { Chip } from './Chip';
import p from './primitives.module.css';

export interface FilterOption<T extends string> {
  value: T;
  label: React.ReactNode;
  /** Quiet count beside the word; never the loudest thing in the bar. */
  count?: number | string;
  href?: string;
  disabled?: boolean;
  title?: string;
  'aria-label'?: string;
}

export interface FilterGroup<T extends string> {
  /** The group's name, shown before its chips ("Status", "Role", "Rate"). */
  name: string;
  value: T;
  onChange?: (value: T) => void;
  options: readonly FilterOption<T>[];
}

/**
 * The one filter language (Run B part 3, spec §7): a single labelled bar per
 * surface. Groups are named, separated by a rule, and counts sit quiet beside
 * the word. Filter chips live here and only here — navigation is the tab
 * strip, state is the disc, tags are text, actions are verb buttons.
 */
export function FilterBar<T extends string>({ label = 'Filter', groups, className = '', style }: {
  label?: string;
  groups: readonly FilterGroup<T>[];
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div role="group" aria-label={label} className={`${p.filterBar} ${className}`.trim()} style={style}>
      {groups.map((group, gi) => (
        <React.Fragment key={group.name}>
          {gi > 0 && <span aria-hidden className={p.filterSep} />}
          <div role="group" aria-label={group.name} className={p.filterGroup}>
            <span aria-hidden className={p.filterGroupName}>{group.name}</span>
            {group.options.map((option) => (
              <Chip
                key={option.value}
                size="sm"
                selected={group.value === option.value}
                href={option.href}
                disabled={option.disabled}
                title={option.title}
                aria-label={option['aria-label']}
                onClick={option.href ? undefined : () => group.onChange?.(option.value)}
              >
                {option.label}
                {option.count !== undefined && option.count !== '' && (
                  <span className={p.filterCount}>{option.count}</span>
                )}
              </Chip>
            ))}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

import { ChevronDown, ChevronRight } from 'lucide-react';

/** The open/closed mark at the head of a collapsible row in the editor. */
export function DisclosureChevron({ open }: { open: boolean }) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return <Chevron size={14} aria-hidden />;
}

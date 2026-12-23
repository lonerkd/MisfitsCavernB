// Checks a budget template (public.budget_templates, admin-written) before it is
// saved. The database enforces the lengths and the line count; this says them in words. Pure.

import type { TemplateLine } from '@/lib/studio/budget-templates';

export const MAX_TEMPLATE_LINES = 60;

/** A line as the form holds it: the amount is whatever was typed. */
export interface LineDraft { category: string; name: string; amount: string; above_the_line: boolean }
export interface TemplateDraft { name: string; description: string; lines: LineDraft[] }
export interface TemplateInput { name: string; description: string; lines: TemplateLine[] }
export type TemplateCheck = { ok: true; value: TemplateInput } | { ok: false; error: string };

export const emptyLine = (): LineDraft => ({ category: '', name: '', amount: '', above_the_line: false });

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

export function checkTemplate(draft: TemplateDraft, otherNames: string[] = []): TemplateCheck {
  const name = tidy(draft.name);
  if (!name) return { ok: false, error: 'Give the template a name.' };
  if (name.length > 40) return { ok: false, error: 'Keep the name under 40 characters.' };
  if (otherNames.some((n) => n.toLowerCase() === name.toLowerCase())) return { ok: false, error: `There is already a template called “${name}”.` };
  const description = tidy(draft.description);
  if (description.length > 200) return { ok: false, error: 'Keep the description under 200 characters.' };

  const lines: TemplateLine[] = [];
  for (const [i, l] of draft.lines.entries()) {
    const lineName = tidy(l.name);
    const category = tidy(l.category);
    const typed = l.amount.trim().replace(/,/g, '');
    if (!lineName && !category && !typed) continue; // a row never filled in
    if (!lineName) return { ok: false, error: `Line ${i + 1} needs a name.` };
    const amount = typed ? Number(typed) : 0;
    if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: `Line ${i + 1}: the amount must be a number, zero or more.` };
    lines.push({ category, name: lineName, amount: Math.round(amount * 100) / 100, above_the_line: l.above_the_line });
  }
  if (!lines.length) return { ok: false, error: 'Add at least one line.' };
  if (lines.length > MAX_TEMPLATE_LINES) return { ok: false, error: `A template holds at most ${MAX_TEMPLATE_LINES} lines.` };
  return { ok: true, value: { name, description, lines } };
}

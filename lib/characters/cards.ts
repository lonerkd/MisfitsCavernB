// Character cards (4.8, slice 2): the structured craft fields beside the bible's free text.
// One row per saved character in public.character_cards (migration 20261127000400).
import { supabase } from '@/lib/supabase/client';
import type { Tables } from '@/lib/supabase/database.types';

export type CharacterCard = Tables<'character_cards'>;

export const CARD_FIELDS = ['occupation', 'want', 'need', 'flaw', 'fear', 'voice_notes'] as const;
export type CardField = (typeof CARD_FIELDS)[number];
export type CardDraft = Record<CardField, string>;

export const CARD_LABELS: Record<CardField, { label: string; hint: string; max: number }> = {
  occupation: { label: 'Occupation', hint: 'What they do for a living', max: 200 },
  want: { label: 'Want', hint: 'What they are chasing, out loud', max: 1000 },
  need: { label: 'Need', hint: 'What they actually need', max: 1000 },
  flaw: { label: 'Flaw', hint: 'What gets in their way', max: 1000 },
  fear: { label: 'Fear', hint: 'What they avoid', max: 1000 },
  voice_notes: { label: 'Voice', hint: 'How they talk: rhythm, words, tics', max: 2000 },
};

export const emptyDraft = (): CardDraft => ({ occupation: '', want: '', need: '', flaw: '', fear: '', voice_notes: '' });

export function draftFromCard(card: Partial<Record<CardField, string | null>> | null | undefined): CardDraft {
  const d = emptyDraft();
  for (const k of CARD_FIELDS) d[k] = card?.[k] ?? '';
  return d;
}

/** What gets stored: trimmed, blank as null, cut to the column's limit. */
export function cardPatch(d: CardDraft): Record<CardField, string | null> {
  const out = {} as Record<CardField, string | null>;
  for (const k of CARD_FIELDS) out[k] = d[k].trim().slice(0, CARD_LABELS[k].max) || null;
  return out;
}

export const isCardEmpty = (card: Partial<Record<CardField, string | null>> | null | undefined) => CARD_FIELDS.every((k) => !card?.[k]?.trim());

/** The filled fields, in order, as [key, label, text]. */
export function filledFields(card: Partial<Record<CardField, string | null>> | null | undefined): Array<[CardField, string, string]> {
  return CARD_FIELDS.flatMap((k) => {
    const v = card?.[k]?.trim();
    return v ? [[k, CARD_LABELS[k].label, v] as [CardField, string, string]] : [];
  });
}

export async function listCharacterCards(projectId: string): Promise<CharacterCard[]> {
  const { data, error } = await supabase.from('character_cards').select('*').eq('project_id', projectId);
  if (error) throw new Error(error.message || 'Could not load the character cards');
  return data ?? [];
}

export async function saveCharacterCard(p: { projectId: string; characterId: string; userId: string; draft: CardDraft }): Promise<CharacterCard> {
  const { data, error } = await supabase.from('character_cards')
    .upsert({ character_id: p.characterId, project_id: p.projectId, updated_by: p.userId, updated_at: new Date().toISOString(), ...cardPatch(p.draft) }, { onConflict: 'character_id' })
    .select('*').single();
  if (error) throw new Error(error.message || 'Could not save the card');
  return data;
}

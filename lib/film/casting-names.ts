// Who is cast, by the character's id (3.18; owner, 2027-01-01): a casting names its character twice, by `character_id` (the link) and by
// `character_name` (the label typed when it was made). A character renamed since has a stale label, so a reader that matches the
// casting to a scene's cast by name misses it. This reads the name the character has now when the casting is linked and the
// character still exists, and the stored label otherwise (an old row, or a character removed). Names come back upper-cased, as the
// scene cast is keyed.

export interface CastingLike { character_id?: string | null; character_name: string }

export function castingName(casting: CastingLike, nameById: ReadonlyMap<string, string>): string {
  const current = casting.character_id ? nameById.get(casting.character_id) : undefined;
  return (current?.trim() ? current : casting.character_name).toUpperCase();
}

export function nameMapOf(characters: ReadonlyArray<{ id: string; name: string }>): Map<string, string> {
  return new Map(characters.map((c) => [c.id, c.name]));
}

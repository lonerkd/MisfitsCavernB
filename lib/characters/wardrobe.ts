// What a character wears, read from the breakdown: the elements in the
// wardrobe category that are tagged on the scenes the character is in. Nothing
// is stored here; the card shows what the breakdown already says.

export interface WardrobeCategory { id: string; key: string }
export interface WardrobeElement { id: string; name: string; category_id: string }
export interface WardrobeTag { scene_id: string; element_id: string }
export interface WardrobeScene { id: string; scene_number: number | string | null; ordinal: number | null }

export interface WardrobeItem {
  id: string;
  name: string;
  /** The scene numbers (or '?' when a scene has none yet), in script order. */
  scenes: string[];
}

export function wardrobeOf(
  sceneIds: string[],
  scenes: WardrobeScene[],
  categories: WardrobeCategory[],
  elements: WardrobeElement[],
  tags: WardrobeTag[],
): WardrobeItem[] {
  const wardrobeIds = new Set(categories.filter((c) => c.key === 'wardrobe').map((c) => c.id));
  if (wardrobeIds.size === 0 || sceneIds.length === 0) return [];
  const mine = new Set(sceneIds);
  const sceneById = new Map(scenes.map((s) => [s.id, s]));
  const elementById = new Map(elements.filter((e) => wardrobeIds.has(e.category_id)).map((e) => [e.id, e]));
  const found = new Map<string, WardrobeScene[]>();
  for (const t of tags) {
    if (!mine.has(t.scene_id)) continue;
    const scene = sceneById.get(t.scene_id);
    if (!scene || !elementById.has(t.element_id)) continue;
    const list = found.get(t.element_id);
    if (list) list.push(scene); else found.set(t.element_id, [scene]);
  }
  return [...found.entries()]
    .map(([id, list]) => ({
      id,
      name: elementById.get(id)!.name,
      scenes: list.sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0)).map((s) => s.scene_number != null && s.scene_number !== "" ? String(s.scene_number) : '?'),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

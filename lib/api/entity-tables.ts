// Which table holds the row behind each kind of entity (the entity's id is that row's id: internal.entity_sync and
// internal.ad_entity_sync keep them equal). Any kind not named is an open kind, kept in project_items. A deliverable's
// row has no id of its own, so its entity has no row to read.
import type { ReadTable } from './columns';

export const ENTITY_ROW_TABLE: Record<string, ReadTable | null> = {
  scene: 'scenes', character: 'characters', location: 'project_locations', shoot_day: 'shoot_days', task: 'project_tasks',
  document: 'project_documents', media: 'media', note: 'script_annotations', brand_rule: 'brand_rules',
  ad_reference: 'ad_references', deliverable: null,
};

export function entityTable(kind: string): ReadTable | null {
  return kind in ENTITY_ROW_TABLE ? ENTITY_ROW_TABLE[kind] : 'project_items';
}

import { SCRIPT_FORMAT_REGISTRY, SCRIPT_FORMATS, type ScriptFormat } from '@/lib/formats/script-formats';
import type { PartialIndustryRules } from '@/lib/industry/rules';
import type { PackageSummary } from '@/lib/studio/editor-package';

export interface EcosystemModules {
  scriptos: boolean;
  studio: boolean;
  lounge: boolean;
  portfolio: boolean;
  distribution: boolean;
}

export const DEFAULT_ECOSYSTEM_MODULES: EcosystemModules = {
  scriptos: true,
  studio: true,
  lounge: true,
  portfolio: true,
  distribution: true,
};

import type { Deal, DealKind } from '@/lib/projects/deals';
import type { KindDef } from '@/lib/os/kinds';

export interface ProjectSettings {
  /** Milestones and needs this project switched off (owner only; `lib/os/project-path.ts`). */
  path?: { skip_milestones?: string[]; skip_needs?: string[] };
  /** This project's own say over its stages: phases it skips, names it gives them (owner only; `lib/os/stages.ts`). */
  stages?: { skip_phases?: string[]; phase_labels?: Record<string, { label: string; abbr: string }> };
  /** The kinds of thing this project keeps besides its pack's (owner only; `lib/os/kinds.ts`). */
  kinds?: KindDef[];
  /** Companion formats this project also is (a feature with a companion podcast): the path is the union of the packs' work (owner only; `lib/os/packs.ts`). */
  packs?: string[];
  /** Financing, insurance policies and distribution deals (owner only; `lib/projects/deals.ts`). */
  deals?: Partial<Record<DealKind, Deal[]>>;

  /** Budget line id → the chart-of-accounts number the owner filed it under; beats the chart's default (owner only; `lib/industry/accounts.ts`). */
  accountOverrides?: Record<string, number>;

  /** The world's plain-text basics: period, technology, magic, currency, culture (owner only; `lib/world/basics.ts`). */
  worldBasics?: Partial<Record<'period' | 'technology' | 'magic' | 'currency' | 'culture', string>>;

  defaultScriptFormat?: ScriptFormat;
  modules: EcosystemModules;
  /** Open every tool now instead of phase by phase (lib/os/progress). */
  unlockAllTools?: boolean;
  /** Guidance off for this project, for everyone (WF-1): the owner's call, like unlockAllTools. */
  guidanceOff?: boolean;
  /** How many pages the crew shoots in a day, in eighths (stripboard, auto-schedule). */
  dayLengthEighths?: number;
  /** Per-project overrides for guild-agreement defaults (turnaround, meal rules). Null = use the guild defaults. */
  industry_rules?: PartialIndustryRules | null;
  /** Per-shoot-day meal plans (catering). */
  catering?: Record<string, { headcount: number; mealTime: string; dietary: string; vendor: string; notes: string; status: 'planned' | 'ordered' | 'delivered' }>;
  /** Safety and risk items. */
  safety?: Array<{ id: string; location_id?: string | null; person_id?: string | null; hazard: string; location: string; severity: 'low' | 'medium' | 'high'; mitigation: string; owner: string; status: 'identified' | 'mitigated' | 'resolved'; scene_ids?: string[]; scene?: string }>;
  /** Crew communication log. */
  comms?: Array<{ id: string; date: string; to: string; channel: 'call' | 'email' | 'text' | 'in-person'; subject: string; notes: string; status: 'sent' | 'replied' | 'pending'; person_id?: string | null; vendor_id?: string | null }>;
  /** Equipment / gear inventory. */
  gear?: Array<{ id: string; item: string; category: string; owner: string; status: 'needed' | 'packed' | 'on-set' | 'returned'; person_id?: string | null; vendor_id?: string | null; cost?: number | null }>;
  /** Daily wrap reports. */
  wraps?: Array<{ id: string; shoot_day_id?: string | null; date: string; dayNumber: number; shotsGot: number; pages: string; incidents: string; notes: string }>;
  /** Rehearsal schedule. */
  rehearsals?: Array<{ id: string; location_id?: string | null; scene_ids?: string[]; character_id?: string | null; date: string; time: string; location: string; participants: string; scenes: string; notes: string }>;
  /** Location scout notes. */
  scouts?: Array<{ id: string; location_id?: string | null; person_id?: string | null; locationName: string; date: string; scout: string; photos: string; notes: string; status: 'scouted' | 'approved' | 'rejected'; parking?: string; power?: string; noise?: string; light?: string; permits?: string }>;
  /** Director's notebook entries. */
  directorNotes?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; title: string; notes: string; reference: string; createdAt: string; change?: boolean; revision_id?: string | null; notified_at?: string | null; notified_count?: number | null }>;
  /** Production risk register. */
  risks?: Array<{ id: string; person_id?: string | null; risk: string; category: string; probability: 'low' | 'medium' | 'high'; impact: 'low' | 'medium' | 'high'; mitigation: string; owner: string; status: 'open' | 'mitigated' | 'closed'; scene_ids?: string[]; scene?: string }>;
  /** Camera report entries. */
  cameraReports?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; shot: string; lens: string; tStop: string; filter: string; camera: string; media: string; notes: string }>;
  /** Sound report entries. */
  soundReports?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; take: string; mic: string; wildTrack: string; roomTone: string; notes: string }>;
  /** VFX shot tracking. */
  vfxShots?: Array<{ id: string; vendor_id?: string | null; scene_ids?: string[]; character_id?: string | null; shot: string; scene: string; vendor: string; plateReq: string; status: 'identified' | 'shot' | 'delivered' | 'approved' }>;
  /** Costume / wardrobe tracking. */
  costumes?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; character: string; scene: string; change: string; status: 'fitting' | 'ready' | 'on-set' | 'cleaning' | 'returned' }>;
  /** Location permits & insurance. */
  permits?: Array<{ id: string; location_id?: string | null; location: string; permitType: string; issuedBy: string; expiry: string; status: 'pending' | 'approved' | 'expired'; copiedTo?: string }>;
  /** Script supervisor notes (per-take). */
  scriptNotes?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; take: string; slate: string; lens: string; notes: string; circle: boolean; shot_id?: string | null; from_line?: number | null; to_line?: number | null; off_camera?: boolean; media_id?: string | null; duration_s?: number | null }>;
  /** Purchase orders / petty cash. */
  purchaseOrders?: Array<{ id: string; vendor_id?: string | null; budget_item_id?: string | null; poNumber: string; vendor: string; department: string; amount: string; status: 'draft' | 'approved' | 'paid' }>;
  /** Media offload log (DIT). */
  mediaOffloads?: Array<{ id: string; shoot_day_id?: string | null; date?: string; card: string; camera: string; size: string; checksum: string; destination: string; status: 'pending' | 'verified' | 'archived' }>;
  /** Extras (background actors) booked per scene. */
  extras?: Array<{ id: string; scene_ids?: string[]; scene: string; role: string; count: string; wardrobe: string; call: string; status: 'requested' | 'booked' | 'confirmed'; notes: string }>;
  /** Editorial handoff: what goes to the editor and when. */
  editorial?: Array<{ id: string; person_id?: string | null; scene_ids?: string[]; scene: string; item: string; version: string; recipient: string; due: string; status: 'pending' | 'sent' | 'received'; notes: string; package?: PackageSummary }>;
  /** The music cue sheet and licensing tracker (`lib/studio/cues.ts`). */
  cues?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; cue: string; title: string; kind: 'score' | 'source' | 'needle drop' | 'vocal' | 'other'; use: 'background instrumental' | 'background vocal' | 'visual vocal' | 'visual instrumental' | 'main title' | 'end credits' | 'logo'; composer: string; publisher: string; pro: string; masterOwner: string; tcIn: string; tcOut: string; status: 'needed' | 'requested' | 'negotiating' | 'cleared' | 'denied' | 'original'; fee: number | null; territory: string; term: string; contact: string; notes: string }>;
  /** The sound spotting list (`lib/studio/spotting.ts`). */
  spotting?: Array<{ id: string; scene_ids?: string[]; character_id?: string | null; scene: string; tc: string; kind: 'effect' | 'foley' | 'ambience' | 'dialogue fix' | 'ADR' | 'walla' | 'other'; note: string; source: string; status: 'to spot' | 'sourced' | 'cut' | 'approved' }>;
  /** Insurance claims. */
  claims?: Array<{ id: string; incident: string; date: string; policy: string; amount: string; status: 'filed' | 'in review' | 'paid' | 'denied'; notes: string; shoot_day_id?: string | null }>;
  /** Stills log (the unit photographer). */
  stills?: Array<{ id: string; person_id?: string | null; scene_ids?: string[]; scene: string; frames: string; photographer: string; subject: string; status: 'shot' | 'selected' | 'delivered'; notes: string }>;
  /** Makeup / hair continuity. */
  makeup?: Array<{ id: string; person_id?: string | null; scene_ids?: string[]; character_id?: string | null; character: string; scene: string; look: string; artist: string; notes: string; photo: string }>;
}

export const DEFAULT_PROJECT_SETTINGS: ProjectSettings = {
  modules: DEFAULT_ECOSYSTEM_MODULES,
};

export function getProjectModules(settings?: ProjectSettings | null): EcosystemModules {
  return { ...DEFAULT_ECOSYSTEM_MODULES, ...(settings?.modules || {}) };
}

export const SCRIPT_FORMAT_LABELS = Object.fromEntries(
  SCRIPT_FORMATS.map((f) => [f, SCRIPT_FORMAT_REGISTRY[f].label]),
) as Record<ScriptFormat, string>;
